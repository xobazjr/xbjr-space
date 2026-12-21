"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/src/components/icon";
import type { FriendTagOption } from "@/src/server/services/post-tags";
import styles from "./friend-tag-picker.module.css";

export function FriendTagPicker({ friends, inline = false, initialSelected = [], scrollable = false }: { friends: FriendTagOption[]; inline?: boolean; initialSelected?: string[]; scrollable?: boolean }) {
  const [selected, setSelected] = useState<string[]>(() => [...new Set(initialSelected)].slice(0, 20));
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>();
  const summaryRef = useRef<HTMLElement>(null);
  const visibleFriends = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return friends.filter(friend => `${friend.name} ${friend.handle}`.toLocaleLowerCase().includes(term));
  }, [friends, query]);

  function toggleFriend(id: string) {
    setSelected(current => current.includes(id) ? current.filter(value => value !== id) : current.length < 20 ? [...current, id] : current);
  }

  useEffect(() => {
    if (!open || !scrollable) { setPanelStyle(undefined); return; }
    function positionPanel() {
      const summary = summaryRef.current;
      if (!summary || !window.matchMedia("(max-width: 680px)").matches) { setPanelStyle(undefined); return; }
      const rect = summary.getBoundingClientRect();
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
      const panelWidth = Math.min(310, viewportWidth - 24);
      const left = Math.min(Math.max(12, rect.left), viewportWidth - panelWidth - 12);
      const roomBelow = viewportHeight - rect.bottom - 96;
      if (roomBelow >= 180) {
        setPanelStyle({ position: "fixed", top: rect.bottom + 7, left, width: panelWidth, maxHeight: roomBelow });
      } else {
        const maxHeight = Math.max(140, Math.min(420, rect.top - 24));
        setPanelStyle({ position: "fixed", top: Math.max(12, rect.top - maxHeight - 7), left, width: panelWidth, maxHeight });
      }
    }
    positionPanel();
    window.addEventListener("resize", positionPanel);
    window.addEventListener("scroll", positionPanel, true);
    window.visualViewport?.addEventListener("resize", positionPanel);
    return () => {
      window.removeEventListener("resize", positionPanel);
      window.removeEventListener("scroll", positionPanel, true);
      window.visualViewport?.removeEventListener("resize", positionPanel);
    };
  }, [open, scrollable]);

  return <details className={`${styles.picker} ${inline ? styles.inline : ""} ${scrollable ? styles.scrollable : ""}`} onToggle={event => setOpen(event.currentTarget.open)} onReset={() => { setSelected([]); setQuery(""); }}>
    <summary ref={summaryRef}><Icon name="users"/> แท็กเพื่อน{selected.length > 0 && <span>{selected.length}</span>}</summary>
    <div className={styles.panel} style={scrollable ? panelStyle : undefined} suppressHydrationWarning>
      <label className={styles.search}>ค้นหาเพื่อน<input value={query} onChange={event => setQuery(event.currentTarget.value)} placeholder="ชื่อหรือ @ชื่อผู้ใช้"/></label>
      {friends.length ? <fieldset className={styles.list}>
        <legend className={styles.srOnly}>เลือกเพื่อนที่ต้องการแท็ก</legend>
        {visibleFriends.length ? visibleFriends.map(friend => <label className={styles.friend} key={friend.id}>
          <input type="checkbox" name="taggedUserIds" value={friend.id} checked={selected.includes(friend.id)} disabled={!selected.includes(friend.id) && selected.length >= 20} onChange={() => toggleFriend(friend.id)}/>
          {friend.avatarUrl ? <img src={friend.avatarUrl} alt=""/> : <span className={styles.avatar}>{friend.name.slice(0, 1).toUpperCase()}</span>}
          <span className={styles.identity}><b>{friend.name}</b><small>@{friend.handle}</small></span>
        </label>) : <p className={styles.empty}>ไม่พบเพื่อนที่ค้นหา</p>}
      </fieldset> : <p className={styles.empty}>ยังไม่มีเพื่อนให้แท็ก · เพิ่มเพื่อนก่อนแล้วกลับมาแท็กได้</p>}
      <p className={styles.hint}>แท็กได้ไม่เกิน 20 คน · เพื่อนที่ถูกแท็กจะได้รับการแจ้งเตือน</p>
    </div>
  </details>;
}
