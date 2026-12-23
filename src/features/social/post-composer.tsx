"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { createPost } from "./actions";
import { Icon } from "@/src/components/icon";
import { MAX_IMAGE_BYTES } from "@/src/lib/limits";
import type { PlaceResult } from "@/src/features/places/types";
import { PostLocationPicker } from "@/src/features/places/post-location-picker";
import styles from "@/app/page.module.css";
import { FriendTagPicker } from "./friend-tag-picker";
import type { FriendTagOption } from "@/src/server/services/post-tags";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"]);
const acceptedExtensions = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
type PreviewImage = { id: string; file: File; url: string; alt: string };

export function PostComposer({ name, avatarUrl, placeData: initialPlaceData, friends }: { name: string; avatarUrl?: string | null; placeData?: string; friends: FriendTagOption[] }) {
  const [images, setImages] = useState<PreviewImage[]>([]);
  const [place, setPlace] = useState<PlaceResult | null>(() => parsePlaceData(initialPlaceData));
  const [fileError, setFileError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<PreviewImage[]>([]);
  imagesRef.current = images;
  useEffect(() => () => imagesRef.current.forEach(image => URL.revokeObjectURL(image.url)), []);
  useEffect(() => setPlace(parsePlaceData(initialPlaceData)), [initialPlaceData]);

  function chooseFiles(selected: FileList | null) {
    if (!selected?.length) return;
    setFileError("");
    const valid = Array.from(selected).filter(file => {
      if (!allowedTypes.has(file.type.toLowerCase()) && !acceptedExtensions.test(file.name)) { setFileError("รองรับเฉพาะ JPEG, PNG, WebP, GIF หรือ HEIC/HEIF"); return false; }
      if (file.size > MAX_IMAGE_BYTES) { setFileError("รูปแต่ละไฟล์ต้องมีขนาดไม่เกิน 8 MB"); return false; }
      return true;
    });
    const added = valid.map(file => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), alt: "" }));
    const next = [...images, ...added];
    setImages(next);
    if (inputRef.current) {
      const transfer = new DataTransfer();
      next.forEach(image => transfer.items.add(image.file));
      inputRef.current.files = transfer.files;
    }
  }

  function removeImage(id: string) {
    const next = images.filter(image => image.id !== id);
    const removed = images.find(image => image.id === id);
    if (removed) URL.revokeObjectURL(removed.url);
    setImages(next);
    if (inputRef.current) {
      const transfer = new DataTransfer();
      next.forEach(image => transfer.items.add(image.file));
      inputRef.current.files = transfer.files;
    }
  }

  function updateAlt(id: string, alt: string) {
    setImages(current => current.map(image => image.id === id ? { ...image, alt } : image));
  }

  function clearImages() {
    images.forEach(image => URL.revokeObjectURL(image.url));
    setImages([]); setFileError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function clearComposer() { clearImages(); setPlace(null); }

  return <form id="composer" action={createPost} className={styles.composer} onReset={clearComposer}>
    <div className={styles.composerTop}>{avatarUrl ? <img className={styles.avatar} src={avatarUrl} alt={`รูปโปรไฟล์ ${name}`} style={{ objectFit: "cover" }}/> : <span className={styles.avatar} aria-label={`รูปโปรไฟล์ ${name}`}>{name.slice(0, 1).toUpperCase()}</span>}<label className={styles.srOnly} htmlFor="post-body">เขียนโพสต์</label><textarea id="post-body" name="body" placeholder="มีอะไรอยากแบ่งปันไหม?" maxLength={2000}/></div>
    {images.length > 0 && <div className="postPreviewGrid" aria-label={`รูปที่เลือก ${images.length} รูป`}>{images.map((image, index) => <div className="postPreviewItem" key={image.id}><div className="postPreviewImageWrap"><img className="postPreviewImage" src={image.url} alt={image.alt || `ตัวอย่างรูปที่ ${index + 1}: ${image.file.name}`}/><button type="button" className="postPreviewRemove" onClick={() => removeImage(image.id)} aria-label={`เอารูปที่ ${index + 1} ออก`}>×</button></div><input className="postPreviewAlt" name="altText" value={image.alt} onChange={event => updateAlt(image.id, event.currentTarget.value)} placeholder={`คำอธิบายรูป ${index + 1}`} maxLength={200}/><span className="postPreviewSize">{(image.file.size / 1024).toFixed(0)} KB</span></div>)}</div>}
    {fileError && <p className="postImageError" role="alert">{fileError}</p>}
    <div className={styles.composerBottom}><div className={styles.composerTools}><label className={styles.fileButton} htmlFor="image"><Icon name="image"/> <span>{images.length ? `เพิ่มรูป (${images.length})` : "เพิ่มรูป"}</span><input ref={inputRef} id="image" name="image" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif" onChange={event => chooseFiles(event.currentTarget.files)}/></label><FriendTagPicker friends={friends} scrollable/><PostLocationPicker value={place} onChange={setPlace} toolbar/></div><SubmitButton disabled={Boolean(fileError)}/></div>
    <p className={styles.hint}>เพิ่มรูปได้หลายรูป · รูปละไม่เกิน 8 MB · JPEG, PNG, WebP, GIF หรือ HEIC/HEIF (จะแปลงเป็น JPEG)</p>
  </form>;
}

function parsePlaceData(value?: string): PlaceResult | null { if (!value) return null; try { return JSON.parse(value) as PlaceResult; } catch { return null; } }

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  const wasPending = useRef(false);
  const [success, setSuccess] = useState(false);
  useEffect(() => {
    if (pending) { wasPending.current = true; setSuccess(false); }
    else if (wasPending.current) { wasPending.current = false; document.querySelector<HTMLFormElement>("#composer")?.reset(); setSuccess(true); const timeout = window.setTimeout(() => setSuccess(false), 3500); return () => window.clearTimeout(timeout); }
  }, [pending]);
  return <><button className={styles.primaryButton} style={{ marginLeft: "auto" }} disabled={pending || disabled}>{pending ? "กำลังอัปโหลด…" : success ? "เผยแพร่แล้ว ✓" : <>เผยแพร่ <Icon name="arrow"/></>}</button><span className={styles.srOnly} aria-live="polite">{pending ? "กำลังอัปโหลดรูปและเผยแพร่โพสต์" : success ? "โพสต์เผยแพร่แล้ว" : ""}</span></>;
}
