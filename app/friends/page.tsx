import Link from "next/link";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { respondFriendRequest, removeFriend } from "@/src/features/social/actions";
import { Icon } from "@/src/components/icon";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";
export const dynamic = "force-dynamic";
export default async function FriendsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const [requests, friendships, unread] = await Promise.all([
    db.friendRequest.findMany({ where: { receiverId: user.id, status: "PENDING" }, orderBy: { createdAt: "desc" }, include: { sender: { include: { profile: true } } } }),
    db.friendship.findMany({ where: { OR: [{ userAId: user.id }, { userBId: user.id }] }, orderBy: { createdAt: "desc" }, include: { userA: { include: { profile: true } }, userB: { include: { profile: true } } } }),
    db.notification.count({ where: { recipientId: user.id, readAt: null, type: { not: "MESSAGE" } } }),
  ]);
  const tab = query.tab === "friends" ? "friends" : "requests";
  return <AppNavigation active="friends" user={user} unread={unread}><main className="socialPage"><PageHeader title="Friends" meta={`${requests.length} คำขอ · ${friendships.length} เพื่อน`}/><p className="pageIntro">คำขอเป็นเพื่อนแยกจากการติดตาม</p><nav className="socialTabs"><Link className={tab === "requests" ? "selected" : ""} href="/friends">คำขอ{requests.length > 0 && <span>{requests.length}</span>}</Link><Link className={tab === "friends" ? "selected" : ""} href="/friends?tab=friends">เพื่อนของฉัน <span>{friendships.length}</span></Link></nav>
    {tab === "requests" ? requests.length ? <div className="socialPeople">{requests.map(request => <Person key={request.id} userId={request.senderId} name={request.sender.profile?.name ?? request.sender.email} handle={request.sender.profile?.handle ?? "member"} avatar={request.sender.profile?.avatarUrl} detail="ส่งคำขอเป็นเพื่อน"><form action={respondFriendRequest}><input type="hidden" name="requestId" value={request.id}/><input type="hidden" name="decision" value="ACCEPTED"/><button className="socialActionPrimary">Accept</button></form><form action={respondFriendRequest}><input type="hidden" name="requestId" value={request.id}/><input type="hidden" name="decision" value="DECLINED"/><button className="socialActionSecondary">Decline</button></form></Person>)}</div> : <Empty icon={<Icon name="spark"/>} title="ไม่มีคำขอที่รอตอบ" detail="เมื่อมีคนส่งคำขอเป็นเพื่อน จะแสดงรายการที่นี่"/> : friendships.length ? <div className="socialPeople">{friendships.map(friendship => { const person = friendship.userAId === user.id ? friendship.userB : friendship.userA; return <Person key={friendship.id} userId={person.id} name={person.profile?.name ?? person.email} handle={person.profile?.handle ?? "member"} avatar={person.profile?.avatarUrl} detail="เพื่อนของคุณ"><form action={removeFriend}><input type="hidden" name="targetUserId" value={person.id}/><button className="socialActionSecondary">Unfriend</button></form></Person>; })}</div> : <Empty icon={<Icon name="spark"/>} title="ยังไม่มีเพื่อน" detail="ค้นหาบัญชีและส่งคำขอเป็นเพื่อนได้จากหน้าโปรไฟล์"/>}
    <footer className="profileFooter"><Link href="/">XBJR Space</Link><span>Friends · คำขอเป็นเพื่อน</span></footer></main></AppNavigation>;
}
function Person({ userId, name, handle, avatar, detail, children }: { userId: string; name: string; handle: string; avatar: string | null | undefined; detail: string; children: React.ReactNode }) { return <article className="socialPerson"><Link className="socialPersonIdentity" href={`/u/${handle}`}>{avatar ? <img src={avatar} alt={`รูปโปรไฟล์ ${name}`}/> : <span>{name.slice(0,1).toUpperCase()}</span>}<div><b>{name}</b><small>@{handle}</small><em>{detail}</em></div></Link><div className="socialPersonActions">{children}</div></article>; }
function Empty({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) { return <div className="socialEmpty">{icon}<h2>{title}</h2><p>{detail}</p></div>; }
