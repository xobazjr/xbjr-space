import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { ProfileEditDialog } from "@/src/features/profile/profile-edit-dialog";
import { ProfilePosts } from "@/src/features/profile/profile-posts";
import { ShortsGrid } from "@/src/features/profile/shorts-grid";
import { ProfileLikes } from "@/src/features/profile/profile-likes";
import { ProfileAlbums } from "@/src/features/profile/profile-albums";
import { Icon } from "@/src/components/icon";
import { type PostForCard } from "@/src/features/social/post-card";
import { RelationshipActions, type FriendState } from "@/src/features/social/relationship-actions";
import { ConnectionCounts } from "@/src/features/social/connection-counts";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";
import { signOut } from "@/src/features/social/actions";

export const dynamic = "force-dynamic";
export default async function UserProfile({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string; error?: string; saved?: string }> }) {
  const [{ username }, query, viewer] = await Promise.all([params, searchParams, requireUser()]);
  const unread = await db.notification.count({ where: { recipientId: viewer.id, readAt: null, type: { not: "MESSAGE" } } });
  const profile = await db.profile.findUnique({ where: { handle: username.toLowerCase() }, include: { user: true } });
  if (!profile) notFound();
  const tab = query.tab === "shorts" ? "shorts" : query.tab === "likes" ? "likes" : query.tab === "albums" ? "albums" : "posts";
  const owner = viewer?.id === profile.userId;
  const [postCount, shorts, shortsCount, initialPostRecords, initialLikeRecords] = await Promise.all([
    db.post.count({ where: { authorId: profile.userId, media: { none: { kind: "video" } } } }),
    db.mediaAsset.findMany({ where: { kind: "video", status: "ready", post: { authorId: profile.userId } }, orderBy: [{ post: { createdAt: "desc" } }, { sortOrder: "asc" }], take: 60, select: { id: true, url: true, altText: true, post: { select: { body: true } } } }),
    db.mediaAsset.count({ where: { kind: "video", status: "ready", post: { authorId: profile.userId } } }),
    db.post.findMany({ where: { authorId: profile.userId, media: { none: { kind: "video" } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 10, include: { author: { include: { profile: true } }, media: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, altText: true, kind: true } }, place: true, comments: { orderBy: { createdAt: "asc" }, include: { author: { include: { profile: true } } } }, notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } }, _count: { select: { likes: true } }, likes: { where: { userId: viewer.id }, select: { id: true } } } }),
    tab === "likes" ? db.postLike.findMany({
      where: { userId: profile.userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 10,
      include: { post: { include: {
        author: { include: { profile: true } },
        media: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, altText: true, kind: true } },
        place: true,
        comments: { orderBy: { createdAt: "asc" }, include: { author: { include: { profile: true } } } },
        notifications: { where: { type: "POST_TAG" }, select: { recipient: { select: { id: true, profile: { select: { name: true, handle: true } } } } } },
        _count: { select: { likes: true } },
        likes: { where: { userId: viewer.id }, select: { id: true } },
      } } },
    }) : Promise.resolve([]),
  ]);
  const initialPosts = initialPostRecords.map(({ _count, likes, notifications, ...post }) => ({ ...post, taggedUsers: notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: _count.likes, likedByViewer: likes.length > 0 }));
  const initialLikes = initialLikeRecords.map(({ id, post }) => ({ cursor: id, post: { ...post, taggedUsers: post.notifications.flatMap(({ recipient }) => recipient.profile ? [{ id: recipient.id, ...recipient.profile }] : []), likeCount: post._count.likes, likedByViewer: post.likes.length > 0 } }));
  const albumRecords = tab === "albums"
    ? await db.album.findMany({
        where: { ownerId: profile.userId },
        orderBy: { createdAt: "desc" },
        include: {
          items: {
            orderBy: [{ sortOrder: "asc" }, { addedAt: "asc" }],
            include: {
              post: {
                select: {
                  id: true,
                  body: true,
                  media: { orderBy: { sortOrder: "asc" }, select: { id: true, kind: true, url: true, altText: true } },
                },
              },
            },
          },
        },
      })
    : [];
  const albumContentRecords = owner && tab === "albums" ? await db.post.findMany({ where: { authorId: profile.userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true, body: true, media: { orderBy: { sortOrder: "asc" }, select: { id: true, kind: true, url: true, altText: true } } } }) : [];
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
  const firstName = profile.name.trim().slice(0, 1).toUpperCase() || "X";
  return <AppNavigation active="profile" user={viewer} unread={unread}><main className="profilePage">
    <PageHeader title="Profile" actions={<><span className="standardPageHeaderMeta">@{profile.handle}</span><details className="profileMobileMore"><summary aria-label="เมนูเพิ่มเติม" title="เมนูเพิ่มเติม"><Icon name="menu"/></summary><div className="profileMobilePopover"><Link href="/search"><Icon name="grid"/> สำรวจบัญชี</Link><Link href="/places"><Icon name="map"/> สถานที่ใกล้คุณ</Link><Link href="/friends"><Icon name="users"/> Friends</Link><form action={signOut}><button><Icon name="back"/> ออกจากระบบ</button></form></div></details></>}/>
    <section className="profileHero"><div className="profileCover" role="img" aria-label={`หน้าปกโปรไฟล์ ${profile.name}`} style={profile.coverUrl ? { backgroundImage: `url("${profile.coverUrl}")` } : undefined}>{owner && !profile.coverUrl && <span>เพิ่มหน้าปกในเมนูแก้ไขโปรไฟล์</span>}</div><div className="profileIdentityLarge">{profile.avatarUrl ? <img className="profileAvatarLarge" src={profile.avatarUrl} alt={`รูปโปรไฟล์ ${profile.name}`}/> : <span className="profileAvatarLarge profileAvatarFallback" aria-label={`รูปโปรไฟล์ ${profile.name}`}>{firstName}</span>}<div className="profileIdentityText"><h1>{profile.name}</h1><p>@{profile.handle}</p><p className="profileBio">{profile.bio || "ยินดีต้อนรับสู่โปรไฟล์ของฉัน"}</p></div></div>{owner ? <ProfileEditDialog name={profile.name} handle={profile.handle} bio={profile.bio} avatarUrl={profile.avatarUrl} coverUrl={profile.coverUrl}/> : <><RelationshipActions targetUserId={profile.userId} isFollowing={Boolean(isFollowing)} followsYou={Boolean(followsYou)} friendState={friendState} requestId={receivedRequest?.id ?? sentRequest?.id ?? null} signedIn={Boolean(viewer)}/>{viewer && <Link className="profileMessageLink" href={`/messages?userId=${profile.userId}`}><Icon name="messages"/> ส่งข้อความ</Link>}</>}<div className="profileStats"><span><b>{postCount}</b> โพสต์</span><span><b>{shortsCount}</b> Shorts</span><ConnectionCounts userId={profile.userId} followers={followerCount} following={followingCount}/></div></section>
    {query.saved && <p className="profileSaved" role="status">บันทึกโปรไฟล์แล้ว</p>}{query.error && <p className="profileFormError" role="alert">{query.error}</p>}
    <nav className="profileTabs" aria-label="เนื้อหาโปรไฟล์"><Link className={tab === "posts" ? "selected" : ""} href={`/u/${profile.handle}`}>Posts</Link><Link className={tab === "shorts" ? "selected" : ""} href={`/u/${profile.handle}?tab=shorts`}>Shorts</Link><Link className={tab === "albums" ? "selected" : ""} href={`/u/${profile.handle}?tab=albums`}>Albums</Link><Link className={tab === "likes" ? "selected" : ""} href={`/u/${profile.handle}?tab=likes`}>Likes</Link></nav>
    {tab === "posts" ? <ProfilePosts handle={profile.handle} initial={initialPosts as PostForCard[]} viewerId={viewer.id}/> : tab === "shorts" ? <ShortsGrid handle={profile.handle} shorts={shorts}/> : tab === "albums" ? <ProfileAlbums handle={profile.handle} albums={albumRecords} content={albumContentRecords} isOwner={owner} saved={query.saved}/> : <ProfileLikes handle={profile.handle} initial={initialLikes as Parameters<typeof ProfileLikes>[0]["initial"]} viewerId={viewer.id} isOwner={owner}/>}
    <footer className="profileFooter"><Link href="/">XBJR Space</Link><span>โปรไฟล์สาธารณะ · {profile.handle}</span></footer>
  </main></AppNavigation>;
}
