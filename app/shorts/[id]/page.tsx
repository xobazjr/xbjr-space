import { notFound } from "next/navigation";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { ShortsFeed, type ShortsFeedItem } from "@/src/features/shorts/shorts-feed";
import { AppNavigation } from "@/src/components/app-navigation";
import { Icon } from "@/src/components/icon";
import Link from "next/link";
import { getFriendTagOptions } from "@/src/server/services/post-tags";
import type { PlaceResult } from "@/src/features/places/types";

export const dynamic = "force-dynamic";
export default async function ShortViewerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const [{ id }, query, viewer] = await Promise.all([params, searchParams, requireUser()]);
  const friends = await getFriendTagOptions(viewer.id);
  const unread = await db.notification.count({ where: { recipientId: viewer.id, readAt: null, type: { not: "MESSAGE" } } });
  const records = await db.mediaAsset.findMany({
    where: { kind: "video", status: "ready" },
    orderBy: [{ post: { createdAt: "desc" } }, { sortOrder: "asc" }], take: 60,
    select: { id: true, url: true, altText: true, post: { select: { id: true, authorId: true, body: true, author: { select: { email: true, profile: { select: { name: true, avatarUrl: true } } } }, place: true, notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } }, _count: { select: { likes: true } }, likes: { where: { userId: viewer.id }, select: { id: true } } } } },
  });
  if (!records.some(item => item.id === id)) notFound();
  const videos: ShortsFeedItem[] = records.map(({ post, ...video }) => ({ id: video.id, postId: post.id, authorId: post.authorId, url: video.url, altText: video.altText, body: post.body, author: post.author.profile?.name ?? post.author.email, authorAvatarUrl: post.author.profile?.avatarUrl ?? null, place: toPlaceResult(post.place), taggedUsers: post.notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: post._count.likes, likedByViewer: post.likes.length > 0 }));
  const returnTo = query.from?.startsWith("/") && !query.from.startsWith("//") ? query.from : "/shorts";
  return <AppNavigation active="shorts" user={viewer} unread={unread}><main className="shortsViewer"><Link className="viewerBack" href={returnTo} aria-label="กลับไปหน้าก่อนหน้า"><Icon name="back"/></Link><ShortsFeed videos={videos} initialId={id} currentUserId={viewer.id} friends={friends}/></main></AppNavigation>;
}
function toPlaceResult(place: { provider: string; providerPlaceId: string; name: string; category: string; address: string; latitude: number; longitude: number } | null): PlaceResult | null {
  if (!place) return null;
  const provider = place.provider === "google" ? "google" : "osm";
  const [type, id] = place.providerPlaceId.split("/");
  const mapUrl = provider === "osm" && type === "pin" ? `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}` : provider === "osm" && /^(node|way|relation)$/.test(type ?? "") ? `https://www.openstreetmap.org/${type}/${id}` : `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`;
  const category = new Set(["attraction", "mall", "cafe", "restaurant", "park", "other"]).has(place.category) ? place.category as PlaceResult["category"] : "other";
  return { ...place, provider, category, mapUrl, photoUrl: null };
}
