import Link from "next/link";
import { Icon } from "@/src/components/icon";

export type ProfileShort = { id: string; url: string; altText: string; post: { body: string } };
export function ShortsGrid({ handle, shorts }: { handle: string; shorts: ProfileShort[] }) {
  if (!shorts.length) return <div className="profileEmpty"><span><Icon name="play"/></span><h2>ยังไม่มี Shorts</h2><p>วิดีโอสั้นของผู้ใช้จะแสดงที่นี่</p></div>;
  return <div className="shortsGrid">{shorts.map((short, index) => <Link href={`/shorts/${short.id}?from=${encodeURIComponent(`/u/${handle}?tab=shorts`)}`} className="shortsTile" key={short.id} aria-label={`เปิด Shorts ${index + 1}: ${short.altText || short.post.body || "วิดีโอสั้น"}`}><video src={short.url} muted playsInline preload="metadata"/><span className="shortsPlay"><Icon name="play"/></span><span className="shortsTileCaption">{short.altText || short.post.body || "วิดีโอสั้น"}</span></Link>)}</div>;
}
