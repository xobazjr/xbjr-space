"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/src/components/icon";
import { FriendTagPicker } from "@/src/features/social/friend-tag-picker";
import { PostLocationPicker } from "@/src/features/places/post-location-picker";
import type { PlaceResult } from "@/src/features/places/types";
import type { FriendTagOption } from "@/src/server/services/post-tags";
import styles from "@/app/shorts/shorts-viewer.module.css";

type ShortEditable = { id: string; body: string; place?: PlaceResult | null; taggedUsers?: Array<{ id: string }> };

export function ShortEditDialog({ item, friends, onClose }: { item: ShortEditable; friends: FriendTagOption[]; onClose: () => void }) {
  const [place, setPlace] = useState(item.place ?? null);
  const [video, setVideo] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape" && !saving) onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose, saving]);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const caption = String(data.get("caption") ?? "").trim();
    const placeData = String(data.get("placeData") ?? "");
    const taggedUserIds = data.getAll("taggedUserIds").map(String);
    if (video && !/\.(mp4|mov)$/i.test(video.name)) { setError("เลือกวิดีโอ MP4 หรือ MOV"); return; }
    setSaving(true); setError("");
    const request = new XMLHttpRequest();
    request.open("PATCH", `/api/shorts/${encodeURIComponent(item.id)}`);
    request.setRequestHeader("X-Short-Caption", encodeURIComponent(caption));
    request.setRequestHeader("X-Tagged-User-Ids", JSON.stringify(taggedUserIds));
    if (placeData) request.setRequestHeader("X-Short-Place-Data", encodeURIComponent(placeData));
    if (video) {
      request.setRequestHeader("Content-Type", video.type || "application/octet-stream");
      request.setRequestHeader("X-Short-Filename", encodeURIComponent(video.name));
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) { window.location.reload(); return; }
      let message = "บันทึกการแก้ไขไม่สำเร็จ ลองอีกครั้งได้เลย";
      try { message = (JSON.parse(request.responseText) as { error?: string }).error || message; } catch { /* Keep the default message. */ }
      setError(message); setSaving(false);
    };
    request.onerror = () => { setError("เชื่อมต่อไม่ได้ ลองบันทึกอีกครั้ง"); setSaving(false); };
    request.send(video);
  }

  if (typeof document === "undefined") return null;
  return createPortal(<div className={styles.editBackdrop} role="presentation" onClick={event => { if (event.target === event.currentTarget && !saving) onClose(); }}>
    <section className={styles.editDialog} role="dialog" aria-modal="true" aria-labelledby="short-edit-title">
      <header><div><span>SHORTS</span><h2 id="short-edit-title">แก้ไขวิดีโอ</h2></div><button type="button" onClick={onClose} disabled={saving} aria-label="ปิดหน้าต่าง">×</button></header>
      <form onSubmit={save}>
        <label>คำบรรยาย<textarea name="caption" defaultValue={item.body} maxLength={2000} rows={4} disabled={saving} placeholder="เขียนคำบรรยายวิดีโอ…"/></label>
        <label className={styles.editVideoLabel}>เปลี่ยนไฟล์วิดีโอ (ไม่บังคับ)<input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" disabled={saving} onChange={event => setVideo(event.currentTarget.files?.[0] ?? null)}/><small>{video ? `ไฟล์ใหม่: ${video.name}` : "ไม่เลือกไฟล์เพื่อเก็บวิดีโอปัจจุบันไว้"}</small></label>
        <div className={styles.editTools}><PostLocationPicker value={place} onChange={setPlace} toolbar/><FriendTagPicker friends={friends} initialSelected={(item.taggedUsers ?? []).map(person => person.id)}/></div>
        {error && <p className={styles.editError} role="alert">{error}</p>}
        <footer><button type="button" onClick={onClose} disabled={saving}>ยกเลิก</button><button type="submit" disabled={saving}>{saving ? "กำลังบันทึก…" : <>บันทึกการแก้ไข <Icon name="check"/></>}</button></footer>
      </form>
    </section>
  </div>, document.body);
}
