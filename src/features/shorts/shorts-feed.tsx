"use client";

import { useEffect, useRef, useState } from "react";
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
  likeCount: number;
  likedByViewer: boolean;
};

export function ShortsFeed({ videos }: { videos: ShortsFeedItem[] }) {
  const feedRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);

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

  return <div className={styles.feed} ref={feedRef} aria-label="ฟีดวิดีโอ Shorts">
    {videos.map((item, index) => <section className={styles.slide} data-short-slide data-index={index} key={item.id}>
      <div className={styles.videoFrame}>
        <video
          ref={element => { videoRefs.current[index] = element; }}
          src={item.url}
          playsInline
          loop
          muted
          preload={index === 0 ? "auto" : "metadata"}
          aria-label={item.altText || item.body || "วิดีโอสั้น"}
          onClick={togglePlayback}
        />
        <div className={styles.videoShade}/>
        <div className={styles.clipCaption}><b>{item.author}</b><p>{item.altText || item.body || "วิดีโอสั้น"}</p></div>
        <div className={styles.clipActions}>
          <LikeButton postId={item.postId} initialCount={item.likeCount} initialLiked={item.likedByViewer} compact/>
          <button type="button" onClick={togglePlayback} aria-label={playing ? "หยุดวิดีโอ" : "เล่นวิดีโอ"}>{playing ? <span className={styles.pauseGlyph}>Ⅱ</span> : <Icon name="play"/>}</button>
          <button type="button" onClick={() => setMuted(value => !value)} aria-label={muted ? "เปิดเสียง" : "ปิดเสียง"}><Icon name={muted ? "mute" : "volume"}/></button>
        </div>
      </div>
      <span className={styles.swipeHint} aria-hidden="true">ปัดขึ้นเพื่อดูคลิปถัดไป</span>
    </section>)}
  </div>;
}
