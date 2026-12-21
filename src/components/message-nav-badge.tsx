"use client";

import { useEffect, useState } from "react";

export function MessageNavBadge({ mobile = false }: { mobile?: boolean }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/messages/unread", { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { unread: number };
        if (active) setCount(result.unread);
      } catch { /* preserve the last count while offline */ }
    };
    void refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 12000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  if (!count) return null;
  return <b className={mobile ? "mobileNavCount" : "navBadge"} aria-label={`${count} ข้อความที่ยังไม่อ่าน`}>{count > 99 ? "99+" : count}</b>;
}
