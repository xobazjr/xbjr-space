"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/src/components/icon";
import { FriendTagPicker } from "@/src/features/social/friend-tag-picker";
import { PostLocationPicker } from "@/src/features/places/post-location-picker";
import type { PlaceResult } from "@/src/features/places/types";
import type { FriendTagOption } from "@/src/server/services/post-tags";
import styles from "@/app/shorts/shorts.module.css";

export function ShortsUpload({ friends }: { friends: FriendTagOption[] }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [duration, setDuration] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<XMLHttpRequest | null>(null);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  useEffect(() => {
    if (!open || uploading) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, uploading]);

  function chooseVideo(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.currentTarget.files?.[0] ?? null;
    setDuration(null);
    setError("");
    if (!nextFile) { setFile(null); setPreviewUrl(""); return; }
    if (nextFile.type && !["video/mp4", "video/quicktime", "application/octet-stream"].includes(nextFile.type)) {
      setFile(null); setPreviewUrl(""); setError("รองรับวิดีโอ MP4 หรือ MOV เท่านั้น"); return;
    }
    if (!/\.(mp4|mov)$/i.test(nextFile.name)) {
      setFile(null); setPreviewUrl(""); setError("เลือกไฟล์นามสกุล MP4 หรือ MOV"); return;
    }
    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
  }

  function readDuration(event: SyntheticEvent<HTMLVideoElement>) {
    const seconds = event.currentTarget.duration;
    setDuration(Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null);
  }

  function clearVideo() {
    if (uploading) return;
    setFile(null); setPreviewUrl(""); setDuration(null); setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function uploadVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || uploading) return;
    const data = new FormData(event.currentTarget);
    const caption = String(data.get("caption") ?? "").trim();
    const placeData = String(data.get("placeData") ?? "");
    const taggedUserIds = data.getAll("taggedUserIds").map(String);
    setUploading(true); setProgress(null); setError("");

    const request = new XMLHttpRequest();
    uploadRef.current = request;
    request.open("POST", "/api/shorts/upload");
    request.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    request.setRequestHeader("X-Short-Caption", encodeURIComponent(caption));
    request.setRequestHeader("X-Short-Filename", encodeURIComponent(file.name));
    request.setRequestHeader("X-Tagged-User-Ids", JSON.stringify(taggedUserIds));
    if (placeData) request.setRequestHeader("X-Short-Place-Data", encodeURIComponent(placeData));
    request.upload.onprogress = uploadEvent => {
      if (uploadEvent.lengthComputable) setProgress(Math.round((uploadEvent.loaded / uploadEvent.total) * 100));
    };
    request.onload = () => {
      uploadRef.current = null;
      if (request.status >= 200 && request.status < 300) {
        window.location.assign("/shorts?posted=1");
        return;
      }
      let message = "อัปโหลดวิดีโอไม่สำเร็จ ลองอีกครั้งได้เลย";
      try { message = (JSON.parse(request.responseText) as { error?: string }).error || message; } catch { /* Use the default error. */ }
      setError(message); setUploading(false); setProgress(null);
    };
    request.onerror = () => { uploadRef.current = null; setError("เชื่อมต่อระหว่างอัปโหลดไม่ได้ ลองอีกครั้งได้เลย"); setUploading(false); setProgress(null); };
    request.onabort = () => { uploadRef.current = null; setError("ยกเลิกการอัปโหลดแล้ว"); setUploading(false); setProgress(null); };
    request.send(file);
  }

  return <>
    <button type="button" className={styles.uploadTrigger} onClick={() => setOpen(true)}><Icon name="plus"/> โพสต์วิดีโอ</button>
    {open && typeof document !== "undefined" && createPortal(<div className={styles.uploadBackdrop} role="presentation" onClick={event => { if (!uploading && event.target === event.currentTarget) setOpen(false); }}>
      <section className={styles.uploadDialog} role="dialog" aria-modal="true" aria-labelledby="short-upload-title">
        <header className={styles.uploadDialogHead}><div><span>SHORTS</span><h2 id="short-upload-title">โพสต์วิดีโอ</h2></div><button type="button" onClick={() => setOpen(false)} disabled={uploading} aria-label="ปิดหน้าต่าง">×</button></header>
        <form onSubmit={uploadVideo} className={styles.uploadForm}>
          <label className={styles.uploadLabel}>เลือกวิดีโอ
            <input ref={inputRef} name="video" type="file" accept="video/mp4,video/quicktime,.mp4,.mov" required disabled={uploading} onChange={chooseVideo}/>
            <small>MP4 หรือ MOV · ไม่กำหนดเพดานไฟล์ตายตัว · ขึ้นกับพื้นที่จัดเก็บของเซิร์ฟเวอร์</small>
          </label>
          {previewUrl && <div className={styles.uploadPreview}><video src={previewUrl} controls playsInline preload="metadata" onLoadedMetadata={readDuration} onError={() => setDuration(null)}/><div><b>{file?.name}</b><small>{duration ? `${duration} วินาที · ` : ""}{file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : ""}</small></div></div>}
          <label className={styles.uploadLabel}>คำบรรยาย
            <textarea name="caption" rows={3} maxLength={2000} placeholder="เขียนคำบรรยายวิดีโอ…" disabled={uploading}/>
          </label>
          <div className={styles.uploadTools}><FriendTagPicker friends={friends}/><PostLocationPicker value={place} onChange={setPlace} toolbar/></div>
          {error && <p className={styles.uploadError} role="alert">{error}</p>}
          {uploading && <div className={styles.uploadProgress} role="status"><span>{progress === null ? "กำลังส่งไฟล์…" : `กำลังอัปโหลด ${progress}%`}</span>{progress !== null && <progress value={progress} max={100}/>}</div>}
          <p className={styles.uploadPrivacy}>ไม่จำกัดขนาดหรือความยาวในแอป · การอัปโหลดขึ้นกับพื้นที่และข้อจำกัดของเซิร์ฟเวอร์</p>
          <div className={styles.uploadActions}><button type="button" className={styles.uploadCancel} onClick={() => uploadRef.current?.abort()} disabled={!uploading}>ยกเลิก</button><button type="button" className={styles.uploadCancel} onClick={clearVideo} disabled={uploading}>ล้างวิดีโอ</button><button type="submit" className={styles.uploadSubmit} disabled={uploading || !file || Boolean(error)}>{uploading ? "กำลังอัปโหลด…" : <>โพสต์วิดีโอ <Icon name="arrow"/></>}</button></div>
        </form>
      </section>
    </div>, document.body)}
  </>;
}
