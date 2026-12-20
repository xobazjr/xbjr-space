"use client";
import { useEffect, useRef, useState } from "react";
import { PostCard, type PostForCard } from "@/src/features/social/post-card";
import { Icon } from "@/src/components/icon";

export function ProfilePosts({ handle, initial, viewerId }: { handle: string; initial: PostForCard[]; viewerId: string | null }) {
  const [posts, setPosts] = useState(initial), [more, setMore] = useState(initial.length === 10), [loading, setLoading] = useState(false);
  const marker = useRef<HTMLDivElement>(null);
  async function loadMore() {
    if (loading || !more || !posts.length) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/u/${encodeURIComponent(handle)}/posts?cursor=${encodeURIComponent(posts.at(-1)!.id)}`);
      if (!response.ok) throw new Error("โหลดโพสต์ไม่สำเร็จ");
      const data = await response.json() as { posts: Array<Omit<PostForCard, "createdAt" | "updatedAt" | "comments"> & { createdAt: string; updatedAt: string; comments: Array<Omit<PostForCard["comments"][number], "createdAt"> & { createdAt: string }> }> };
      const next = data.posts.map(post => ({ ...post, createdAt: new Date(post.createdAt), updatedAt: new Date(post.updatedAt), comments: post.comments.map(comment => ({ ...comment, createdAt: new Date(comment.createdAt) })) })) as PostForCard[];
      setPosts(current => [...current, ...next]); setMore(next.length === 10);
    } catch { setMore(false); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    const node = marker.current; if (!node || !more) return;
    const observer = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting) void loadMore(); }, { rootMargin: "240px" });
    observer.observe(node); return () => observer.disconnect();
  }, [more, posts, loading]);
  if (posts.length === 0) return <div className="profileEmpty"><span><Icon name="spark"/></span><h2>ยังไม่มีโพสต์</h2><p>โพสต์ของผู้ใช้จะแสดงที่นี่</p></div>;
  return <><div className="profilePostList">{posts.map(post => <PostCard key={post.id} post={post} currentUserId={viewerId}/>)}</div><div ref={marker} className="profileLoadState" aria-live="polite">{loading ? "กำลังโหลดโพสต์…" : more ? "เลื่อนเพื่อดูโพสต์เพิ่มเติม" : "แสดงโพสต์ครบแล้ว"}</div></>;
}
