import { NextResponse } from "next/server";
import { currentUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url), q = (url.searchParams.get("q") ?? "").trim().replace(/^@/, "").slice(0, 60), cursor = url.searchParams.get("cursor");
  const viewer = await currentUser();
  if (!viewer) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
  const profiles = await db.profile.findMany({
    where: { ...(viewer ? { userId: { not: viewer.id } } : {}), ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { handle: { contains: q, mode: "insensitive" } }] } : {}) },
    orderBy: [{ name: "asc" }, { id: "asc" }], take: 20, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { user: { select: { id: true } } },
  });
  const ids = profiles.map(profile => profile.user.id);
  const [following, followsYou] = viewer ? await Promise.all([
    db.follow.findMany({ where: { followerId: viewer.id, followingId: { in: ids } }, select: { followingId: true } }),
    db.follow.findMany({ where: { followingId: viewer.id, followerId: { in: ids } }, select: { followerId: true } }),
  ]) : [[], []];
  const followsSet = new Set(following.map(item => item.followingId)), followedBySet = new Set(followsYou.map(item => item.followerId));
  return NextResponse.json({ signedIn: Boolean(viewer), accounts: profiles.map(profile => ({ id: profile.user.id, handle: profile.handle, name: profile.name, bio: profile.bio, avatarUrl: profile.avatarUrl, isFollowing: followsSet.has(profile.user.id), followsYou: followedBySet.has(profile.user.id) })), nextCursor: profiles.length === 20 ? profiles.at(-1)?.id : null });
}
