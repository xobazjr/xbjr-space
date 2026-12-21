import { notFound } from "next/navigation";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";
import { PostCard } from "@/src/features/social/post-card";
import { db } from "@/src/lib/db";
import { requireUser } from "@/src/lib/auth";
import styles from "../post-detail.module.css";

export const dynamic = "force-dynamic";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, viewer] = await Promise.all([params, requireUser()]);
  const [unread, record] = await Promise.all([
    db.notification.count({ where: { recipientId: viewer.id, readAt: null, type: { not: "MESSAGE" } } }),
    db.post.findUnique({
      where: { id },
      include: {
        author: { include: { profile: true } },
        media: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, altText: true, kind: true } },
        place: true,
        comments: { orderBy: { createdAt: "asc" }, include: { author: { include: { profile: true } } } },
        notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } },
        _count: { select: { likes: true } },
        likes: { where: { userId: viewer.id }, select: { id: true } },
      },
    }),
  ]);
  if (!record) notFound();
  const { _count, likes, notifications, ...post } = record;
  return <AppNavigation active="profile" user={viewer} unread={unread}><main className={`${styles.page} socialPage`}>
    <PageHeader title="โพสต์" meta={`โดย ${post.author.profile?.name ?? post.author.email}`}/>
    <div className="profilePostList"><PostCard post={{ ...post, taggedUsers: notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: _count.likes, likedByViewer: likes.length > 0 }} currentUserId={viewer.id} showVideo/></div>
  </main></AppNavigation>;
}
