"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/src/components/icon";
import { RelationshipActions } from "./relationship-actions";

type Account = { id: string; handle: string; name: string; bio: string; avatarUrl: string | null; isFollowing: boolean; followsYou: boolean };
export function SearchAccounts() {
  const [query, setQuery] = useState(""), [accounts, setAccounts] = useState<Account[]>([]), [cursor, setCursor] = useState<string | null>(null), [loading, setLoading] = useState(false), [signedIn, setSignedIn] = useState(false), [finished, setFinished] = useState(false), [error, setError] = useState("");
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true); setError("");
      fetch(`/api/search/accounts?q=${encodeURIComponent(query)}`, { signal: controller.signal }).then(async response => { if (!response.ok) throw new Error("ค้นหาบัญชีไม่สำเร็จ"); return response.json() as Promise<{ accounts: Account[]; nextCursor: string | null; signedIn: boolean }>; }).then(result => { setAccounts(result.accounts); setCursor(result.nextCursor); setFinished(!result.nextCursor); setSignedIn(result.signedIn); }).catch(cause => { if (cause instanceof Error && cause.name !== "AbortError") setError("โหลดผลการค้นหาไม่ได้ กรุณาลองใหม่"); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);
  async function loadMore() {
    if (!cursor || loading || finished) return;
    setLoading(true);
    try { const response = await fetch(`/api/search/accounts?q=${encodeURIComponent(query)}&cursor=${encodeURIComponent(cursor)}`); if (!response.ok) throw new Error(); const result = await response.json() as { accounts: Account[]; nextCursor: string | null }; setAccounts(current => [...current, ...result.accounts]); setCursor(result.nextCursor); setFinished(!result.nextCursor); }
    catch { setError("โหลดบัญชีเพิ่มเติมไม่ได้ ลองพิมพ์คำค้นหาใหม่"); setFinished(true); }
    finally { setLoading(false); }
  }
  useEffect(() => { const node = sentinel.current; if (!node || finished || !cursor) return; const observer = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting) void loadMore(); }, { rootMargin: "250px" }); observer.observe(node); return () => observer.disconnect(); }, [cursor, finished, loading]);
  return <><label className="discoverSearch"><Icon name="search"/><input value={query} onChange={event => setQuery(event.currentTarget.value)} placeholder="ค้นหาชื่อหรือ @username" aria-label="ค้นหาบัญชี"/><kbd>/</kbd></label><h2 className="discoverSectionTitle">บัญชี{query && <span>ผลการค้นหา “{query}”</span>}</h2><div className="accountList">{accounts.map(account => <article className="accountRow" key={account.id}><Link className="accountIdentity" href={`/u/${account.handle}`}>{account.avatarUrl ? <img src={account.avatarUrl} alt={`รูปโปรไฟล์ ${account.name}`}/> : <span className="accountAvatar">{account.name.slice(0,1).toUpperCase()}</span>}<span><b>{account.name}</b><small>@{account.handle}</small>{account.bio && <em>{account.bio}</em>}</span></Link><RelationshipActions targetUserId={account.id} isFollowing={account.isFollowing} followsYou={account.followsYou} signedIn={signedIn}/></article>)}</div>{loading && <p className="socialLoading">กำลังค้นหา…</p>}{error && <p className="socialError" role="alert">{error}</p>}{!loading && accounts.length === 0 && !error && <div className="socialEmpty"><Icon name="search"/><h2>{query ? "ไม่พบบัญชี" : "ยังไม่มีบัญชีอื่น"}</h2><p>{query ? "ลองค้นหาด้วยชื่อหรือ username อื่น" : "บัญชีที่ค้นพบจะแสดงที่นี่"}</p></div>}<div ref={sentinel}/></>;
}
