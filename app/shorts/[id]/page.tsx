import { notFound } from "next/navigation";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { ShortsFeed, type ShortsFeedItem } from "@/src/features/shorts/shorts-feed";
import { AppNavigation } from "@/src/components/app-navigation";
import { Icon } from "@/src/components/icon";
import Link from "next/link";

export const dynamic = "force-dynamic";
export default async function ShortViewerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const [{ id }, query, viewer] = await Promise.all([params, searchParams, requireUser()]);
  const unread = await db.notification.count({ where: { recipientId: viewer.id, readAt: null } });
  const records = await db.mediaAsset.findMany({
    where: { kind: "video", status: "ready" },
    orderBy: [{ post: { createdAt: "desc" } }, { sortOrder: "asc" }], take: 60,
    select: { id: true, url: true, altText: true, post: { select: { id: true, body: true, author: { select: { email: true, profile: { select: { name: true } } } }, notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } }, _count: { select: { likes: true } }, likes: { where: { userId: viewer.id }, select: { id: true } } } } },
  });
  if (!records.some(item => item.id === id)) notFound();
  const videos: ShortsFeedItem[] = records.map(({ post, ...video }) => ({ id: video.id, postId: post.id, url: video.url, altText: video.altText, body: post.body, author: post.author.profile?.name ?? post.author.email, taggedUsers: post.notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: post._count.likes, likedByViewer: post.likes.length > 0 }));
  const returnTo = query.from?.startsWith("/") && !query.from.startsWith("//") ? query.from : "/shorts";
  return <AppNavigation active="shorts" user={viewer} unread={unread}><main className="shortsViewer"><Link className="viewerBack" href={returnTo} aria-label="กลับไปหน้าก่อนหน้า"><Icon name="back"/></Link><ShortsFeed videos={videos} initialId={id}/></main></AppNavigation>;
}
