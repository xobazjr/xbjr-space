import Link from "next/link";
import { currentUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { signIn } from "@/src/features/social/actions";
import { PostCard, type PostForCard } from "@/src/features/social/post-card";
import { PostComposer } from "@/src/features/social/post-composer";
import { Icon } from "@/src/components/icon";
import { AppNavigation } from "@/src/components/app-navigation";
import styles from "./page.module.css";
import authStyles from "./auth.module.css";
import { getFriendTagOptions, type FriendTagOption } from "@/src/server/services/post-tags";

export const dynamic = "force-dynamic";
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string; auth?: string; placeData?: string }> }) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  if (!user) return <main className={authStyles.page}>
    <header className={authStyles.header}><Link href="/" className={authStyles.brand} aria-label="XBJR Space หน้าแรก">XBJR Space</Link></header>
    <section className={authStyles.canvas}>
      <div className={authStyles.walkers} aria-hidden="true"><img src="/auth-walkers.svg" alt=""/></div>
      <div className={authStyles.authWrap}>
        <h1 className={authStyles.title}>เข้าสู่ระบบ</h1>
        <div className={authStyles.card}>
          {query.auth && <div className={authStyles.notice} role="status">เข้าสู่ระบบก่อนเพื่อใช้งาน XBJR Space</div>}
          {query.error && <div className={authStyles.notice} role="alert">{query.error}</div>}
          <form action={signIn} className={authStyles.form}>
            <label>อีเมล<input type="email" name="email" placeholder="mail@example.com" required autoComplete="email"/></label>
            <label>รหัสผ่าน<input type="password" name="password" required autoComplete="current-password"/></label>
            <button className={authStyles.primaryButton}>เข้าสู่ระบบ</button>
          </form>
          <div className={authStyles.registerPrompt}><span>ยังไม่มีบัญชีใช่ไหม</span><Link href="/register">สมัครสมาชิก</Link></div>
        </div>
        <p className={authStyles.footerNote}>พื้นที่เรียบง่ายสำหรับเรื่องราวของคุณ</p>
      </div>
    </section>
  </main>;
  const unreadCount = user ? await db.notification.count({ where: { recipientId: user.id, readAt: null, type: { not: "MESSAGE" } } }) : 0;
  let posts: PostForCard[] = [];
  let tagFriends: FriendTagOption[] = [];
  let databaseOffline = false;
  try {
    const records = await db.post.findMany({ where: { media: { none: { kind: "video" } } }, take: 20, orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { author: { include: { profile: true } }, media: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, altText: true, kind: true } }, place: true, comments: { orderBy: { createdAt: "asc" }, include: { author: { include: { profile: true } } } }, notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } }, _count: { select: { likes: true } }, likes: { where: { userId: user.id }, select: { id: true } } } });
    posts = records.map(({ _count, likes, notifications, ...post }) => ({ ...post, taggedUsers: notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: _count.likes, likedByViewer: likes.length > 0 }));
    tagFriends = await getFriendTagOptions(user.id);
  } catch { databaseOffline = true; }
  return <AppNavigation active="home" user={user} unread={unreadCount}><main className={styles.shell}>
    <section className={styles.content}>
      {databaseOffline && <div className={styles.databaseNotice} role="alert"><b>ยังเชื่อมต่อฐานข้อมูลไม่ได้</b><span>ตรวจสอบว่า PostgreSQL ทำงานอยู่ แล้วรีสตาร์ตเซิร์ฟเวอร์ · ค่าเชื่อมต่อ: localhost:5433</span></div>}
      <PostComposer name={user.profile?.name ?? user.email} avatarUrl={user.profile?.avatarUrl} placeData={query.placeData} friends={tagFriends}/>
      <div className={styles.feedHead}><h2>ล่าสุด</h2><span>{posts.length} โพสต์</span></div>
      <div className={styles.feed}>{posts.map(post => <PostCard key={post.id} post={post} currentUserId={user?.id ?? null} />)}{posts.length === 0 && !databaseOffline && <div className={styles.empty}><div className={styles.emptyIcon}><Icon name="spark"/></div><h2>เริ่มต้นบทสนทนา</h2><p>โพสต์แรกของคุณจะเป็นจุดเริ่มต้นของชุมชนนี้</p></div>}</div>
    </section>
  </main></AppNavigation>;
}
