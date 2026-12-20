import { NextResponse } from "next/server";
import { db } from "@/src/lib/db";
import { currentUser } from "@/src/lib/auth";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
  const [{ id }, url] = await Promise.all([params, Promise.resolve(new URL(request.url))]);
  const type = url.searchParams.get("type");
  if (type !== "followers" && type !== "following") return NextResponse.json({ error: "invalid type" }, { status: 400 });
  const edges = await db.follow.findMany({ where: type === "followers" ? { followingId: id } : { followerId: id }, orderBy: { createdAt: "desc" }, take: 200, include: { follower: { include: { profile: true } }, following: { include: { profile: true } } } });
  const people = edges.map(edge => type === "followers" ? edge.follower : edge.following).filter(person => person.profile).map(person => ({ id: person.id, handle: person.profile!.handle, name: person.profile!.name, avatarUrl: person.profile!.avatarUrl }));
  return NextResponse.json({ people });
}
