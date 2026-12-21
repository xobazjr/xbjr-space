"use client";

import { useMemo, useState } from "react";
import { addComment } from "./actions";
import { Icon } from "@/src/components/icon";
import styles from "./comments-thread.module.css";

export type CommentRecord = {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: Date;
  author: { profile: { name: string; avatarUrl?: string | null } | null; email: string };
};

export function CommentsThread({ postId, comments, currentUserId }: { postId: string; comments: CommentRecord[]; currentUserId: string | null }) {
  const childrenByParent = useMemo(() => {
    const grouped = new Map<string | null, CommentRecord[]>();
    for (const comment of comments) {
      const parentId = comment.parentId && comments.some(item => item.id === comment.parentId) ? comment.parentId : null;
      const children = grouped.get(parentId) ?? [];
      children.push(comment);
      grouped.set(parentId, children);
    }
    for (const children of grouped.values()) children.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    return grouped;
  }, [comments]);

  return <section className={styles.thread} aria-label="ความคิดเห็นและคำตอบ">
    {childrenByParent.get(null)?.map(comment => <CommentBranch key={comment.id} postId={postId} comment={comment} childrenByParent={childrenByParent} depth={0} currentUserId={currentUserId}/>)}
    {currentUserId ? <CommentForm postId={postId} placeholder="เขียนความคิดเห็น…"/> : <p className={styles.login}>เข้าสู่ระบบเพื่อแสดงความคิดเห็น</p>}
  </section>;
}

function CommentBranch({ postId, comment, childrenByParent, depth, currentUserId }: {
  postId: string;
  comment: CommentRecord;
  childrenByParent: Map<string | null, CommentRecord[]>;
  depth: number;
  currentUserId: string | null;
}) {
  const [replying, setReplying] = useState(false);
  const name = comment.author.profile?.name ?? comment.author.email;
  const replies = childrenByParent.get(comment.id) ?? [];
  return <article className={styles.branch}>
    <div className={styles.commentLine}>
      {comment.author.profile?.avatarUrl ? <img className={styles.avatar} src={comment.author.profile.avatarUrl} alt={`รูปโปรไฟล์ ${name}`} style={{ objectFit: "cover" }}/> : <span className={styles.avatar} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>}
      <div className={styles.commentContent}><p><b>{name}</b>{comment.body}</p><div className={styles.commentMeta}><time>{formatCommentTime(comment.createdAt)}</time>{currentUserId && <button type="button" aria-expanded={replying} onClick={() => setReplying(value => !value)}>{replying ? "ยกเลิก" : "ตอบกลับ"}</button>}</div>
        {replying && <CommentForm postId={postId} parentId={comment.id} placeholder={`ตอบกลับ ${name}…`}/>}
      </div>
    </div>
    {replies.length > 0 && <div className={styles.replies} style={{ marginLeft: Math.min(18 + depth * 2, 34) }}>
      {replies.map(reply => <CommentBranch key={reply.id} postId={postId} comment={reply} childrenByParent={childrenByParent} depth={depth + 1} currentUserId={currentUserId}/>)}
    </div>}
  </article>;
}

function CommentForm({ postId, parentId, placeholder }: { postId: string; parentId?: string; placeholder: string }) {
  return <form action={addComment} className={styles.form}>
    <input type="hidden" name="postId" value={postId}/>
    {parentId && <input type="hidden" name="parentId" value={parentId}/>}
    <label className={styles.srOnly} htmlFor={parentId ? `reply-${parentId}` : `comment-${postId}`}>{placeholder}</label>
    <input id={parentId ? `reply-${parentId}` : `comment-${postId}`} name="body" placeholder={placeholder} maxLength={1000} required/>
    <button type="submit" aria-label={parentId ? "ส่งคำตอบ" : "ส่งความคิดเห็น"}><Icon name="arrow"/></button>
  </form>;
}

function formatCommentTime(date: Date) {
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "ตอนนี้";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} นาที`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} ชม.`;
  return new Intl.DateTimeFormat("th-TH", { month: "short", day: "numeric" }).format(date);
}
