import { NextResponse } from "next/server";
import { currentUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ unread: 0 }, { status: 401 });
  const unread = await db.notification.count({ where: { recipientId: user.id, readAt: null, type: { not: "MESSAGE" } } });
  return NextResponse.json({ unread }, { headers: { "Cache-Control": "no-store" } });
}
