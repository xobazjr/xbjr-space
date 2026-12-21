import { NextResponse } from "next/server";
import { currentUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ unread: 0 }, { status: 401 });
  const states = await db.conversationParticipant.findMany({ where: { userId: user.id, archivedAt: null }, select: { conversationId: true, lastReadAt: true } });
  const counts = await Promise.all(states.map(state => db.message.count({ where: { conversationId: state.conversationId, senderId: { not: user.id }, ...(state.lastReadAt ? { createdAt: { gt: state.lastReadAt } } : {}) } })));
  return NextResponse.json({ unread: counts.reduce((total, count) => total + count, 0) }, { headers: { "Cache-Control": "no-store" } });
}
