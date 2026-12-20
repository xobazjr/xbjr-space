"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
type Person = { id: string; handle: string; name: string; avatarUrl: string | null };
export function ConnectionCounts({ userId, followers, following }: { userId: string; followers: number; following: number }) {
  const [open, setOpen] = useState<"followers" | "following" | null>(null), [people, setPeople] = useState<Person[]>([]), [loading, setLoading] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; if (!element) return; if (open && !element.open) element.showModal(); if (!open && element.open) element.close(); }, [open]);
  useEffect(() => { if (!open) return; const controller = new AbortController(); setLoading(true); fetch(`/api/users/${userId}/connections?type=${open}`, { signal: controller.signal }).then(response => response.json()).then(result => setPeople(result.people as Person[])).catch(() => {}).finally(() => setLoading(false)); return () => controller.abort(); }, [userId, open]);
  return <><div className="connectionCounts"><button onClick={() => setOpen("followers")}><b>{followers}</b> Followers</button><button onClick={() => setOpen("following")}><b>{following}</b> Following</button></div><dialog ref={dialog} className="connectionsDialog" onClose={() => setOpen(null)} onClick={event => { if (event.target === dialog.current) setOpen(null); }}><header><h2>{open === "followers" ? "Followers" : "Following"}</h2><button onClick={() => setOpen(null)} aria-label="ปิด">×</button></header>{loading ? <p className="socialLoading">กำลังโหลด…</p> : people.length ? <div className="connectionList">{people.map(person => <Link href={`/u/${person.handle}`} key={person.id} onClick={() => setOpen(null)}>{person.avatarUrl ? <img src={person.avatarUrl} alt=""/> : <span>{person.name.slice(0,1).toUpperCase()}</span>}<div><b>{person.name}</b><small>@{person.handle}</small></div></Link>)}</div> : <div className="socialEmpty">ยังไม่มีบัญชีในรายการนี้</div>}</dialog></>;
}
