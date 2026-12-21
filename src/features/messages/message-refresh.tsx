"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function MessageRefresh({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [enabled, router]);
  return null;
}
