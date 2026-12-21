"use client";

import { useEffect, useRef, useState } from "react";
import { PostCard, type PostForCard } from "@/src/features/social/post-card";
import { Icon } from "@/src/components/icon";

type LikedPost = { cursor: string; post: PostForCard };

export function ProfileLikes({ handle, initial, viewerId, isOwner }: { handle: string; initial: LikedPost[]; viewerId: string | null; isOwner: boolean }) {
  const [likes, setLikes] = useState(initial);
  const [more, setMore] = useState(initial.length === 10);
  const [loading, setLoading] = useState(false);
  const marker = useRef<HTMLDivElement>(null);

  async function loadMore() {
    if (loading || !more || !likes.length) return;
    setLoading(true);
    try {
      const cursor = likes.at(-1)!.cursor;
      const response = await fetch(`/api/u/${encodeURIComponent(handle)}/likes?cursor=${encodeURIComponent(cursor)}`);
      if (!response.ok) throw new Error("โหลดรายการ Likes ไม่สำเร็จ");
      const data = await response.json() as { likes: Array<{ cursor: string; post: Omit<PostForCard, "createdAt" | "updatedAt" | "comments"> & { createdAt: string; updatedAt: string; comments: Array<Omit<PostForCard["comments"][number], "createdAt"> & { createdAt: string }> } }> };
      const next = data.likes.map(item => ({ cursor: item.cursor, post: { ...item.post, createdAt: new Date(item.post.createdAt), updatedAt: new Date(item.post.updatedAt), comments: item.post.comments.map(comment => ({ ...comment, createdAt: new Date(comment.createdAt) })) } })) as LikedPost[];
      setLikes(current => [...current, ...next]);
      setMore(next.length === 10);
    } catch { setMore(false); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    const node = marker.current;
    if (!node || !more) return;
    const observer = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting) void loadMore(); }, { rootMargin: "240px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [likes, loading, more]);

  if (!likes.length) return <div className="profileEmpty"><span><Icon name="spark"/></span><h2>ยังไม่มีรายการถูกใจ</h2><p>โพสต์และ Shorts ที่กดถูกใจจะแสดงที่นี่</p></div>;
  return <><div className="profilePostList">{likes.map(item => <PostCard key={item.cursor} post={item.post} currentUserId={viewerId} showVideo showComments={!item.post.media.some(media => media.kind === "video")} onUnlike={isOwner ? () => setLikes(current => current.filter(like => like.cursor !== item.cursor)) : undefined}/>)}</div><div ref={marker} className="profileLoadState" aria-live="polite">{loading ? "กำลังโหลด…" : more ? "เลื่อนเพื่อดู Likes เพิ่มเติม" : "แสดง Likes ครบแล้ว"}</div></>;
}
