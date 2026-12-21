"use client";

import { useEffect, useState } from "react";
import styles from "@/app/messages/messages.module.css";

export function MessageImage({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => { window.removeEventListener("keydown", onKeyDown); document.body.style.overflow = previousOverflow; };
  }, [open]);
  return <>
    <button type="button" className={styles.messageImageButton} onClick={() => setOpen(true)} aria-label={`เปิดดูภาพ: ${alt}`}>
      <img className={styles.messageImage} src={src} alt={alt}/>
    </button>
    {open && <div className={styles.imagePreviewOverlay} role="dialog" aria-modal="true" aria-label="ดูรูปภาพ" onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <button type="button" className={styles.imagePreviewClose} onClick={() => setOpen(false)} aria-label="ปิดรูปภาพ">×</button>
      <img className={styles.imagePreviewFull} src={src} alt={alt}/>
    </div>}
  </>;
}
