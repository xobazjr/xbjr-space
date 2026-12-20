"use client";

import { useState, useTransition } from "react";
import { togglePostLike } from "./actions";
import styles from "./like-button.module.css";

export function LikeButton({ postId, initialCount, initialLiked, compact = false, onUnlike }: { postId: string; initialCount: number; initialLiked: boolean; compact?: boolean; onUnlike?: () => void }) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, startTransition] = useTransition();

  function toggle() {
    if (pending) return;
    const previousLiked = liked;
    const previousCount = count;
    setLiked(!previousLiked);
    setCount(Math.max(0, previousCount + (previousLiked ? -1 : 1)));
    startTransition(async () => {
      try {
        const result = await togglePostLike(postId);
        setLiked(result.liked);
        setCount(result.count);
        if (!result.liked) onUnlike?.();
      } catch {
        setLiked(previousLiked);
        setCount(previousCount);
      }
    });
  }

  return <button type="button" className={`${styles.button} ${compact ? styles.compact : ""} ${liked ? styles.liked : ""}`} onClick={toggle} disabled={pending} aria-pressed={liked} aria-label={liked ? `เลิกถูกใจ จำนวน ${count} ไลก์` : `ถูกใจ จำนวน ${count} ไลก์`}>
    <svg className={styles.heart} viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg>
    <span>{compact ? count : `${count} ถูกใจ`}</span>
  </button>;
}
