"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { sendMessage } from "./actions";
import styles from "@/app/messages/messages.module.css";

type ReplyTarget = { id: string; body: string; kind: string; deletedAt: Date | null } | null;
type SharedPost = { id: string; body: string; author: { profile: { name: string } | null }; media: { url: string }[] } | null;

export function MessageComposer({ conversationId, replyTarget, sharePost }: { conversationId: string; replyTarget: ReplyTarget; sharePost: SharedPost }) {
  const [preview, setPreview] = useState("");
  const [fileName, setFileName] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  function pickImage(file: File | undefined) {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(file ? URL.createObjectURL(file) : "");
    setFileName(file?.name ?? "");
  }
  const quote = replyTarget?.deletedAt ? "ข้อความถูกลบ" : replyTarget?.body || (replyTarget?.kind === "IMAGE" ? "รูปภาพ" : "โพสต์");
  return <div className={styles.composerWrap}>
    {replyTarget && <div className={styles.composerContext}><span>ตอบกลับ: {quote}</span><Link href={`/messages?conversation=${conversationId}`} aria-label="ยกเลิกการตอบกลับ">×</Link></div>}
    {sharePost && <div className={styles.composerContext}><span>แชร์โพสต์จาก {sharePost.author.profile?.name ?? "สมาชิก"}</span><Link href={`/messages?conversation=${conversationId}`} aria-label="ยกเลิกการแชร์">×</Link></div>}
    {preview && <div className={styles.imagePreview}><img src={preview} alt={`ตัวอย่าง ${fileName}`}/><span>{fileName}</span><button type="button" onClick={() => pickImage(undefined)} aria-label="นำรูปออก">×</button></div>}
    <form action={sendMessage} className={styles.composer}>
      <input type="hidden" name="conversationId" value={conversationId}/>
      {replyTarget && <input type="hidden" name="replyToId" value={replyTarget.id}/>}
      {sharePost && <input type="hidden" name="postId" value={sharePost.id}/>}
      <label className={styles.imageButton} title="แนบรูปภาพ"><span aria-hidden="true">＋</span><input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => pickImage(event.currentTarget.files?.[0])} aria-label="เลือกรูปภาพ"/></label>
      <textarea name="body" maxLength={2000} rows={1} placeholder={sharePost ? "เพิ่มข้อความถึงผู้รับ (ไม่บังคับ)" : "เขียนข้อความ..."} aria-label="ข้อความ"/>
      <SendButton/>
      <small>ส่งได้ทั้งข้อความและรูป · รูปไม่เกิน 8 MB</small>
    </form>
  </div>;
}

function SendButton() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={styles.sendButton}>{pending ? "กำลังส่ง…" : "ส่ง"}</button>;
}
