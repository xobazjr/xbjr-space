"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { updateProfile } from "@/src/features/social/actions";

export function ProfileEditDialog({ name, handle, bio, avatarUrl, coverUrl }: { name: string; handle: string; bio: string; avatarUrl: string | null; coverUrl: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null), fileInput = useRef<HTMLInputElement>(null), coverInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(avatarUrl), [error, setError] = useState("");
  const [coverPreview, setCoverPreview] = useState(coverUrl);
  useEffect(() => () => { if (preview && preview !== avatarUrl) URL.revokeObjectURL(preview); }, [preview, avatarUrl]);
  useEffect(() => () => { if (coverPreview && coverPreview !== coverUrl) URL.revokeObjectURL(coverPreview); }, [coverPreview, coverUrl]);
  async function chooseAvatar(file?: File) {
    setError("");
    if (!file) return;
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type) || file.size > 8 * 1024 * 1024) {
      setError("เลือกรูป JPEG, PNG หรือ WebP ขนาดไม่เกิน 8 MB"); if (fileInput.current) fileInput.current.value = ""; return;
    }
    try {
      const source = await createImageBitmap(file), side = Math.min(source.width, source.height);
      const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas unavailable");
      context.drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, 512, 512); source.close();
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("crop failed")), "image/jpeg", .88));
      const cropped = new File([blob], `${file.name.replace(/\.[^.]+$/, "")}-avatar.jpg`, { type: "image/jpeg" });
      const transfer = new DataTransfer(); transfer.items.add(cropped); if (fileInput.current) fileInput.current.files = transfer.files;
      setPreview(URL.createObjectURL(cropped));
    } catch { setError("เปิดหรือครอปรูปนี้ไม่ได้ ลองเลือกรูปอื่น"); }
  }
  async function chooseCover(file?: File) {
    setError("");
    if (!file) return;
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type) || file.size > 8 * 1024 * 1024) {
      setError("หน้าปกต้องเป็น JPEG, PNG หรือ WebP ขนาดไม่เกิน 8 MB"); if (coverInput.current) coverInput.current.value = ""; return;
    }
    try {
      const source = await createImageBitmap(file), ratio = 3;
      const cropWidth = source.width / source.height > ratio ? source.height * ratio : source.width;
      const cropHeight = source.width / source.height > ratio ? source.height : source.width / ratio;
      const canvas = document.createElement("canvas"); canvas.width = 1500; canvas.height = 500;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas unavailable");
      context.drawImage(source, (source.width - cropWidth) / 2, (source.height - cropHeight) / 2, cropWidth, cropHeight, 0, 0, 1500, 500); source.close();
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("crop failed")), "image/jpeg", .88));
      const cropped = new File([blob], `${file.name.replace(/\.[^.]+$/, "")}-cover.jpg`, { type: "image/jpeg" });
      const transfer = new DataTransfer(); transfer.items.add(cropped); if (coverInput.current) coverInput.current.files = transfer.files;
      setCoverPreview(URL.createObjectURL(cropped));
    } catch { setError("เปิดหรือครอปรูปนี้ไม่ได้ ลองเลือกรูปอื่น"); }
  }
  return <>
    <button className="profileEditTrigger" onClick={() => dialog.current?.showModal()}>แก้ไขโปรไฟล์</button>
    <dialog ref={dialog} className="profileEditDialog" onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <div className="profileEditDialogHead"><div><span>XBJR PROFILE</span><h2>แก้ไขโปรไฟล์</h2></div><button type="button" aria-label="ปิดหน้าต่าง" onClick={() => dialog.current?.close()}>×</button></div>
      <form action={updateProfile} className="profileEditForm"><div className="avatarEdit"><img src={preview || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23eee'/%3E%3C/svg%3E"} alt="ตัวอย่างรูปโปรไฟล์"/><div><label className="avatarChoose">เปลี่ยนรูป<input ref={fileInput} type="file" name="avatar" accept="image/jpeg,image/png,image/webp" onChange={event => chooseAvatar(event.currentTarget.files?.[0])}/></label><small>ครอปเป็นสี่เหลี่ยมจัตุรัส · JPEG, PNG, WebP</small></div></div>
        <div className="coverEdit"><img src={coverPreview || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 200'%3E%3Crect width='600' height='200' fill='%23eee'/%3E%3C/svg%3E"} alt="ตัวอย่างรูปหน้าปก"/><div><label className="avatarChoose">เพิ่มหรือเปลี่ยนหน้าปก<input ref={coverInput} type="file" name="cover" accept="image/jpeg,image/png,image/webp" onChange={event => chooseCover(event.currentTarget.files?.[0])}/></label><small>ครอปอัตราส่วน 3:1 · JPEG, PNG, WebP · ไม่เกิน 8 MB</small></div></div>
        <label>ชื่อที่แสดง<input name="name" required minLength={2} maxLength={60} defaultValue={name}/></label>
        <label>ชื่อผู้ใช้<input name="handle" required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_]+" defaultValue={handle}/><small>3–32 ตัว · ใช้ a-z, 0-9 และ _</small></label>
        <label>แนะนำตัว<textarea name="bio" maxLength={160} rows={3} defaultValue={bio} placeholder="เล่าเกี่ยวกับตัวคุณสั้น ๆ"/></label>
        {error && <p className="profileFormError" role="alert">{error}</p>}
        <div className="profileEditActions"><button type="button" className="profileCancel" onClick={() => dialog.current?.close()}>ยกเลิก</button><SaveButton/></div>
      </form>
    </dialog>
  </>;
}
function SaveButton() { const { pending } = useFormStatus(); return <button className="profileSave" disabled={pending}>{pending ? "กำลังบันทึก…" : "บันทึก"}</button>; }
