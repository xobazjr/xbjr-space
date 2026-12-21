"use client";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { toggleFollow, sendFriendRequest, respondFriendRequest, removeFriend, cancelFriendRequest } from "./actions";
import { Icon } from "@/src/components/icon";

export type FriendState = "NONE" | "SENT" | "RECEIVED" | "FRIENDS";
export function RelationshipActions({ targetUserId, isFollowing, followsYou, friendState, requestId, signedIn = true }: { targetUserId: string; isFollowing: boolean; followsYou: boolean; friendState?: FriendState; requestId?: string | null; signedIn?: boolean }) {
  if (!signedIn) return <a className="socialActionPrimary" href="/?auth=required">Follow</a>;
  return <div className="relationshipActions"><form action={toggleFollow}><input type="hidden" name="targetUserId" value={targetUserId}/><RelationshipButton className={isFollowing ? "socialActionSecondary relationshipSelected" : "socialActionPrimary"} pendingLabel="กำลังติดตาม…">{isFollowing ? <><Icon name="check"/> Following</> : followsYou ? "Follow back" : "Follow"}</RelationshipButton></form>
    {friendState === "FRIENDS" ? <form action={removeFriend}><input type="hidden" name="targetUserId" value={targetUserId}/><RelationshipButton className="socialActionSecondary relationshipSelected" pendingLabel="กำลังลบ…"><Icon name="check"/> Friends</RelationshipButton></form> : friendState === "SENT" ? <form action={cancelFriendRequest}><input type="hidden" name="requestId" value={requestId ?? ""}/><RelationshipButton className="socialActionSecondary relationshipSelected" pendingLabel="กำลังยกเลิก…"><Icon name="check"/> Request sent</RelationshipButton></form> : friendState === "RECEIVED" ? <div className="friendResponse"><form action={respondFriendRequest}><input type="hidden" name="requestId" value={requestId ?? ""}/><input type="hidden" name="decision" value="ACCEPTED"/><RelationshipButton className="socialActionPrimary" pendingLabel="กำลังตอบรับ…">Accept</RelationshipButton></form><form action={respondFriendRequest}><input type="hidden" name="requestId" value={requestId ?? ""}/><input type="hidden" name="decision" value="DECLINED"/><RelationshipButton className="socialActionSecondary" pendingLabel="กำลังปฏิเสธ…">Decline</RelationshipButton></form></div> : <form action={sendFriendRequest}><input type="hidden" name="targetUserId" value={targetUserId}/><RelationshipButton className="socialActionPrimary" pendingLabel="กำลังส่งคำขอ…"><Icon name="plus"/> Add Friend</RelationshipButton></form>}
  </div>;
}

function RelationshipButton({ children, className, pendingLabel }: { children: ReactNode; className: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return <button className={`${className}${pending ? " relationshipPending" : ""}`} disabled={pending} aria-busy={pending}>{pending ? pendingLabel : children}</button>;
}
