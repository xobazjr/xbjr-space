import { NextResponse } from "next/server";
import { db } from "@/src/lib/db";
import { currentUser } from "@/src/lib/auth";

export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }) {
  if (!(await currentUser())) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
  const [{ username }, url] = await Promise.all([params, Promise.resolve(new URL(request.url))]);
  const profile = await db.profile.findUnique({ where: { handle: username.toLowerCase() }, select: { userId: true } });
  if (!profile) return NextResponse.json({ error: "ไม่พบโปรไฟล์" }, { status: 404 });
  const cursor = url.searchParams.get("cursor");
  const posts = await db.post.findMany({ where: { authorId: profile.userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 10, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), include: { author: { include: { profile: true } }, media: { orderBy: { sortOrder: "asc" } }, place: true, comments: { orderBy: { createdAt: "asc" }, include: { author: { include: { profile: true } } } } } });
  return NextResponse.json({ posts });
}
