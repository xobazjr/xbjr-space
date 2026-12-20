import { notFound } from "next/navigation";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { ShortsViewer, type ViewerShort } from "@/src/features/profile/shorts-viewer";
import { AppNavigation } from "@/src/components/app-navigation";

export const dynamic = "force-dynamic";
export default async function ShortViewerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const [{ id }, query, viewer] = await Promise.all([params, searchParams, requireUser()]);
  const unread = await db.notification.count({ where: { recipientId: viewer.id, readAt: null } });
  const items = await db.mediaAsset.findMany({
    where: { kind: "video", status: "ready" },
    orderBy: [{ post: { createdAt: "desc" } }, { sortOrder: "asc" }], take: 60,
    include: { post: { include: {
      author: { include: { profile: true } },
      comments: { orderBy: { createdAt: "asc" }, take: 20, include: { author: { include: { profile: true } } } },
    } } },
  });
  if (!items.some(item => item.id === id)) notFound();
  return <AppNavigation active="shorts" user={viewer} unread={unread}><ShortsViewer shorts={items as ViewerShort[]} initialId={id} returnTo={query.from?.startsWith("/") ? query.from : "/shorts"} currentUserId={viewer?.id ?? null}/></AppNavigation>;
}
