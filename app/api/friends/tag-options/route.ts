import { NextResponse } from "next/server";
import { currentUser } from "@/src/lib/auth";
import { getFriendTagOptions } from "@/src/server/services/post-tags";

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  return NextResponse.json({ friends: await getFriendTagOptions(user.id) }, { headers: { "Cache-Control": "private, no-store" } });
}
