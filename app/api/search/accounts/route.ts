import { NextResponse } from "next/server";
import { currentUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url), q = (url.searchParams.get("q") ?? "").trim().replace(/^@/, "").slice(0, 60), cursor = url.searchParams.get("cursor");
  const viewer = await currentUser();
  if (!viewer) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
  const [profiles, postRecords, shortRecords] = await Promise.all([
    db.profile.findMany({
      where: { userId: { not: viewer.id }, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { handle: { contains: q, mode: "insensitive" as const } }] } : {}) },
      orderBy: [{ name: "asc" }, { id: "asc" }], take: 20, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { user: { select: { id: true } } },
    }),
    q ? db.post.findMany({
      where: { media: { none: { kind: "video" } }, OR: [{ body: { contains: q, mode: "insensitive" } }, { media: { some: { kind: "image", altText: { contains: q, mode: "insensitive" } } } }] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 8,
      include: { author: { include: { profile: true } }, media: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, altText: true, kind: true } }, place: true, comments: { orderBy: { createdAt: "asc" }, take: 20, include: { author: { include: { profile: true } } } }, notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } }, _count: { select: { likes: true } }, likes: { where: { userId: viewer.id }, select: { id: true } } },
    }) : Promise.resolve([]),
    q ? db.mediaAsset.findMany({
      where: { kind: "video", status: "ready", OR: [{ altText: { contains: q, mode: "insensitive" } }, { post: { body: { contains: q, mode: "insensitive" } } }] },
      orderBy: [{ post: { createdAt: "desc" } }, { id: "desc" }], take: 8,
      select: { id: true, url: true, altText: true, post: { select: { id: true, body: true, author: { select: { email: true, profile: { select: { name: true, avatarUrl: true } } } }, place: true, notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } }, _count: { select: { likes: true } }, likes: { where: { userId: viewer.id }, select: { id: true } } } } },
    }) : Promise.resolve([]),
  ]);
  const ids = profiles.map(profile => profile.user.id);
  const [following, followsYou] = viewer ? await Promise.all([
    db.follow.findMany({ where: { followerId: viewer.id, followingId: { in: ids } }, select: { followingId: true } }),
    db.follow.findMany({ where: { followingId: viewer.id, followerId: { in: ids } }, select: { followerId: true } }),
  ]) : [[], []];
  const followsSet = new Set(following.map(item => item.followingId)), followedBySet = new Set(followsYou.map(item => item.followerId));
  const posts = postRecords.map(({ _count, likes, notifications, ...post }) => ({ ...post, taggedUsers: notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: _count.likes, likedByViewer: likes.length > 0 }));
  const shorts = shortRecords.map(({ post, ...video }) => ({ id: video.id, postId: post.id, url: video.url, altText: video.altText, body: post.body, author: post.author.profile?.name ?? post.author.email, avatarUrl: post.author.profile?.avatarUrl ?? null, place: post.place, taggedUsers: post.notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: post._count.likes, likedByViewer: post.likes.length > 0 }));
  return NextResponse.json({ viewerId: viewer.id, signedIn: true, accounts: profiles.map(profile => ({ id: profile.user.id, handle: profile.handle, name: profile.name, bio: profile.bio, avatarUrl: profile.avatarUrl, isFollowing: followsSet.has(profile.user.id), followsYou: followedBySet.has(profile.user.id) })), posts, shorts, nextCursor: profiles.length === 20 ? profiles.at(-1)?.id : null });
}
