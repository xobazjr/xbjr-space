"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/src/components/icon";
export function NotificationBell({ count: initialCount }: { count: number }) {
  const [count, setCount] = useState(initialCount);
  useEffect(() => {
    let active = true;
    const refresh = async () => { try { const response = await fetch("/api/notifications", { cache: "no-store" }); if (response.ok) { const result = await response.json() as { unread: number }; if (active) setCount(result.unread); } } catch { /* keep the last count while offline */ } };
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  return <Link className="notificationBell" href="/notifications" aria-label={count ? `การแจ้งเตือน ${count} รายการที่ยังไม่อ่าน` : "การแจ้งเตือน"}><Icon name="bell"/>{count > 0 && <span>{count > 99 ? "99+" : count}</span>}</Link>;
}
