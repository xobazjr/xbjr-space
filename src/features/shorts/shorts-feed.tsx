"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/src/components/icon";
import styles from "@/app/shorts/shorts-viewer.module.css";
import { LikeButton } from "@/src/features/social/like-button";

export type ShortsFeedItem = {
  id: string;
  postId: string;
  url: string;
  altText: string;
  body: string;
  author: string;
  taggedUsers?: Array<{ id: string; name: string; handle: string }>;
  likeCount: number;
  likedByViewer: boolean;
};

export function ShortsFeed({ videos, initialId }: { videos: ShortsFeedItem[]; initialId?: string }) {
  const feedRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const startIndex = initialId ? Math.max(0, videos.findIndex(video => video.id === initialId)) : 0;
  const [activeIndex, setActiveIndex] = useState(startIndex);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [copiedClipId, setCopiedClipId] = useState("");

  useEffect(() => {
    const root = feedRef.current;
    if (root && startIndex > 0) root.scrollTo({ top: startIndex * root.clientHeight });
  }, [startIndex]);

  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
          const index = Number((entry.target as HTMLElement).dataset.index);
          setActiveIndex(index);
          setPlaying(true);
        }
      }
    }, { root, threshold: [0.65, 0.85] });
    root.querySelectorAll("[data-short-slide]").forEach(slide => observer.observe(slide));
    return () => observer.disconnect();
  }, [videos.length]);

  useEffect(() => {
    videoRefs.current.forEach((video, index) => {
      if (!video) return;
      video.muted = muted;
      if (index === activeIndex && playing) void video.play().catch(() => setPlaying(false));
      else video.pause();
    });
  }, [activeIndex, muted, playing]);

  function togglePlayback() {
    const video = videoRefs.current[activeIndex];
    if (!video) return;
    if (video.paused) {
      void video.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      video.pause();
      setPlaying(false);
    }
  }

  async function shareClip(item: ShortsFeedItem) {
    const permalink = new URL(`/shorts/${item.id}`, window.location.origin).toString();
    if (navigator.share) {
      try { await navigator.share({ title: `XBJR Shorts · ${item.author}`, url: permalink }); return; }
      catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(permalink);
      setCopiedClipId(item.id);
      window.setTimeout(() => setCopiedClipId(current => current === item.id ? "" : current), 2000);
    } catch { window.location.assign(permalink); }
  }

  return <div className={styles.feed} ref={feedRef} aria-label="ฟีดวิดีโอ Shorts">
    {videos.map((item, index) => <section className={styles.slide} data-short-slide data-index={index} key={item.id}>
      <div className={styles.videoFrame}>
        <video
          ref={element => { videoRefs.current[index] = element; }}
          src={item.url}
          playsInline
          loop
          muted
          preload={index === startIndex ? "auto" : "metadata"}
          aria-label={item.altText || item.body || "วิดีโอสั้น"}
          onClick={togglePlayback}
        />
        <div className={styles.videoShade}/>
        <div className={styles.clipCaption}><b>{item.author}</b><p>{item.altText || item.body || "วิดีโอสั้น"}</p>{!!item.taggedUsers?.length && <div className={styles.clipTags}><span>แท็ก</span>{item.taggedUsers.map(person => <Link key={person.id} href={`/u/${encodeURIComponent(person.handle)}`}>@{person.handle}</Link>)}</div>}</div>
        <div className={styles.clipActions}>
          <LikeButton postId={item.postId} initialCount={item.likeCount} initialLiked={item.likedByViewer} compact/>
          <button type="button" onClick={togglePlayback} aria-label={playing ? "หยุดวิดีโอ" : "เล่นวิดีโอ"}>{playing ? <span className={styles.pauseGlyph}>Ⅱ</span> : <Icon name="play"/>}</button>
          <button type="button" onClick={() => setMuted(value => !value)} aria-label={muted ? "เปิดเสียง" : "ปิดเสียง"}><Icon name={muted ? "mute" : "volume"}/></button>
          <button type="button" onClick={() => shareClip(item)} aria-label={copiedClipId === item.id ? "คัดลอกลิงก์แล้ว" : "แชร์วิดีโอ"}><Icon name={copiedClipId === item.id ? "check" : "share"}/></button>
        </div>
      </div>
      <span className={styles.swipeHint} aria-hidden="true">ปัดขึ้นเพื่อดูคลิปถัดไป</span>
    </section>)}
  </div>;
}
