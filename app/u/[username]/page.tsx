import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { ProfileEditDialog } from "@/src/features/profile/profile-edit-dialog";
import { ProfilePosts } from "@/src/features/profile/profile-posts";
import { ShortsGrid } from "@/src/features/profile/shorts-grid";
import { Icon } from "@/src/components/icon";
import { type PostForCard } from "@/src/features/social/post-card";
import { RelationshipActions, type FriendState } from "@/src/features/social/relationship-actions";
import { ConnectionCounts } from "@/src/features/social/connection-counts";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";

export const dynamic = "force-dynamic";
export default async function UserProfile({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string; error?: string; saved?: string }> }) {
  const [{ username }, query, viewer] = await Promise.all([params, searchParams, requireUser()]);
  const unread = await db.notification.count({ where: { recipientId: viewer.id, readAt: null } });
  const profile = await db.profile.findUnique({ where: { handle: username.toLowerCase() }, include: { user: true } });
  if (!profile) notFound();
  const [postCount, shorts, initialPosts] = await Promise.all([
    db.post.count({ where: { authorId: profile.userId } }),
    db.mediaAsset.findMany({ where: { kind: "video", status: "ready", post: { authorId: profile.userId } }, orderBy: [{ post: { createdAt: "desc" } }, { sortOrder: "asc" }], take: 60, include: { post: { select: { body: true } } } }),
    db.post.findMany({ where: { authorId: profile.userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 10, include: { author: { include: { profile: true } }, media: { orderBy: { sortOrder: "asc" } }, place: true, comments: { orderBy: { createdAt: "asc" }, include: { author: { include: { profile: true } } } } } }),
  ]);
  const owner = viewer?.id === profile.userId;
  const [followerCount, followingCount, isFollowing, followsYou, friendship, sentRequest, receivedRequest] = await Promise.all([
    db.follow.count({ where: { followingId: profile.userId } }),
    db.follow.count({ where: { followerId: profile.userId } }),
    viewer && !owner ? db.follow.findUnique({ where: { followerId_followingId: { followerId: viewer.id, followingId: profile.userId } } }) : null,
    viewer && !owner ? db.follow.findUnique({ where: { followerId_followingId: { followerId: profile.userId, followingId: viewer.id } } }) : null,
    viewer && !owner ? db.friendship.findUnique({ where: { userAId_userBId: { userAId: viewer.id < profile.userId ? viewer.id : profile.userId, userBId: viewer.id < profile.userId ? profile.userId : viewer.id } } }) : null,
    viewer && !owner ? db.friendRequest.findFirst({ where: { senderId: viewer.id, receiverId: profile.userId, status: "PENDING" } }) : null,
    viewer && !owner ? db.friendRequest.findFirst({ where: { senderId: profile.userId, receiverId: viewer.id, status: "PENDING" } }) : null,
  ]);
  const friendState: FriendState = friendship ? "FRIENDS" : receivedRequest ? "RECEIVED" : sentRequest ? "SENT" : "NONE";
  const tab = query.tab === "shorts" ? "shorts" : "posts";
  const firstName = profile.name.trim().slice(0, 1).toUpperCase() || "X";
  return <AppNavigation active="profile" user={viewer} unread={unread}><main className="profilePage">
    <PageHeader title="Profile" meta={`@${profile.handle}`}/>
    <section className="profileHero"><div className="profileIdentityLarge">{profile.avatarUrl ? <img className="profileAvatarLarge" src={profile.avatarUrl} alt={`รูปโปรไฟล์ ${profile.name}`}/> : <span className="profileAvatarLarge profileAvatarFallback" aria-label={`รูปโปรไฟล์ ${profile.name}`}>{firstName}</span>}<div className="profileIdentityText"><h1>{profile.name}</h1><p>@{profile.handle}</p><p className="profileBio">{profile.bio || "ยินดีต้อนรับสู่โปรไฟล์ของฉัน"}</p></div></div>{owner ? <ProfileEditDialog name={profile.name} handle={profile.handle} bio={profile.bio} avatarUrl={profile.avatarUrl}/> : <RelationshipActions targetUserId={profile.userId} isFollowing={Boolean(isFollowing)} followsYou={Boolean(followsYou)} friendState={friendState} requestId={receivedRequest?.id ?? sentRequest?.id ?? null} signedIn={Boolean(viewer)}/>}<div className="profileStats"><span><b>{postCount}</b> โพสต์</span><span><b>{shorts.length}</b> Shorts</span><ConnectionCounts userId={profile.userId} followers={followerCount} following={followingCount}/></div></section>
    {query.saved && <p className="profileSaved" role="status">บันทึกโปรไฟล์แล้ว</p>}{query.error && <p className="profileFormError" role="alert">{query.error}</p>}
    <nav className="profileTabs" aria-label="เนื้อหาโปรไฟล์"><Link className={tab === "posts" ? "selected" : ""} href={`/u/${profile.handle}`}>Posts</Link><Link className={tab === "shorts" ? "selected" : ""} href={`/u/${profile.handle}?tab=shorts`}>Shorts</Link></nav>
    {tab === "posts" ? <ProfilePosts handle={profile.handle} initial={initialPosts as PostForCard[]} viewerId={viewer?.id ?? null}/> : <ShortsGrid handle={profile.handle} shorts={shorts}/>}
    <footer className="profileFooter"><Link href="/">XBJR Space</Link><span>โปรไฟล์สาธารณะ · {profile.handle}</span></footer>
  </main></AppNavigation>;
}
