import Link from "next/link";
import { db } from "@/src/lib/db";
import styles from "./shorts.module.css";
import { Icon } from "@/src/components/icon";
import { requireUser } from "@/src/lib/auth";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";
export const dynamic = "force-dynamic";
type ShortVideo = { id: string; url: string; altText: string; post: { body: string; author: { email: string; profile: { name: string } | null } } };
export default async function Shorts() {
  const user = await requireUser();
  const unread = await db.notification.count({ where: { recipientId: user.id, readAt: null } });
  let videos: ShortVideo[] = [];
  let databaseOffline = false;
  try {
    videos = await db.mediaAsset.findMany({ where: { kind: "video", status: "ready" }, orderBy: { id: "desc" }, take: 12, include: { post: { include: { author: { include: { profile: true } } } } } });
  } catch { databaseOffline = true; }
  return <AppNavigation active="shorts" user={user} unread={unread}><main className={`${styles.page} shortsPage`}><PageHeader title="Shorts" meta={`${videos.length} วิดีโอ`}/>{databaseOffline && <p className={styles.offline}>ยังเชื่อมต่อฐานข้อมูลไม่ได้ · ตรวจสอบ PostgreSQL แล้วลองรีสตาร์ตเซิร์ฟเวอร์</p>}{videos.length ? <div className={styles.list}>{videos.map(item => <section className={styles.videoCard} key={item.id}><video src={item.url} controls playsInline preload="metadata" aria-label={item.altText || "วิดีโอสั้น"}/><div className={styles.caption}><b>{item.post.author.profile?.name ?? item.post.author.email}</b><p>{item.altText || item.post.body || "วิดีโอสั้น"}</p><small>คำบรรยาย / เนื้อหาโดยผู้สร้าง</small></div></section>)}</div> : !databaseOffline && <section className={styles.empty}><div><Icon name="play"/></div><h2>Shorts กำลังรอวิดีโอแรก</h2><p>ยังไม่มีวิดีโอพร้อมเล่น เพิ่มวิดีโอผ่านระบบประมวลผลสื่อเมื่อเปิดใช้งานแล้ว</p><Link href="/">กลับไปที่ฟีดหลัก <Icon name="arrow"/></Link></section>}</main></AppNavigation>;
}
