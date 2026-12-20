import { db } from "@/src/lib/db";

export type FriendTagOption = { id: string; name: string; handle: string; avatarUrl: string | null };

export async function getFriendTagOptions(userId: string): Promise<FriendTagOption[]> {
  const friendships = await db.friendship.findMany({
    where: { OR: [{ userAId: userId }, { userBId: userId }] },
    orderBy: { createdAt: "desc" },
    select: {
      userAId: true,
      userBId: true,
      userA: { select: { id: true, email: true, profile: { select: { name: true, handle: true, avatarUrl: true } } } },
      userB: { select: { id: true, email: true, profile: { select: { name: true, handle: true, avatarUrl: true } } } },
    },
  });
  return friendships.map(edge => edge.userAId === userId ? edge.userB : edge.userA).map(friend => ({
    id: friend.id,
    name: friend.profile?.name ?? friend.email,
    handle: friend.profile?.handle ?? "member",
    avatarUrl: friend.profile?.avatarUrl ?? null,
  }));
}

export function readTaggedUserIds(form: FormData): string[] {
  return [...new Set(form.getAll("taggedUserIds").map(value => String(value).trim()).filter(Boolean))];
}

export async function validateFriendTagIds(userId: string, candidateIds: string[]): Promise<string[] | null> {
  const ids = [...new Set(candidateIds)].filter(id => id !== userId);
  if (ids.length > 20) return null;
  if (!ids.length) return [];
  const friendships = await db.friendship.findMany({
    where: { OR: [
      { userAId: userId, userBId: { in: ids } },
      { userBId: userId, userAId: { in: ids } },
    ] },
    select: { userAId: true, userBId: true },
  });
  const friends = new Set(friendships.map(edge => edge.userAId === userId ? edge.userBId : edge.userAId));
  return ids.every(id => friends.has(id)) ? ids : null;
}
