import Link from "next/link";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { respondFriendRequest } from "@/src/features/social/actions";
import { MarkNotificationsReadOnOpen } from "@/src/features/social/mark-notifications-read-on-open";
import { RelationshipActions } from "@/src/features/social/relationship-actions";
import { Icon } from "@/src/components/icon";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";

export const dynamic = "force-dynamic";
export default async function NotificationsPage() {
  const user = await requireUser();
  const [notifications, unread] = await Promise.all([
    db.notification.findMany({ where: { recipientId: user.id, type: { not: "MESSAGE" } }, take: 80, orderBy: { createdAt: "desc" }, include: { actor: { include: { profile: true } }, friendRequest: { select: { status: true, receiverId: true } }, post: { select: { id: true, media: { select: { id: true, kind: true }, take: 1 } } }, message: { select: { conversationId: true } } } }),
    db.notification.count({ where: { recipientId: user.id, readAt: null, type: { not: "MESSAGE" } } }),
  ]);
  const follows = await db.follow.findMany({ where: { followerId: user.id, followingId: { in: notifications.map(item => item.actorId) } }, select: { followingId: true } });
  const followingIds = new Set(follows.map(edge => edge.followingId));
  return <AppNavigation active="notifications" user={user} unread={unread}><MarkNotificationsReadOnOpen/><main className="socialPage"><PageHeader title="Notifications" meta={`${unread} ยังไม่อ่าน`}/><p className="pageIntro">กิจกรรมใหม่จากผู้คนใน XBJR</p>{notifications.length ? <div className="notificationList">{notifications.map(notification => {
    const actorName = notification.actor.profile?.name ?? notification.actor.email;
    const handle = notification.actor.profile?.handle ?? "member";
    const video = notification.post?.media.find(media => media.kind === "video");
    const postTarget = video ? `/shorts/${video.id}` : notification.postId ? `/posts/${notification.postId}` : null;
    const messageTarget = notification.message ? `/messages?conversation=${notification.message.conversationId}` : null;
    const activity = notification.type === "MESSAGE" ? "ส่งข้อความถึงคุณ" : notification.type === "FOLLOW" ? "เริ่มติดตามคุณ" : notification.type === "FRIEND_REQUEST" ? "ส่งคำขอเป็นเพื่อน" : notification.type === "FRIEND_ACCEPTED" ? "ตอบรับคำขอเป็นเพื่อนของคุณ" : notification.type === "POST_TAG" ? "แท็กคุณในโพสต์" : video ? "ถูกใจวิดีโอของคุณ" : "ถูกใจโพสต์ของคุณ";
    return <article key={notification.id} className={`notificationRow ${notification.readAt ? "" : "unread"}`}><Link href={`/u/${handle}`} className="notificationAvatar">{notification.actor.profile?.avatarUrl ? <img src={notification.actor.profile.avatarUrl} alt=""/> : actorName.slice(0,1).toUpperCase()}</Link><div className="notificationCopy"><p><Link href={`/u/${handle}`}>{actorName}</Link> {activity}</p>{(notification.type === "POST_TAG" || notification.type === "POST_LIKE") && postTarget && <Link className="notificationPostLink" href={postTarget}>ดูโพสต์</Link>}{messageTarget && <Link className="notificationPostLink" href={messageTarget}>เปิดแชท</Link>}<time>{timeAgo(notification.createdAt)}</time></div>{notification.type === "FOLLOW" ? <RelationshipActions targetUserId={notification.actorId} isFollowing={followingIds.has(notification.actorId)} followsYou={true}/> : notification.type === "FRIEND_REQUEST" && notification.friendRequestId && notification.friendRequest?.status === "PENDING" && notification.friendRequest.receiverId === user.id && <div className="friendResponse"><form action={respondFriendRequest}><input type="hidden" name="requestId" value={notification.friendRequestId}/><input type="hidden" name="decision" value="ACCEPTED"/><button className="socialActionPrimary">Accept</button></form><form action={respondFriendRequest}><input type="hidden" name="requestId" value={notification.friendRequestId}/><input type="hidden" name="decision" value="DECLINED"/><button className="socialActionSecondary">Decline</button></form></div>}</article>;
  })}</div> : <div className="socialEmpty"><Icon name="spark"/><h2>ยังไม่มีการแจ้งเตือน</h2><p>เมื่อมีคนติดตาม ส่งคำขอเป็นเพื่อน แท็ก ถูกใจโพสต์ หรือส่งข้อความ จะแสดงที่นี่</p></div>}<footer className="profileFooter"><Link href="/">XBJR Space</Link><span>Notifications · {notifications.length} รายการ</span></footer></main></AppNavigation>;
}
function timeAgo(date: Date) { const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000)); if (seconds < 60) return "เมื่อสักครู่"; if (seconds < 3600) return `${Math.floor(seconds / 60)} นาทีที่แล้ว`; if (seconds < 86400) return `${Math.floor(seconds / 3600)} ชั่วโมงที่แล้ว`; return new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(date); }
