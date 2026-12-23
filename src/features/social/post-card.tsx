"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { deletePost, editPost } from "./actions";
import { Icon } from "@/src/components/icon";
import { PlacePostCard } from "@/src/features/places/place-post-card";
import styles from "@/app/page.module.css";
import { CommentsThread, type CommentRecord } from "./comments-thread";
import { LikeButton } from "./like-button";
import { FriendTagPicker } from "./friend-tag-picker";
import type { FriendTagOption } from "@/src/server/services/post-tags";
import { PostLocationPicker } from "@/src/features/places/post-location-picker";
import type { PlaceResult } from "@/src/features/places/types";
export type TaggedProfile = { id: string; name: string; handle: string };
export type PostForCard = { id: string; body: string; createdAt: Date; updatedAt: Date; authorId: string; author: { profile: { name: string; handle: string; avatarUrl?: string | null } | null; email: string }; media: { id: string; url: string; altText: string; kind: string }[]; place: { provider: string; providerPlaceId: string; name: string; category: string; address: string; latitude: number; longitude: number } | null; comments: CommentRecord[]; taggedUsers?: TaggedProfile[]; likeCount: number; likedByViewer: boolean };
export function PostCard({ post, currentUserId, onUnlike, showVideo = false, showComments = true }: { post: PostForCard; currentUserId: string | null; onUnlike?: () => void; showVideo?: boolean; showComments?: boolean }) {
  const [open, setOpen] = useState(false), [editing, setEditing] = useState(false), [shareMessage, setShareMessage] = useState("");
  const [friends, setFriends] = useState<FriendTagOption[] | null>(null), [loadingFriends, setLoadingFriends] = useState(false);
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [newImages, setNewImages] = useState<File[]>([]);
  const name = post.author.profile?.name ?? post.author.email;
  const images = post.media.filter(media => media.kind === "image");
  const videos = post.media.filter(media => media.kind === "video");
  async function sharePost() {
    const permalink = new URL(`/posts/${post.id}`, window.location.origin).toString();
    if (navigator.share) {
      try { await navigator.share({ title: `โพสต์จาก ${name}`, url: permalink }); return; }
      catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(permalink);
      setShareMessage("คัดลอกลิงก์โพสต์แล้ว");
      window.setTimeout(() => setShareMessage(""), 2200);
    } catch { window.location.assign(permalink); }
  }
  async function startEditing() {
    setEditing(true);
    setPlace(toPlaceResult(post.place));
    if (friends !== null || loadingFriends) return;
    setLoadingFriends(true);
    try {
      const response = await fetch("/api/friends/tag-options", { cache: "no-store" });
      const result = await response.json() as { friends?: FriendTagOption[] };
      setFriends(response.ok ? result.friends ?? [] : []);
    } catch { setFriends([]); }
    finally { setLoadingFriends(false); }
  }
  return <article id={`post-${post.id}`} className={styles.post}><header className={styles.postHead}>{post.author.profile?.avatarUrl ? <img className={styles.avatar} src={post.author.profile.avatarUrl} alt={`รูปโปรไฟล์ ${name}`} style={{ objectFit: "cover" }}/> : <span className={styles.avatar}>{name.slice(0,1).toUpperCase()}</span>}<div className={styles.author}><b>{name}</b><small>@{post.author.profile?.handle ?? "member"} · {new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(post.createdAt)}{post.updatedAt > post.createdAt && " · แก้ไขแล้ว"}</small></div>{currentUserId === post.authorId && <details className={styles.postMenu}><summary aria-label="ตัวเลือกโพสต์"><Icon name="more"/></summary><div><button type="button" onClick={() => editing ? setEditing(false) : void startEditing()}>แก้ไขโพสต์</button><form action={deletePost}><input type="hidden" name="postId" value={post.id}/><button>ลบโพสต์</button></form></div></details>}</header>
    {editing ? <form action={editPost} className={styles.editForm}><input type="hidden" name="postId" value={post.id}/><textarea name="body" defaultValue={post.body} maxLength={2000} placeholder="เขียนข้อความโพสต์…"/><div className={styles.editImageAltList}>{newImages.map((file, index) => <label key={`${file.name}-${index}`}>{file.name}<input name="altText" maxLength={200} placeholder={`คำอธิบายรูปที่ ${index + 1}`}/></label>)}</div><div className={styles.composerBottom}><div className={styles.composerTools}><label className={styles.fileButton}><Icon name="image"/> <span>เพิ่มรูป{newImages.length ? ` (${newImages.length})` : ""}</span><input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif" multiple onChange={event => setNewImages(Array.from(event.currentTarget.files ?? []))}/></label>{loadingFriends ? <span className={styles.editLoading}>กำลังโหลดเพื่อน…</span> : friends && <FriendTagPicker friends={friends} initialSelected={post.taggedUsers?.map(person => person.id) ?? []} scrollable/>}<PostLocationPicker value={place} onChange={setPlace} toolbar/></div><div className={styles.editFormActions}><button type="button" className={styles.textButton} onClick={() => setEditing(false)}>ยกเลิก</button><button className={styles.primaryButton}>บันทึก</button></div></div></form> : post.body && <p className={styles.postBody}>{post.body}</p>}
    {!!post.taggedUsers?.length && <p className={styles.postTags}><span>แท็ก</span>{post.taggedUsers.map(person => <Link key={person.id} href={`/u/${encodeURIComponent(person.handle)}`}>@{person.handle}</Link>)}</p>}
    {post.place && <PlacePostCard place={post.place}/>}
    {images.length > 0 && <ImageCarousel images={images}/>}
    {showVideo && videos.map(video => <video key={video.id} src={video.url} controls playsInline preload="metadata" aria-label={video.altText || post.body || "วิดีโอ"} style={{ display: "block", width: "100%", maxHeight: 560, marginTop: 13, borderRadius: 13, background: "#111", objectFit: "contain" }}/>) }
    <div className={styles.postActions}>{showComments && <button onClick={() => setOpen(!open)} aria-expanded={open}><Icon name="comment"/> <span>{post.comments.length} ความคิดเห็น</span></button>}<LikeButton postId={post.id} initialCount={post.likeCount} initialLiked={post.likedByViewer} onUnlike={onUnlike}/><button onClick={sharePost} aria-label={shareMessage || "แชร์ลิงก์โพสต์"}><Icon name="share"/> <span>{shareMessage || "แชร์"}</span></button><Link href={`/messages?share=${encodeURIComponent(post.id)}`} aria-label="ส่งโพสต์ในแชท"><Icon name="messages"/> <span>ส่งในแชท</span></Link></div>
    {showComments && open && <div className={styles.comments} id={post.id}><CommentsThread postId={post.id} comments={post.comments} currentUserId={currentUserId}/></div>}
  </article>;
}

function toPlaceResult(place: PostForCard["place"]): PlaceResult | null {
  if (!place) return null;
  const provider = place.provider === "google" ? "google" : "osm";
  const [type, id] = place.providerPlaceId.split("/");
  const mapUrl = provider === "osm" && type === "pin" ? `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}` : provider === "osm" && /^(node|way|relation)$/.test(type ?? "") ? `https://www.openstreetmap.org/${type}/${id}` : `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`;
  const category = new Set(["attraction", "mall", "cafe", "restaurant", "park", "other"]).has(place.category) ? place.category as PlaceResult["category"] : "other";
  return { ...place, provider, category, mapUrl, photoUrl: null };
}

function ImageCarousel({ images }: { images: PostForCard["media"] }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);
  const touchStart = useRef<number | null>(null);
  useEffect(() => {
    if (preview === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreview(null);
      if (event.key === "ArrowLeft") setPreview(index => Math.max(0, (index ?? 0) - 1));
      if (event.key === "ArrowRight") setPreview(index => Math.min(images.length - 1, (index ?? 0) + 1));
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [preview, images.length]);
  function move(direction: -1 | 1) {
    track.current?.scrollBy({ left: direction * (track.current.clientWidth || 1), behavior: "smooth" });
  }
  return <section className="postGallery" aria-label={`แกลเลอรีรูปภาพ ${images.length} รูป`}>
    <div className="postGalleryTrack" ref={track} onScroll={event => setActive(Math.round(event.currentTarget.scrollLeft / (event.currentTarget.clientWidth || 1)))}>
      {images.map((image, index) => <div className="postGallerySlide" key={image.id}><button type="button" className="galleryZoomButton" onClick={() => setPreview(index)} aria-label={`เปิดดูภาพที่ ${index + 1} เต็มจอ`}><img src={image.url} alt={image.altText || `ภาพที่ ${index + 1} จาก ${images.length}`}/></button></div>)}
    </div>
    {images.length > 1 && <><button type="button" className="galleryArrow galleryPrevious" onClick={() => move(-1)} disabled={active === 0} aria-label="รูปก่อนหน้า"><Icon name="back"/></button><button type="button" className="galleryArrow galleryNext" onClick={() => move(1)} disabled={active === images.length - 1} aria-label="รูปถัดไป"><Icon name="back"/></button><span className="galleryCount" aria-live="polite">{active + 1} / {images.length}</span><div className="galleryDots" aria-label={`รูปที่ ${active + 1} จาก ${images.length}`}>{images.map((image, index) => <button key={image.id} type="button" onClick={() => track.current?.scrollTo({ left: index * (track.current.clientWidth || 1), behavior: "smooth" })} aria-label={`ไปที่รูป ${index + 1}`} aria-current={active === index ? "true" : undefined}/>)}</div></>}
    {preview !== null && <div className="imageLightbox" role="dialog" aria-modal="true" aria-label={`ดูรูปที่ ${preview + 1} จาก ${images.length}`} onClick={event => { if (event.target === event.currentTarget) setPreview(null); }} onTouchStart={event => { touchStart.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={event => { if (touchStart.current === null) return; const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current; if (Math.abs(delta) > 50) setPreview(index => Math.max(0, Math.min(images.length - 1, (index ?? 0) + (delta < 0 ? 1 : -1)))); touchStart.current = null; }}><button type="button" className="lightboxClose" onClick={() => setPreview(null)} aria-label="ปิดรูป">×</button>{images.length > 1 && <button type="button" className="lightboxArrow lightboxPrevious" onClick={() => setPreview(index => Math.max(0, (index ?? 0) - 1))} disabled={preview === 0} aria-label="รูปก่อนหน้า"><Icon name="back"/></button>}<img src={images[preview].url} alt={images[preview].altText || `ภาพที่ ${preview + 1} จาก ${images.length}`}/>{images.length > 1 && <button type="button" className="lightboxArrow lightboxNext" onClick={() => setPreview(index => Math.min(images.length - 1, (index ?? 0) + 1))} disabled={preview === images.length - 1} aria-label="รูปถัดไป"><Icon name="back"/></button>}<span className="lightboxCount">{preview + 1} / {images.length}</span></div>}
  </section>;
}
