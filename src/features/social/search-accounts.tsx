"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/src/components/icon";
import { RelationshipActions } from "./relationship-actions";
import { PostCard, type PostForCard } from "./post-card";
import type { CommentRecord } from "./comments-thread";
import styles from "./search-results.module.css";

type Account = { id: string; handle: string; name: string; bio: string; avatarUrl: string | null; isFollowing: boolean; followsYou: boolean };
type SearchShort = { id: string; postId: string; url: string; altText: string; body: string; author: string; avatarUrl: string | null; place: { provider: string; providerPlaceId: string; name: string; latitude: number; longitude: number } | null; taggedUsers: Array<{ id: string; name: string; handle: string }>; likeCount: number; likedByViewer: boolean };
type ApiPost = Omit<PostForCard, "createdAt" | "updatedAt" | "comments"> & {
  createdAt: string;
  updatedAt: string;
  comments: Array<Omit<CommentRecord, "createdAt"> & { createdAt: string }>;
};
type SearchResponse = { viewerId: string; accounts: Account[]; posts: ApiPost[]; shorts: SearchShort[]; nextCursor: string | null };

export function SearchAccounts() {
  const [query, setQuery] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [posts, setPosts] = useState<PostForCard[]>([]);
  const [shorts, setShorts] = useState<SearchShort[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewerId, setViewerId] = useState("");
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState("");
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true); setError(""); setAccounts([]); setPosts([]); setShorts([]); setCursor(null); setFinished(false);
      fetch(`/api/search/accounts?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(async response => { if (!response.ok) throw new Error(); return response.json() as Promise<SearchResponse>; })
        .then(result => {
          setAccounts(result.accounts);
          setPosts(result.posts.map(post => ({ ...post, createdAt: new Date(post.createdAt), updatedAt: new Date(post.updatedAt), comments: post.comments.map(comment => ({ ...comment, createdAt: new Date(comment.createdAt) })) })));
          setShorts(result.shorts); setCursor(result.nextCursor); setFinished(!result.nextCursor); setViewerId(result.viewerId);
        })
        .catch(cause => { if (cause instanceof Error && cause.name !== "AbortError") setError("โหลดผลการค้นหาไม่ได้ กรุณาลองใหม่"); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  async function loadMore() {
    if (!cursor || loading || finished) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/search/accounts?q=${encodeURIComponent(query)}&cursor=${encodeURIComponent(cursor)}`);
      if (!response.ok) throw new Error();
      const result = await response.json() as SearchResponse;
      setAccounts(current => [...current, ...result.accounts]); setCursor(result.nextCursor); setFinished(!result.nextCursor);
    } catch { setError("โหลดบัญชีเพิ่มเติมไม่ได้ ลองพิมพ์คำค้นหาใหม่"); setFinished(true); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    const node = sentinel.current;
    if (!node || finished || !cursor) return;
    const observer = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting) void loadMore(); }, { rootMargin: "250px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [cursor, finished, loading]);

  const returnTo = `/search?q=${encodeURIComponent(query)}`;
  return <>
    <label className="discoverSearch"><Icon name="search"/><input value={query} onChange={event => setQuery(event.currentTarget.value)} placeholder="ค้นหาชื่อ ผู้ใช้ โพสต์ หรือ Shorts" aria-label="ค้นหาผู้ใช้และเนื้อหา"/><kbd>/</kbd></label>
    <section className={styles.section}>
      <header className="discoverSectionTitle"><h2>บัญชี</h2>{query && <span>ผลการค้นหา “{query}”</span>}</header>
      {accounts.length ? <div className="accountList">{accounts.map(account => <article className="accountRow" key={account.id}><Link className="accountIdentity" href={`/u/${account.handle}`}>{account.avatarUrl ? <img src={account.avatarUrl} alt={`รูปโปรไฟล์ ${account.name}`}/> : <span className="accountAvatar">{account.name.slice(0,1).toUpperCase()}</span>}<span><b>{account.name}</b><small>@{account.handle}</small>{account.bio && <em>{account.bio}</em>}</span></Link><RelationshipActions targetUserId={account.id} isFollowing={account.isFollowing} followsYou={account.followsYou}/></article>)}</div> : query && !loading && !error ? <p className={styles.noResults}>ไม่พบบัญชีที่ตรงกัน</p> : null}
    </section>
    {query && <section className={styles.section}>
      <header className="discoverSectionTitle"><h2>โพสต์</h2><span>{posts.length ? `${posts.length} รายการ` : ""}</span></header>
      {posts.length ? <div className={styles.postResults}>{posts.map(post => <div className={styles.postResult} key={post.id}><PostCard post={post} currentUserId={viewerId}/><Link className={styles.openPost} href={`/posts/${post.id}?from=${encodeURIComponent(returnTo)}`}>ดูโพสต์เต็ม <Icon name="arrow"/></Link></div>)}</div> : !loading && !error ? <p className={styles.noResults}>ไม่พบโพสต์ที่ตรงกัน</p> : null}
    </section>}
    {query && <section className={styles.section}>
      <header className="discoverSectionTitle"><h2>Shorts</h2><span>{shorts.length ? `${shorts.length} รายการ` : ""}</span></header>
      {shorts.length ? <div className={styles.shortsResults}>{shorts.map(short => <div className={styles.shortWrap} key={short.id}><Link href={`/shorts/${short.id}?from=${encodeURIComponent(returnTo)}`} className={styles.shortResult} aria-label={`เปิด Shorts: ${short.altText || short.body || short.author}`}><video src={short.url} muted playsInline preload="metadata"/><span className={styles.shortPlay}><Icon name="play"/></span><span className={styles.shortCaption}><span style={{ display: "flex", alignItems: "center", gap: 6 }}>{short.avatarUrl && <img src={short.avatarUrl} alt="" style={{ width: 22, height: 22, borderRadius: "50%", objectFit: "cover" }}/>}<b>{short.author}</b></span><small>{short.altText || short.body || "วิดีโอ Shorts"}</small>{short.place && <small>⌖ {short.place.name}</small>}</span></Link>{!!short.taggedUsers.length && <div className={styles.shortTags}><span>แท็ก</span>{short.taggedUsers.map(person => <Link key={person.id} href={`/u/${encodeURIComponent(person.handle)}`}>@{person.handle}</Link>)}</div>}</div>)}</div> : !loading && !error ? <p className={styles.noResults}>ไม่พบ Shorts ที่ตรงกัน</p> : null}
    </section>}
    {loading && <p className="socialLoading">กำลังค้นหา…</p>}
    {error && <p className="socialError" role="alert">{error}</p>}
    {query && !loading && !error && accounts.length === 0 && posts.length === 0 && shorts.length === 0 && <div className="socialEmpty"><Icon name="search"/><h2>ไม่พบผลการค้นหา</h2><p>ลองใช้คำอื่นหรือค้นหาด้วยชื่อผู้ใช้</p></div>}
    <div ref={sentinel}/>
  </>;
}
