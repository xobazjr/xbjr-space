import { randomUUID } from "node:crypto";
import { open, mkdir, stat, unlink } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { readTaggedUserIds, validateFriendTagIds } from "@/src/server/services/post-tags";
import { validatePlace } from "@/src/server/services/places";
import type { PlaceResult } from "@/src/features/places/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function decodeHeader(value: string | null) {
  if (!value) return "";
  try { return decodeURIComponent(value); } catch { return ""; }
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนอัปโหลด" }, { status: 401 });

  const caption = decodeHeader(request.headers.get("x-short-caption")).trim();
  const sourceName = decodeHeader(request.headers.get("x-short-filename"));
  const rawPlace = decodeHeader(request.headers.get("x-short-place-data"));
  if (caption.length > 2000) return NextResponse.json({ error: "คำบรรยายยาวเกิน 2,000 ตัวอักษร" }, { status: 400 });

  let place: PlaceResult | null = null;
  if (rawPlace) {
    try { place = validatePlace(JSON.parse(rawPlace)); } catch { place = null; }
    if (!place) return NextResponse.json({ error: "ข้อมูลสถานที่ไม่ถูกต้อง" }, { status: 400 });
  }

  let submittedTags: string[] = [];
  try {
    const value = JSON.parse(request.headers.get("x-tagged-user-ids") ?? "[]") as unknown;
    if (!Array.isArray(value) || value.some(item => typeof item !== "string")) throw new Error("invalid tags");
    submittedTags = value;
  } catch {
    return NextResponse.json({ error: "รายชื่อเพื่อนที่แท็กไม่ถูกต้อง" }, { status: 400 });
  }
  const taggedUserIds = await validateFriendTagIds(user.id, submittedTags);
  if (!taggedUserIds) return NextResponse.json({ error: "แท็กได้เฉพาะเพื่อน และไม่เกิน 20 คน" }, { status: 400 });

  const mimeType = (request.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
  const isMov = mimeType === "video/quicktime" || /\.mov$/i.test(sourceName);
  const extension = isMov ? "mov" : "mp4";
  if (!new Set(["video/mp4", "video/quicktime", "application/octet-stream"]).has(mimeType) || !/\.(mp4|mov)$/i.test(sourceName)) {
    return NextResponse.json({ error: "รองรับวิดีโอ MP4 หรือ MOV เท่านั้น" }, { status: 400 });
  }
  if (!request.body) return NextResponse.json({ error: "ไม่พบข้อมูลวิดีโอ" }, { status: 400 });

  const filename = `short-${user.id}-${randomUUID()}.${extension}`;
  const directory = `${process.cwd()}/public/uploads`;
  const filePath = `${directory}/${filename}`;
  try {
    await mkdir(directory, { recursive: true });
    await pipeline(Readable.fromWeb(request.body as import("node:stream/web").ReadableStream), createWriteStream(filePath, { flags: "wx" }));
    const file = await open(filePath, "r");
    const signature = Buffer.alloc(8);
    const { bytesRead } = await file.read(signature, 0, signature.length, 0);
    await file.close();
    if (bytesRead < 8 || signature.toString("ascii", 4, 8) !== "ftyp") {
      await unlink(filePath);
      return NextResponse.json({ error: "ไฟล์นี้ไม่ใช่วิดีโอ MP4 หรือ MOV ที่รองรับ" }, { status: 400 });
    }
    const fileSize = (await stat(filePath)).size;
    if (!fileSize) {
      await unlink(filePath);
      return NextResponse.json({ error: "ไฟล์วิดีโอว่างเปล่า" }, { status: 400 });
    }

    await db.$transaction(async tx => {
      const savedPlace = place ? await tx.place.upsert({
        where: { provider_providerPlaceId: { provider: place.provider, providerPlaceId: place.providerPlaceId } },
        create: { provider: place.provider, providerPlaceId: place.providerPlaceId, name: place.name, category: place.category, address: place.address, latitude: place.latitude, longitude: place.longitude },
        update: { name: place.name, category: place.category, address: place.address, latitude: place.latitude, longitude: place.longitude },
      }) : null;
      const post = await tx.post.create({
        data: {
          authorId: user.id,
          body: caption,
          ...(savedPlace ? { placeId: savedPlace.id } : {}),
          media: { create: { kind: "video", url: `/uploads/${filename}`, altText: caption, mimeType: isMov ? "video/quicktime" : "video/mp4", sizeBytes: BigInt(fileSize), duration: null, status: "ready", sortOrder: 0 } },
        },
      });
      if (taggedUserIds.length) await tx.notification.createMany({ data: taggedUserIds.map(recipientId => ({ recipientId, actorId: user.id, postId: post.id, type: "POST_TAG" })) });
    });
  } catch (error) {
    try { await unlink(filePath); } catch { /* The file may not have been created. */ }
    return NextResponse.json({ error: "อัปโหลดหรือบันทึกวิดีโอไม่สำเร็จ ลองอีกครั้งได้เลย" }, { status: 500 });
  }

  revalidatePath("/shorts");
  revalidatePath("/");
  revalidatePath("/notifications");
  return NextResponse.json({ ok: true });
}
