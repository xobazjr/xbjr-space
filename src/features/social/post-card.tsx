"use client";
import { useEffect, useRef, useState } from "react";
import { addComment, deletePost, editPost } from "./actions";
import { Icon } from "@/src/components/icon";
import { PlacePostCard } from "@/src/features/places/place-post-card";
import styles from "@/app/page.module.css";
export type PostForCard = { id: string; body: string; createdAt: Date; updatedAt: Date; authorId: string; author: { profile: { name: string; handle: string } | null; email: string }; media: { id: string; url: string; altText: string }[]; place: { provider: string; providerPlaceId: string; name: string; category: string; address: string; latitude: number; longitude: number } | null; comments: { id: string; body: string; createdAt: Date; author: { profile: { name: string } | null; email: string } }[] };
export function PostCard({ post, currentUserId }: { post: PostForCard; currentUserId: string | null }) {
  const [open, setOpen] = useState(false), [editing, setEditing] = useState(false);
  const name = post.author.profile?.name ?? post.author.email;
  return <article className={styles.post}><header className={styles.postHead}><span className={styles.avatar}>{name.slice(0,1).toUpperCase()}</span><div className={styles.author}><b>{name}</b><small>@{post.author.profile?.handle ?? "member"} · {new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(post.createdAt)}{post.updatedAt > post.createdAt && " · แก้ไขแล้ว"}</small></div>{currentUserId === post.authorId && <details className={styles.postMenu}><summary aria-label="ตัวเลือกโพสต์"><Icon name="more"/></summary><div><button onClick={() => setEditing(!editing)}>แก้ไขโพสต์</button><form action={deletePost}><input type="hidden" name="postId" value={post.id}/><button>ลบโพสต์</button></form></div></details>}</header>
    {editing ? <form action={editPost} className={styles.editForm}><input type="hidden" name="postId" value={post.id}/><textarea name="body" defaultValue={post.body} maxLength={2000} required/><div><button type="button" className={styles.textButton} onClick={() => setEditing(false)}>ยกเลิก</button><button className={styles.primaryButton}>บันทึก</button></div></form> : post.body && <p className={styles.postBody}>{post.body}</p>}
    {post.place && <PlacePostCard place={post.place}/>}
    {post.media.length > 0 && <ImageCarousel images={post.media}/>}
    <div className={styles.postActions}><button onClick={() => setOpen(!open)} aria-expanded={open}><Icon name="comment"/> <span>{post.comments.length} ความคิดเห็น</span></button><button onClick={() => navigator.clipboard?.writeText(window.location.href + `#${post.id}`)}><Icon name="share"/> <span>แชร์</span></button></div>
    {open && <div className={styles.comments} id={post.id}>{post.comments.map(c => <div className={styles.comment} key={c.id}><span className={styles.avatar}>{(c.author.profile?.name ?? c.author.email).slice(0,1).toUpperCase()}</span><p><b>{c.author.profile?.name ?? c.author.email}</b>{c.body}</p></div>)}{currentUserId ? <form action={addComment} className={styles.commentForm}><input type="hidden" name="postId" value={post.id}/><input name="body" placeholder="เขียนความคิดเห็น…" maxLength={1000} required aria-label="เขียนความคิดเห็น"/><button aria-label="ส่งความคิดเห็น" style={{ display: "grid", placeItems: "center", padding: 0, lineHeight: 1 }}><Icon name="arrow"/></button></form> : <p className={styles.commentLogin}>เข้าสู่ระบบเพื่อแสดงความคิดเห็น</p>}</div>}
  </article>;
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
