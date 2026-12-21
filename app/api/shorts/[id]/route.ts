import { randomUUID } from "node:crypto";
import { open, mkdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { validateFriendTagIds } from "@/src/server/services/post-tags";
import { validatePlace } from "@/src/server/services/places";
import type { PlaceResult } from "@/src/features/places/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function decodeHeader(value: string | null) {
  if (!value) return "";
  try { return decodeURIComponent(value); } catch { return ""; }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนแก้ไขวิดีโอ" }, { status: 401 });
  const { id } = await params;
  const asset = await db.mediaAsset.findFirst({ where: { id, kind: "video", post: { is: { authorId: user.id } } }, select: { id: true, url: true, postId: true, post: { select: { id: true, notifications: { where: { type: "POST_TAG" }, select: { recipientId: true } } } } } });
  if (!asset) return NextResponse.json({ error: "ไม่พบวิดีโอหรือคุณไม่มีสิทธิ์แก้ไข" }, { status: 404 });

  const caption = decodeHeader(request.headers.get("x-short-caption")).trim();
  if (caption.length > 2000) return NextResponse.json({ error: "คำบรรยายยาวเกิน 2,000 ตัวอักษร" }, { status: 400 });
  let place: PlaceResult | null = null;
  const rawPlace = decodeHeader(request.headers.get("x-short-place-data"));
  if (rawPlace) {
    try { place = validatePlace(JSON.parse(rawPlace)); } catch { place = null; }
    if (!place) return NextResponse.json({ error: "ข้อมูลสถานที่ไม่ถูกต้อง" }, { status: 400 });
  }
  let submittedTags: string[];
  try {
    const parsed = JSON.parse(request.headers.get("x-tagged-user-ids") ?? "[]") as unknown;
    if (!Array.isArray(parsed) || parsed.some(item => typeof item !== "string")) throw new Error("invalid tags");
    submittedTags = parsed;
  } catch { return NextResponse.json({ error: "รายชื่อเพื่อนที่แท็กไม่ถูกต้อง" }, { status: 400 }); }
  const taggedUserIds = await validateFriendTagIds(user.id, submittedTags);
  if (!taggedUserIds) return NextResponse.json({ error: "แท็กได้เฉพาะเพื่อน และไม่เกิน 20 คน" }, { status: 400 });

  const sourceName = decodeHeader(request.headers.get("x-short-filename"));
  const mimeType = (request.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
  let replacement: { filePath: string; url: string; mimeType: string; sizeBytes: bigint } | null = null;
  if (sourceName) {
    const isMov = mimeType === "video/quicktime" || /\.mov$/i.test(sourceName);
    if (!new Set(["video/mp4", "video/quicktime", "application/octet-stream"]).has(mimeType) || !/\.(mp4|mov)$/i.test(sourceName)) return NextResponse.json({ error: "รองรับวิดีโอ MP4 หรือ MOV เท่านั้น" }, { status: 400 });
    if (!request.body) return NextResponse.json({ error: "ไม่พบข้อมูลวิดีโอ" }, { status: 400 });
    const filename = `short-${user.id}-${randomUUID()}.${isMov ? "mov" : "mp4"}`;
    const directory = path.join(process.cwd(), "public", "uploads");
    const filePath = path.join(directory, filename);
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
      const sizeBytes = (await stat(filePath)).size;
      if (!sizeBytes) { await unlink(filePath); return NextResponse.json({ error: "ไฟล์วิดีโอว่างเปล่า" }, { status: 400 }); }
      replacement = { filePath, url: `/uploads/${filename}`, mimeType: isMov ? "video/quicktime" : "video/mp4", sizeBytes: BigInt(sizeBytes) };
    } catch {
      try { await unlink(filePath); } catch { /* The upload may not have created a file. */ }
      return NextResponse.json({ error: "อัปโหลดวิดีโอใหม่ไม่สำเร็จ" }, { status: 400 });
    }
  }

  try {
    await db.$transaction(async tx => {
      const savedPlace = place ? await tx.place.upsert({ where: { provider_providerPlaceId: { provider: place.provider, providerPlaceId: place.providerPlaceId } }, create: { provider: place.provider, providerPlaceId: place.providerPlaceId, name: place.name, category: place.category, address: place.address, latitude: place.latitude, longitude: place.longitude }, update: { name: place.name, category: place.category, address: place.address, latitude: place.latitude, longitude: place.longitude } }) : null;
      await tx.post.update({ where: { id: asset.postId }, data: { body: caption, placeId: savedPlace?.id ?? null } });
      await tx.mediaAsset.update({ where: { id: asset.id }, data: { altText: caption, ...(replacement ? { url: replacement.url, mimeType: replacement.mimeType, sizeBytes: replacement.sizeBytes } : {}) } });
      const previousIds = asset.post.notifications.map(item => item.recipientId);
      const removedIds = previousIds.filter(recipientId => !taggedUserIds.includes(recipientId));
      if (removedIds.length) await tx.notification.deleteMany({ where: { postId: asset.postId, type: "POST_TAG", recipientId: { in: removedIds } } });
      const addedIds = taggedUserIds.filter(recipientId => !previousIds.includes(recipientId));
      if (addedIds.length) await tx.notification.createMany({ data: addedIds.map(recipientId => ({ recipientId, actorId: user.id, postId: asset.postId, type: "POST_TAG" })) });
    });
  } catch {
    if (replacement) try { await unlink(replacement.filePath); } catch { /* Ignore cleanup errors. */ }
    return NextResponse.json({ error: "บันทึกการแก้ไข Shorts ไม่สำเร็จ" }, { status: 500 });
  }

  if (replacement && asset.url.startsWith("/uploads/")) {
    const oldPath = path.join(process.cwd(), "public", "uploads", path.basename(asset.url));
    try { await unlink(oldPath); } catch { /* The old media may be stored elsewhere. */ }
  }
  revalidatePath("/shorts");
  revalidatePath(`/shorts/${asset.id}`);
  revalidatePath(`/posts/${asset.postId}`);
  revalidatePath("/");
  revalidatePath("/notifications");
  return NextResponse.json({ ok: true });
}
