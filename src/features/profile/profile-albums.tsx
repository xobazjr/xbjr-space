import { Icon } from "@/src/components/icon";
import Link from "next/link";
import { addPostsToAlbum, createAlbum, removePostFromAlbum } from "./album-actions";
import styles from "./profile-albums.module.css";

type AlbumMedia = { id: string; kind: string; url: string; altText: string };
export type AlbumContent = { id: string; body: string; media: AlbumMedia[] };
export type ProfileAlbum = { id: string; name: string; items: Array<{ id: string; postId: string; post: AlbumContent }> };

export function ProfileAlbums({ handle, albums, content, isOwner, saved }: { handle: string; albums: ProfileAlbum[]; content: AlbumContent[]; isOwner: boolean; saved?: string }) {
  const notice = saved === "created" ? "สร้างอัลบั้มแล้ว" : saved === "added" ? "เพิ่มเนื้อหาในอัลบั้มแล้ว" : saved === "removed" ? "นำเนื้อหาออกจากอัลบั้มแล้ว" : "";
  return <section className={styles.albumsPage} aria-label="Albums">
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {isOwner && <form action={createAlbum} className={styles.createForm}><label>สร้างอัลบั้มใหม่<input name="name" required minLength={1} maxLength={60} placeholder="ตั้งชื่ออัลบั้ม"/></label><button type="submit"><Icon name="plus"/> สร้างอัลบั้ม</button></form>}
    {albums.length === 0 ? <div className={styles.empty}><span><Icon name="grid"/></span><h2>{isOwner ? "สร้างอัลบั้มแรกของคุณ" : "ยังไม่มีอัลบั้ม"}</h2><p>{isOwner ? "ตั้งชื่ออัลบั้ม แล้วเลือกเพิ่มโพสต์หรือ Shorts ของคุณได้" : "อัลบั้มที่แชร์บนโปรไฟล์จะแสดงที่นี่"}</p></div> : <div className={styles.albumList}>{albums.map(album => {
      const existingPostIds = new Set(album.items.map(item => item.postId));
      const available = content.filter(post => !existingPostIds.has(post.id));
      return <article className={styles.album} key={album.id}>
        <header className={styles.albumHead}><div><span>ALBUM</span><h2>{album.name}</h2><small>{album.items.length} รายการ</small></div></header>
        {album.items.length ? <div className={styles.itemGrid}>{album.items.map(item => <AlbumTile key={item.id} item={item} handle={handle} isOwner={isOwner}/>)}</div> : <p className={styles.albumEmpty}>อัลบั้มนี้ยังไม่มีเนื้อหา</p>}
        {isOwner && <details className={styles.addPanel}><summary><Icon name="plus"/> เพิ่มโพสต์หรือวิดีโอ</summary><form action={addPostsToAlbum}><input type="hidden" name="albumId" value={album.id}/>{available.length ? <><div className={styles.choices}>{available.map(post => <label className={styles.choice} key={post.id}><input type="checkbox" name="postId" value={post.id}/><span>{post.media.some(media => media.kind === "video") ? "SHORTS" : "POST"}</span><b>{contentLabel(post)}</b></label>)}</div><button className={styles.addButton} type="submit">เพิ่มรายการที่เลือก</button></> : <p className={styles.albumEmpty}>{content.length ? "เพิ่มเนื้อหาทั้งหมดในอัลบั้มนี้แล้ว" : "ยังไม่มีโพสต์หรือ Shorts ให้เพิ่ม"}</p>}</form></details>}
      </article>;
    })}</div>}
  </section>;
}

function AlbumTile({ item, handle, isOwner }: { item: ProfileAlbum["items"][number]; handle: string; isOwner: boolean }) {
  const video = item.post.media.find(media => media.kind === "video");
  const image = item.post.media.find(media => media.kind === "image");
  const returnTo = `/u/${handle}?tab=albums`;
  const href = video ? `/shorts/${video.id}?from=${encodeURIComponent(returnTo)}` : `/posts/${item.post.id}?from=${encodeURIComponent(returnTo)}`;
  return <article className={styles.item}>
    <Link className={styles.itemOpen} href={href} aria-label={`เปิด${video ? "Shorts" : "โพสต์"}: ${contentLabel(item.post)}`}><div className={styles.itemMedia}>{video ? <video src={video.url} muted playsInline preload="metadata" aria-label={video.altText || "วิดีโอในอัลบั้ม"}/> : image ? <img src={image.url} alt={image.altText || "รูปในอัลบั้ม"}/> : <span><Icon name="comment"/></span>}{video && <b>SHORTS</b>}</div><p>{contentLabel(item.post)}</p></Link>
    {isOwner && <form action={removePostFromAlbum}><input type="hidden" name="albumItemId" value={item.id}/><button type="submit" aria-label="นำออกจากอัลบั้ม">นำออก</button></form>}
  </article>;
}

function contentLabel(post: AlbumContent) {
  const text = post.body.trim();
  if (text) return text;
  const media = post.media.find(item => item.kind === "video") ?? post.media.find(item => item.kind === "image");
  return media?.altText || (media?.kind === "video" ? "วิดีโอ Shorts" : media ? "โพสต์รูปภาพ" : "โพสต์ข้อความ");
}
