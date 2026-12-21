"use client";

import { useEffect, useRef } from "react";

export function MessageListScroll({ latestMessageId }: { latestMessageId: string }) {
  const firstRender = useRef(true);
  const previousMessageId = useRef(latestMessageId);
  useEffect(() => {
    const list = document.querySelector<HTMLElement>("[data-message-list]");
    if (!list) return;
    const distanceFromBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
    if (firstRender.current || (previousMessageId.current !== latestMessageId && distanceFromBottom < 180)) {
      list.scrollTop = list.scrollHeight;
    }
    firstRender.current = false;
    previousMessageId.current = latestMessageId;
  }, [latestMessageId]);
  return null;
}
