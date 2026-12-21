"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/src/components/icon";
import styles from "@/app/shorts/shorts-viewer.module.css";
import { LikeButton } from "@/src/features/social/like-button";
import { ShortEditDialog } from "./short-edit-dialog";
import type { FriendTagOption } from "@/src/server/services/post-tags";
import type { PlaceResult } from "@/src/features/places/types";

export type ShortsFeedItem = {
  id: string;
  postId: string;
  authorId: string;
  url: string;
  altText: string;
  body: string;
  author: string;
  authorAvatarUrl?: string | null;
  place?: PlaceResult | null;
  taggedUsers?: Array<{ id: string; name: string; handle: string }>;
  likeCount: number;
  likedByViewer: boolean;
};

export function ShortsFeed({ videos, initialId, currentUserId, friends = [] }: { videos: ShortsFeedItem[]; initialId?: string; currentUserId?: string; friends?: FriendTagOption[] }) {
  const feedRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const startIndex = initialId ? Math.max(0, videos.findIndex(video => video.id === initialId)) : 0;
  const [activeIndex, setActiveIndex] = useState(startIndex);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [copiedClipId, setCopiedClipId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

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
        <div className={styles.clipCaption}><div style={{ display: "flex", alignItems: "center", gap: 7 }}>{item.authorAvatarUrl ? <img src={item.authorAvatarUrl} alt="" style={{ width: 27, height: 27, borderRadius: "50%", objectFit: "cover" }}/> : <span style={{ display: "grid", placeItems: "center", width: 27, height: 27, borderRadius: "50%", background: "#555", fontSize: 11 }}>{item.author.slice(0, 1).toUpperCase()}</span>}<b>{item.author}</b></div><p>{item.altText || item.body || "วิดีโอสั้น"}</p>{item.place && <a className={styles.clipLocation} href={shortPlaceMapUrl(item.place)} target="_blank" rel="noreferrer"><Icon name="map" style={{ width: 13, height: 13 }}/>{item.place.name}</a>}{!!item.taggedUsers?.length && <div className={styles.clipTags}><span>แท็ก</span>{item.taggedUsers.map(person => <Link key={person.id} href={`/u/${encodeURIComponent(person.handle)}`}>@{person.handle}</Link>)}</div>}</div>
        <div className={styles.clipActions}>
          <LikeButton postId={item.postId} initialCount={item.likeCount} initialLiked={item.likedByViewer} compact/>
          <button type="button" onClick={togglePlayback} aria-label={playing ? "หยุดวิดีโอ" : "เล่นวิดีโอ"}>{playing ? <span className={styles.pauseGlyph}>Ⅱ</span> : <Icon name="play"/>}</button>
          <button type="button" onClick={() => setMuted(value => !value)} aria-label={muted ? "เปิดเสียง" : "ปิดเสียง"}><Icon name={muted ? "mute" : "volume"}/></button>
          <button type="button" onClick={() => shareClip(item)} aria-label={copiedClipId === item.id ? "คัดลอกลิงก์แล้ว" : "แชร์วิดีโอ"}><Icon name={copiedClipId === item.id ? "check" : "share"}/></button>
          {item.authorId === currentUserId && <button type="button" onClick={() => { setPlaying(false); setEditingId(item.id); }} aria-label="แก้ไข Shorts"><Icon name="edit"/></button>}
        </div>
      </div>
      <span className={styles.swipeHint} aria-hidden="true">ปัดขึ้นเพื่อดูคลิปถัดไป</span>
    </section>)}
    {editingId && videos.find(item => item.id === editingId) && <ShortEditDialog item={videos.find(item => item.id === editingId)!} friends={friends} onClose={() => setEditingId(null)}/>}
  </div>;
}

function shortPlaceMapUrl(place: NonNullable<ShortsFeedItem["place"]>) {
  const [type, id] = place.providerPlaceId.split("/");
  if (place.provider === "osm" && type === "pin") return `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}`;
  if (place.provider === "osm" && /^(node|way|relation)$/.test(type ?? "")) return `https://www.openstreetmap.org/${type}/${id}`;
  return `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`;
}
