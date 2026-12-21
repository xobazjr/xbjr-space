import { db } from "@/src/lib/db";
import styles from "./shorts.module.css";
import viewerStyles from "./shorts-viewer.module.css";
import { Icon } from "@/src/components/icon";
import { requireUser } from "@/src/lib/auth";
import { AppNavigation } from "@/src/components/app-navigation";
import { ShortsUpload } from "@/src/features/shorts/shorts-upload";
import { ShortsFeed } from "@/src/features/shorts/shorts-feed";
import { getFriendTagOptions } from "@/src/server/services/post-tags";
import type { PlaceResult } from "@/src/features/places/types";
export const dynamic = "force-dynamic";
type ShortVideo = { id: string; url: string; altText: string; post: { id: string; authorId: string; body: string; author: { email: string; profile: { name: string; avatarUrl: string | null } | null }; place: { provider: string; providerPlaceId: string; name: string; category: string; address: string; latitude: number; longitude: number } | null; taggedUsers: Array<{ id: string; name: string; handle: string }>; likeCount: number; likedByViewer: boolean } };
export default async function Shorts({ searchParams }: { searchParams: Promise<{ error?: string; posted?: string }> }) {
  const user = await requireUser();
  const query = await searchParams;
  const unread = await db.notification.count({ where: { recipientId: user.id, readAt: null, type: { not: "MESSAGE" } } });
  const tagFriends = await getFriendTagOptions(user.id);
  let videos: ShortVideo[] = [];
  let databaseOffline = false;
  try {
    const records = await db.mediaAsset.findMany({ where: { kind: "video", status: "ready" }, orderBy: { id: "desc" }, take: 12, select: { id: true, url: true, altText: true, post: { select: { id: true, authorId: true, body: true, author: { select: { email: true, profile: { select: { name: true, avatarUrl: true } } } }, place: true, notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } }, _count: { select: { likes: true } }, likes: { where: { userId: user.id }, select: { id: true } } } } } });
    videos = records.map(({ post, ...video }) => ({ ...video, post: { ...post, taggedUsers: post.notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: post._count.likes, likedByViewer: post.likes.length > 0 } }));
  } catch { databaseOffline = true; }
  return <AppNavigation active="shorts" user={user} unread={unread}><main className={`${viewerStyles.page} shortsPage`}>
    <header className={viewerStyles.feedHeader}><a href="/" aria-label="XBJR Shorts">XBJR <span>SHORTS</span></a><ShortsUpload friends={tagFriends}/></header>
    {databaseOffline && <p className={viewerStyles.feedNotice} role="alert">ยังเชื่อมต่อฐานข้อมูลไม่ได้ · ตรวจสอบ PostgreSQL แล้วลองใหม่</p>}
    {query.error && <p className={viewerStyles.feedNotice} role="alert">{query.error}</p>}
    {query.posted && <p className={viewerStyles.feedNotice} role="status">โพสต์วิดีโอแล้ว</p>}
    {videos.length ? <ShortsFeed currentUserId={user.id} friends={tagFriends} videos={videos.map(item => ({ id: item.id, postId: item.post.id, authorId: item.post.authorId, url: item.url, altText: item.altText, body: item.post.body, author: item.post.author.profile?.name ?? item.post.author.email, authorAvatarUrl: item.post.author.profile?.avatarUrl ?? null, place: toPlaceResult(item.post.place), taggedUsers: item.post.taggedUsers, likeCount: item.post.likeCount, likedByViewer: item.post.likedByViewer }))}/> : !databaseOffline && <section className={viewerStyles.empty}><div><Icon name="play"/></div><h2>Shorts กำลังรอวิดีโอแรก</h2><p>โพสต์วิดีโอเพื่อเริ่มดูคลิปแบบปัดขึ้นลง</p></section>}
  </main></AppNavigation>;
}
function toPlaceResult(place: ShortVideo["post"]["place"]): PlaceResult | null {
  if (!place) return null;
  const provider = place.provider === "google" ? "google" : "osm";
  const [type, id] = place.providerPlaceId.split("/");
  const mapUrl = provider === "osm" && type === "pin" ? `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}` : provider === "osm" && /^(node|way|relation)$/.test(type ?? "") ? `https://www.openstreetmap.org/${type}/${id}` : `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`;
  const category = new Set(["attraction", "mall", "cafe", "restaurant", "park", "other"]).has(place.category) ? place.category as PlaceResult["category"] : "other";
  return { ...place, provider, category, mapUrl, photoUrl: null };
}
