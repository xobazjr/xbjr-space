import Link from "next/link";
import { AppNavigation } from "@/src/components/app-navigation";
import { PageHeader } from "@/src/components/page-header";
import { Icon } from "@/src/components/icon";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { startConversation, sharePostToUser, archiveConversation, toggleMuteConversation, toggleBlockUser, toggleMessageReaction, editMessage, deleteMessage, reportMessage } from "@/src/features/messages/actions";
import { MessageComposer } from "@/src/features/messages/message-composer";
import { MessageRefresh } from "@/src/features/messages/message-refresh";
import { MessageImage } from "@/src/features/messages/message-image";
import { MessageListScroll } from "@/src/features/messages/message-list-scroll";
import styles from "./messages.module.css";

export const dynamic = "force-dynamic";
type Query = { conversation?: string; userId?: string; q?: string; messageQ?: string; share?: string; reply?: string; error?: string; reported?: string };
const dateTime = (date: Date) => new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(date);
const shortTime = (date: Date) => new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit" }).format(date);

export default async function MessagesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const [viewer, query] = await Promise.all([requireUser(), searchParams]);
  const unreadNotifications = await db.notification.count({ where: { recipientId: viewer.id, readAt: null, type: { not: "MESSAGE" } } });
  const accountQuery = query.q?.trim().replace(/^@/, "").slice(0, 60) ?? "";
  const [states, candidates, friendships] = await Promise.all([
    db.conversationParticipant.findMany({
      where: { userId: viewer.id, archivedAt: null },
      include: { conversation: { include: { userA: { include: { profile: true } }, userB: { include: { profile: true } }, states: true, messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1 } } } },
      orderBy: { conversation: { updatedAt: "desc" } },
    }),
    accountQuery ? db.user.findMany({ where: { id: { not: viewer.id }, profile: { is: { OR: [{ name: { contains: accountQuery, mode: "insensitive" } }, { handle: { contains: accountQuery, mode: "insensitive" } }] } }, }, take: 8, include: { profile: true }, orderBy: { profile: { name: "asc" } } }) : Promise.resolve([]),
    db.friendship.findMany({ where: { OR: [{ userAId: viewer.id }, { userBId: viewer.id }] }, orderBy: { createdAt: "desc" }, include: { userA: { include: { profile: true } }, userB: { include: { profile: true } } } }),
  ]);
  const selectedState = query.conversation ? states.find(item => item.conversationId === query.conversation) : null;
  const friendIds = new Set(friendships.map(friendship => friendship.userAId === viewer.id ? friendship.userBId : friendship.userAId));
  const selectedTarget = !selectedState && query.userId ? await db.user.findUnique({ where: { id: query.userId }, include: { profile: true } }) : null;
  const conversation = selectedState?.conversation ?? null;
  const other = conversation ? (conversation.userAId === viewer.id ? conversation.userB : conversation.userA) : selectedTarget;
  const [ownBlock, anyBlock] = other ? await Promise.all([
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: viewer.id, blockedId: other.id } } }),
    db.userBlock.findFirst({ where: { OR: [{ blockerId: viewer.id, blockedId: other.id }, { blockerId: other.id, blockedId: viewer.id }] } }),
  ]) : [null, null];
  const otherState = selectedState?.conversation.states.find(item => item.userId !== viewer.id);
  const unreadByConversation = await Promise.all(states.map(async state => ({ id: state.conversationId, count: await db.message.count({ where: { conversationId: state.conversationId, senderId: { not: viewer.id }, ...(state.lastReadAt ? { createdAt: { gt: state.lastReadAt } } : {}) } }) })));
  const unreadMap = new Map(unreadByConversation.map(item => [item.id, item.count]));
  const messages = conversation ? await db.message.findMany({ where: { conversationId: conversation.id, ...(query.messageQ ? { body: { contains: query.messageQ, mode: "insensitive" } } : {}) }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 80, include: { sender: { include: { profile: true } }, post: { include: { author: { include: { profile: true } }, media: { where: { kind: "image" }, orderBy: { sortOrder: "asc" }, take: 1 } }, }, replyTo: { select: { id: true, body: true, kind: true, deletedAt: true } }, reactions: { select: { id: true, userId: true, emoji: true } } } }) : [];
  if (conversation) {
    if (!selectedState?.lastReadAt || selectedState.lastReadAt < new Date()) await db.conversationParticipant.update({ where: { id: selectedState!.id }, data: { lastReadAt: new Date() } });
    await db.notification.updateMany({ where: { recipientId: viewer.id, type: "MESSAGE", message: { conversationId: conversation.id }, readAt: null }, data: { readAt: new Date() } });
  }
  const postToShare = query.share ? await db.post.findUnique({ where: { id: query.share }, select: { id: true, body: true, author: { select: { profile: { select: { name: true } } } }, media: { where: { kind: "image" }, orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } } } }) : null;
  const replyTarget = query.reply && conversation ? await db.message.findFirst({ where: { id: query.reply, conversationId: conversation.id }, select: { id: true, body: true, kind: true, deletedAt: true } }) : null;
  const formatLast = (item: typeof states[number]) => {
    const message = item.conversation.messages[0];
    if (!message) return "เริ่มบทสนทนา";
    if (message.deletedAt) return "ลบข้อความแล้ว";
    if (message.kind === "IMAGE") return "ส่งรูปภาพ";
    if (message.kind === "POST") return "แชร์โพสต์";
    return message.body || "ส่งข้อความ";
  };

  return <AppNavigation active="messages" user={viewer} unread={unreadNotifications} hideMobileNav={Boolean(conversation)}><MessageRefresh enabled={Boolean(conversation)}/><main className={`${styles.page} socialPage`}>
    <PageHeader title="Messages" meta="Direct messages"/>
    <div className={`${styles.layout} ${conversation || selectedTarget || (query.share && postToShare) ? styles.hasConversation : ""}`}>
      <aside className={styles.sidebar} aria-label="รายการบทสนทนา">
        <form action="/messages" className={styles.search}><Icon name="search"/><input name="q" defaultValue={query.q ?? ""} placeholder="ค้นหาคนเพื่อเริ่มแชท" aria-label="ค้นหาผู้ใช้"/><button type="submit">ค้นหา</button></form>
        {candidates.some(person => !friendIds.has(person.id)) && <section className={styles.candidates} aria-label="ผลการค้นหาผู้ใช้">{candidates.filter(person => !friendIds.has(person.id)).map(person => <form action={startConversation} key={person.id}><input type="hidden" name="userId" value={person.id}/><button className={styles.personButton}>{person.profile?.avatarUrl ? <img src={person.profile.avatarUrl} alt=""/> : <span className={styles.avatar}>{(person.profile?.name ?? "X").slice(0, 1)}</span>}<span><b>{person.profile?.name ?? "สมาชิก"}</b><small>@{person.profile?.handle}</small></span><Icon name="arrow"/></button></form>)}</section>}
        {friendships.length > 0 && <><h2 className={styles.listTitle}>{accountQuery ? "เพื่อนของฉัน" : "เริ่มแชทกับเพื่อน"}</h2><section className={styles.candidates} aria-label="เพื่อนที่เพิ่มไว้">{friendships.map(friendship => { const person = friendship.userAId === viewer.id ? friendship.userB : friendship.userA; return <form action={startConversation} key={friendship.id}><input type="hidden" name="userId" value={person.id}/><button className={styles.personButton}>{person.profile?.avatarUrl ? <img src={person.profile.avatarUrl} alt=""/> : <span className={styles.avatar}>{(person.profile?.name ?? "X").slice(0, 1).toUpperCase()}</span>}<span><b>{person.profile?.name ?? "สมาชิก"}</b><small>@{person.profile?.handle}</small></span><span className={styles.startChat}>แชท</span></button></form>; })}</section></>}
        <h2 className={styles.listTitle}>ข้อความล่าสุด</h2>
        {states.length ? <div className={styles.conversationList}>{states.map(state => {
          const person = state.conversation.userAId === viewer.id ? state.conversation.userB : state.conversation.userA;
          const count = unreadMap.get(state.conversationId) ?? 0;
          return <div key={state.id} className={`${styles.conversationRow} ${conversation?.id === state.conversationId ? styles.activeRow : ""}`}>
            <Link href={`/messages?conversation=${state.conversationId}`} className={styles.conversationLink}>
            {person.profile?.avatarUrl ? <img className={styles.avatarImage} src={person.profile.avatarUrl} alt=""/> : <span className={styles.avatar}>{(person.profile?.name ?? "X").slice(0, 1).toUpperCase()}</span>}
            <span className={styles.conversationCopy}><b>{person.profile?.name ?? "สมาชิก"}</b><small>{formatLast(state)}</small></span>
            <span className={styles.rowMeta}><time>{state.conversation.messages[0] ? shortTime(state.conversation.messages[0].createdAt) : ""}</time>{count > 0 && <b className={styles.badge}>{count > 99 ? "99+" : count}</b>}</span>
            </Link>
            {query.share && postToShare && <form action={sharePostToUser} className={styles.shareSend}><input type="hidden" name="postId" value={postToShare.id}/><input type="hidden" name="userId" value={person.id}/><button>ส่ง</button></form>}
          </div>;
        })}</div> : <div className={styles.emptyList}><Icon name="comment"/><p>ยังไม่มีบทสนทนา</p><small>ค้นหาชื่อหรือ @username เพื่อเริ่มคุย</small></div>}
        {query.share && postToShare && candidates.length > 0 && <div className={styles.conversationList}>{candidates.map(person => <form action={sharePostToUser} className={styles.shareCandidate} key={person.id}><input type="hidden" name="postId" value={postToShare.id}/><input type="hidden" name="userId" value={person.id}/><span>{person.profile?.avatarUrl ? <img src={person.profile.avatarUrl} alt=""/> : <b>{(person.profile?.name ?? "X").slice(0, 1)}</b>} {person.profile?.name}</span><button>ส่งโพสต์</button></form>)}</div>}
      </aside>
      <section className={styles.chat} aria-label="บทสนทนา">
        {conversation && other ? <>
          <header className={styles.chatHeader}><Link className={styles.mobileBack} href="/messages" aria-label="กลับไปรายการแชท">‹</Link><Link href={`/u/${other.profile?.handle ?? ""}`} className={styles.chatIdentity}>{other.profile?.avatarUrl ? <img className={styles.avatarImage} src={other.profile.avatarUrl} alt=""/> : <span className={styles.avatar}>{(other.profile?.name ?? "X").slice(0, 1).toUpperCase()}</span>}<span><b>{other.profile?.name ?? "สมาชิก"}</b><small>@{other.profile?.handle}</small></span></Link><div className={styles.headerActions}><form action="/messages" className={styles.messageSearch}><input type="hidden" name="conversation" value={conversation.id}/><input name="messageQ" defaultValue={query.messageQ ?? ""} placeholder="ค้นหาในแชท" aria-label="ค้นหาข้อความในบทสนทนา"/><button type="submit" aria-label="ค้นหา" style={{ width: 26, height: 26, minWidth: 26, minHeight: 26, flex: "0 0 26px", aspectRatio: "1 / 1", boxSizing: "border-box", margin: 2, padding: 0, borderRadius: "50%" }}><Icon name="search" style={{ width: 12, height: 12 }}/></button></form><form action={toggleMuteConversation}><input type="hidden" name="conversationId" value={conversation.id}/><button aria-label={selectedState?.mutedUntil && selectedState.mutedUntil > new Date() ? "เปิดเสียงแจ้งเตือน" : "ปิดเสียงแจ้งเตือน"}>{selectedState?.mutedUntil && selectedState.mutedUntil > new Date() ? "เปิดเสียง" : "ปิดเสียง"}</button></form><form action={toggleBlockUser}><input type="hidden" name="conversationId" value={conversation.id}/><input type="hidden" name="userId" value={other.id}/><button>{ownBlock ? "เลิกบล็อก" : "บล็อก"}</button></form><form action={archiveConversation}><input type="hidden" name="conversationId" value={conversation.id}/><button aria-label="เก็บบทสนทนา">เก็บแชท</button></form></div></header>
          {query.error && <p className={styles.notice} role="alert">{query.error}</p>}{query.reported && <p className={styles.notice} role="status">ส่งรายงานแล้ว ขอบคุณที่แจ้งให้เราทราบ</p>}
          <div className={styles.messageList} aria-live="polite" data-message-list><MessageListScroll latestMessageId={messages[0]?.id ?? ""}/>{messages.length ? [...messages].reverse().map(message => {
            const mine = message.senderId === viewer.id;
            return <article key={message.id} id={`message-${message.id}`} className={`${styles.messageLine} ${mine ? styles.mine : ""}`}>
              {!mine && (message.sender.profile?.avatarUrl ? <img className={styles.messageAvatar} src={message.sender.profile.avatarUrl} alt=""/> : <span className={styles.messageAvatarFallback}>{(message.sender.profile?.name ?? "X").slice(0, 1)}</span>)}
              <div className={styles.messageContent}>{message.replyTo && <a className={styles.replyQuote} href={`#message-${message.replyTo.id}`}>↪ {message.replyTo.deletedAt ? "ข้อความถูกลบ" : message.replyTo.body || (message.replyTo.kind === "IMAGE" ? "รูปภาพ" : "โพสต์")}</a>}
                <div className={`${styles.bubble} ${message.deletedAt ? styles.deleted : ""}`}>
                  {message.deletedAt ? "ลบข้อความแล้ว" : <>
                    {message.kind === "IMAGE" && message.imageUrl && <MessageImage src={message.imageUrl} alt={message.body || "รูปภาพที่ส่งในแชท"}/>}
                    {message.kind === "POST" && message.post ? <Link href={`/posts/${message.post.id}`} className={styles.sharedPost}><span className={styles.sharedPostLabel}>โพสต์ที่แชร์</span>{message.post.media[0] && <img src={message.post.media[0].url} alt=""/>}<b>{message.post.author.profile?.name ?? "สมาชิก"}</b><p>{message.post.body || "เปิดดูโพสต์"}</p></Link> : null}
                    {message.body && <p>{message.body}</p>}
                  </>}
                </div>
                <div className={styles.messageMeta}><time dateTime={message.createdAt.toISOString()} title={dateTime(message.createdAt)}>{shortTime(message.createdAt)}</time>{message.editedAt && <span>แก้ไขแล้ว</span>}{mine && otherState?.lastReadAt && otherState.lastReadAt >= message.createdAt && <span>อ่านแล้ว</span>}<Link href={`/messages?conversation=${conversation.id}&reply=${message.id}`} aria-label="ตอบกลับข้อความ">ตอบกลับ</Link>
                  {mine && !message.deletedAt && <details className={styles.messageMenu}><summary aria-label="ตัวเลือกข้อความ">•••</summary><div>{message.kind === "TEXT" && <form action={editMessage}><input type="hidden" name="messageId" value={message.id}/><input name="body" defaultValue={message.body} aria-label="แก้ไขข้อความ" maxLength={2000}/><button>บันทึกการแก้ไข</button></form>}<form action={deleteMessage}><input type="hidden" name="messageId" value={message.id}/><button>ลบข้อความ</button></form></div></details>}
                  {!mine && !message.deletedAt && <details className={styles.messageMenu}><summary aria-label="รายงานข้อความ">•••</summary><div><form action={reportMessage}><input type="hidden" name="messageId" value={message.id}/><input name="reason" placeholder="เหตุผล (ไม่บังคับ)"/><button>รายงานข้อความ</button></form></div></details>}
                </div>
                {!message.deletedAt && <div className={styles.reactions}>{["👍", "❤️", "😂", "😮", "😢"].map(emoji => { const reactions = message.reactions.filter(reaction => reaction.emoji === emoji); return <form action={toggleMessageReaction} key={emoji}><input type="hidden" name="messageId" value={message.id}/><input type="hidden" name="emoji" value={emoji}/><button className={reactions.some(reaction => reaction.userId === viewer.id) ? styles.reacted : ""} aria-label={`แสดงปฏิกิริยา ${emoji}`}>{emoji}{reactions.length ? ` ${reactions.length}` : ""}</button></form>; })}</div>}
              </div>
            </article>;
          }) : <div className={styles.chatEmpty}><span className={styles.avatar}>{(other.profile?.name ?? "X").slice(0, 1)}</span><h2>เริ่มบทสนทนากับ {other.profile?.name ?? "สมาชิก"}</h2><p>ส่งข้อความ รูปภาพ หรือแชร์โพสต์ให้กันได้</p></div>}</div>
          {anyBlock ? <p className={styles.blockNotice} role="status">ไม่สามารถส่งข้อความได้ในขณะนี้ {ownBlock ? "คุณบล็อกผู้ใช้นี้อยู่" : "มีการบล็อกระหว่างบัญชีนี้"}</p> : <MessageComposer conversationId={conversation.id} replyTarget={replyTarget} sharePost={postToShare}/>}
        </> : selectedTarget ? <div className={styles.chatEmpty}><span className={styles.avatar}>{(selectedTarget.profile?.name ?? "X").slice(0, 1)}</span><h2>เริ่มแชทกับ {selectedTarget.profile?.name}</h2><p>ส่งข้อความ รูปภาพ หรือแชร์โพสต์ให้กันได้</p><form action={startConversation}><input type="hidden" name="userId" value={selectedTarget.id}/><button className={styles.primary}>เปิดบทสนทนา</button></form></div> : query.share && postToShare ? <div className={styles.chatEmpty}><Icon name="share"/><h2>แชร์โพสต์ในแชท</h2><div className={styles.sharePreview}>{postToShare.media[0] && <img src={postToShare.media[0].url} alt=""/>}<b>{postToShare.author.profile?.name ?? "สมาชิก"}</b><p>{postToShare.body || "โพสต์"}</p></div><p>เลือกผู้รับจากรายการแชท หรือค้นหาผู้ใช้เพื่อเริ่มบทสนทนา</p></div> : <div className={styles.chatEmpty}><Icon name="comment"/><h2>เลือกบทสนทนา</h2><p>เลือกแชทจากรายการ หรือค้นหาผู้ใช้เพื่อเริ่มคุยกัน</p></div>}
      </section>
    </div>
    <footer className="profileFooter"><Link href="/">XBJR Space</Link><span>ข้อความส่วนตัว 1 ต่อ 1</span></footer>
  </main></AppNavigation>;
}
