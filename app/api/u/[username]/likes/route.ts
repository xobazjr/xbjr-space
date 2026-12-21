import { NextResponse } from "next/server";
import { db } from "@/src/lib/db";
import { currentUser } from "@/src/lib/auth";

export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const viewer = await currentUser();
  if (!viewer) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
  const [{ username }, url] = await Promise.all([params, Promise.resolve(new URL(request.url))]);
  const profile = await db.profile.findUnique({ where: { handle: username.toLowerCase() }, select: { userId: true } });
  if (!profile) return NextResponse.json({ error: "ไม่พบโปรไฟล์" }, { status: 404 });
  const cursor = url.searchParams.get("cursor");
  const records = await db.postLike.findMany({
    where: { userId: profile.userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 10,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { post: { include: {
      author: { include: { profile: true } },
      media: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, altText: true, kind: true } },
      place: true,
      comments: { orderBy: { createdAt: "asc" }, include: { author: { include: { profile: true } } } },
      notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } },
      _count: { select: { likes: true } },
      likes: { where: { userId: viewer.id }, select: { id: true } },
    } } },
  });
  const likes = records.map(({ id, post }) => ({ cursor: id, post: { ...post, taggedUsers: post.notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: post._count.likes, likedByViewer: post.likes.length > 0 } }));
  return NextResponse.json({ likes });
}
