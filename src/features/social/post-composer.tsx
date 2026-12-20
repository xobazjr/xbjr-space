"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { createPost } from "./actions";
import { Icon } from "@/src/components/icon";
import { MAX_IMAGE_BYTES, MAX_POST_IMAGES } from "@/src/lib/limits";
import type { PlaceResult } from "@/src/features/places/types";
import placeStyles from "@/src/features/places/places.module.css";
import styles from "@/app/page.module.css";
import { FriendTagPicker } from "./friend-tag-picker";
import type { FriendTagOption } from "@/src/server/services/post-tags";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
type PreviewImage = { id: string; file: File; url: string; alt: string };

export function PostComposer({ name, placeData: initialPlaceData, friends }: { name: string; placeData?: string; friends: FriendTagOption[] }) {
  const [images, setImages] = useState<PreviewImage[]>([]);
  const [placeData, setPlaceData] = useState(initialPlaceData ?? "");
  const [fileError, setFileError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<PreviewImage[]>([]);
  imagesRef.current = images;
  useEffect(() => () => imagesRef.current.forEach(image => URL.revokeObjectURL(image.url)), []);
  useEffect(() => setPlaceData(initialPlaceData ?? ""), [initialPlaceData]);

  function chooseFiles(selected: FileList | null) {
    if (!selected?.length) return;
    setFileError("");
    const valid = Array.from(selected).filter(file => {
      if (!allowedTypes.has(file.type)) { setFileError("รองรับเฉพาะ JPEG, PNG, WebP หรือ GIF"); return false; }
      if (file.size > MAX_IMAGE_BYTES) { setFileError("รูปแต่ละไฟล์ต้องมีขนาดไม่เกิน 8 MB"); return false; }
      return true;
    });
    const available = MAX_POST_IMAGES - images.length;
    if (valid.length > available) setFileError(`โพสต์หนึ่งเพิ่มได้ไม่เกิน ${MAX_POST_IMAGES} รูป`);
    const added = valid.slice(0, available).map(file => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), alt: "" }));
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

  function clearComposer() { clearImages(); setPlaceData(""); }

  return <form id="composer" action={createPost} className={styles.composer} onReset={clearComposer}>
    <input type="hidden" name="placeData" value={placeData}/>
    <div className={styles.composerTop}><span className={styles.avatar} aria-label={`รูปโปรไฟล์ ${name}`}>{name.slice(0, 1).toUpperCase()}</span><label className={styles.srOnly} htmlFor="post-body">เขียนโพสต์</label><textarea id="post-body" name="body" placeholder="มีอะไรอยากแบ่งปันไหม?" maxLength={2000}/></div>
    {placeData && <ComposerPlaceAttachment placeData={placeData} onRemove={() => setPlaceData("")}/>}
    {images.length > 0 && <div className="postPreviewGrid" aria-label={`รูปที่เลือก ${images.length} จาก ${MAX_POST_IMAGES} รูป`}>{images.map((image, index) => <div className="postPreviewItem" key={image.id}><div className="postPreviewImageWrap"><img className="postPreviewImage" src={image.url} alt={image.alt || `ตัวอย่างรูปที่ ${index + 1}: ${image.file.name}`}/><button type="button" className="postPreviewRemove" onClick={() => removeImage(image.id)} aria-label={`เอารูปที่ ${index + 1} ออก`}>×</button></div><input className="postPreviewAlt" name="altText" value={image.alt} onChange={event => updateAlt(image.id, event.currentTarget.value)} placeholder={`คำอธิบายรูป ${index + 1}`} maxLength={200}/><span className="postPreviewSize">{(image.file.size / 1024).toFixed(0)} KB</span></div>)}</div>}
    {fileError && <p className="postImageError" role="alert">{fileError}</p>}
    <div className={styles.composerBottom}><label className={styles.fileButton} htmlFor="image"><Icon name="image"/> <span>{images.length ? `เพิ่มรูป (${images.length}/${MAX_POST_IMAGES})` : "เพิ่มรูป"}</span><input ref={inputRef} id="image" name="image" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => chooseFiles(event.currentTarget.files)}/></label><FriendTagPicker friends={friends}/><SubmitButton disabled={Boolean(fileError)}/></div>
    <p className={styles.hint}>เพิ่มได้สูงสุด {MAX_POST_IMAGES} รูป · รูปละไม่เกิน 8 MB · JPEG, PNG, WebP หรือ GIF</p>
  </form>;
}

function ComposerPlaceAttachment({ placeData, onRemove }: { placeData: string; onRemove: () => void }) {
  let place: PlaceResult | null = null;
  try { place = JSON.parse(placeData) as PlaceResult; } catch { place = null; }
  return <div className={placeStyles.composerPlaceAttachment}><span aria-hidden="true">⌖</span><div><b>{place?.name ?? "สถานที่ที่เลือก"}</b><small>{place?.address || "ข้อมูลสถานที่จาก OpenStreetMap"}</small></div><button type="button" onClick={onRemove} aria-label="เอาสถานที่ออกจากโพสต์">×</button></div>;
}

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
