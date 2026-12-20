"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { addComment } from "@/src/features/social/actions";
import { Icon } from "@/src/components/icon";

export type ViewerShort = { id: string; url: string; altText: string; post: { id: string; body: string; authorId: string; author: { email: string; profile: { name: string; handle: string } | null }; comments: { id: string; body: string; author: { email: string; profile: { name: string } | null } }[] } };
export function ShortsViewer({ shorts, initialId, returnTo, currentUserId }: { shorts: ViewerShort[]; initialId: string; returnTo: string; currentUserId: string | null }) {
  const start = Math.max(0, shorts.findIndex(short => short.id === initialId));
  const [active, setActive] = useState(start), [muted, setMuted] = useState(true), [showComments, setShowComments] = useState(false);
  const refs = useRef<Array<HTMLVideoElement | null>>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const frame = requestAnimationFrame(() => { const container = scrollRef.current; if (container) container.scrollTo({ top: start * container.clientHeight }); }); return () => cancelAnimationFrame(frame); }, [start]);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      const index = Number((entry.target as HTMLElement).dataset.index);
      const video = refs.current[index];
      if (entry.isIntersecting && entry.intersectionRatio >= .65) { setActive(index); void video?.play().catch(() => {}); }
      else video?.pause();
    }), { threshold: [.25, .65, .9] });
    refs.current.forEach(video => { if (video) observer.observe(video); });
    return () => observer.disconnect();
  }, [shorts.length]);
  useEffect(() => { refs.current.forEach((video, index) => { if (video) video.muted = muted || index !== active; }); }, [active, muted]);

  return <main className="shortsViewer"><Link className="viewerBack" href={returnTo} aria-label="กลับหน้าโปรไฟล์"><Icon name="back"/></Link><div className="viewerScroll" ref={scrollRef}>{shorts.map((short, index) => <section className="viewerSlide" key={short.id}><video ref={element => { refs.current[index] = element; }} data-index={index} src={short.url} playsInline loop muted preload={index === start ? "auto" : "metadata"} aria-label={short.altText || short.post.body || "วิดีโอสั้น"}/><div className="viewerShade"/><div className="viewerContent"><div className="viewerAuthor"><span>{short.post.author.profile?.name.slice(0, 1).toUpperCase() ?? "X"}</span><b>{short.post.author.profile?.name ?? short.post.author.email}</b><small>@{short.post.author.profile?.handle ?? "member"}</small></div><p>{short.altText || short.post.body || "วิดีโอสั้น"}</p><div className="viewerActions"><button onClick={() => setMuted(value => !value)} aria-label={muted ? "เปิดเสียง" : "ปิดเสียง"}><Icon name={muted ? "mute" : "volume"}/></button><button onClick={() => setShowComments(value => !value)} aria-expanded={showComments} aria-label="แสดงความคิดเห็น"><Icon name="comment"/><span>{short.post.comments.length}</span></button></div>{showComments && index === active && <div className="viewerComments"><div className="viewerCommentList">{short.post.comments.slice(-4).map(comment => <p key={comment.id}><b>{comment.author.profile?.name ?? comment.author.email}</b> {comment.body}</p>)}</div>{currentUserId ? <form action={addComment}><input type="hidden" name="postId" value={short.post.id}/><input name="body" placeholder="เขียนความคิดเห็น…" maxLength={1000} required/><button aria-label="ส่งความคิดเห็น"><Icon name="arrow"/></button></form> : <small>เข้าสู่ระบบเพื่อแสดงความคิดเห็น</small>}</div>}</div></section>)}</div><div className="viewerPosition" aria-live="polite">{active + 1} / {shorts.length}</div></main>;
}
