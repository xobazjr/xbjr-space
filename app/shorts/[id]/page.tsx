import { notFound } from "next/navigation";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { ShortsViewer, type ViewerShort } from "@/src/features/profile/shorts-viewer";
import { AppNavigation } from "@/src/components/app-navigation";

export const dynamic = "force-dynamic";
export default async function ShortViewerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const [{ id }, query, viewer] = await Promise.all([params, searchParams, requireUser()]);
  const unread = await db.notification.count({ where: { recipientId: viewer.id, readAt: null } });
  const records = await db.mediaAsset.findMany({
    where: { kind: "video", status: "ready" },
    orderBy: [{ post: { createdAt: "desc" } }, { sortOrder: "asc" }], take: 60,
    select: { id: true, url: true, altText: true, post: { select: {
      id: true, body: true, authorId: true,
      author: { select: { email: true, profile: { select: { name: true, handle: true } } } },
      comments: { orderBy: { createdAt: "asc" }, take: 20, select: { id: true, parentId: true, body: true, createdAt: true, author: { select: { email: true, profile: { select: { name: true } } } } } },
      _count: { select: { likes: true } },
      likes: { where: { userId: viewer.id }, select: { id: true } },
    } } },
  });
  const items = records.map(({ post, ...item }) => ({ ...item, post: { ...post, likeCount: post._count.likes, likedByViewer: post.likes.length > 0 } }));
  if (!items.some(item => item.id === id)) notFound();
  return <AppNavigation active="shorts" user={viewer} unread={unread}><ShortsViewer shorts={items as ViewerShort[]} initialId={id} returnTo={query.from?.startsWith("/") ? query.from : "/shorts"} currentUserId={viewer?.id ?? null}/></AppNavigation>;
}
