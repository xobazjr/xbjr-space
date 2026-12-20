"use client";
import { toggleFollow, sendFriendRequest, respondFriendRequest, removeFriend, cancelFriendRequest } from "./actions";
import { Icon } from "@/src/components/icon";

export type FriendState = "NONE" | "SENT" | "RECEIVED" | "FRIENDS";
export function RelationshipActions({ targetUserId, isFollowing, followsYou, friendState, requestId, signedIn = true }: { targetUserId: string; isFollowing: boolean; followsYou: boolean; friendState?: FriendState; requestId?: string | null; signedIn?: boolean }) {
  if (!signedIn) return <a className="socialActionPrimary" href="/?auth=required">Follow</a>;
  return <div className="relationshipActions"><form action={toggleFollow}><input type="hidden" name="targetUserId" value={targetUserId}/><button className={isFollowing ? "socialActionSecondary" : "socialActionPrimary"}>{isFollowing ? "Following" : followsYou ? "Follow back" : "Follow"}</button></form>
    {friendState === "FRIENDS" ? <form action={removeFriend}><input type="hidden" name="targetUserId" value={targetUserId}/><button className="socialActionSecondary"><Icon name="check"/> Friends</button></form> : friendState === "SENT" ? <form action={cancelFriendRequest}><input type="hidden" name="requestId" value={requestId ?? ""}/><button className="socialActionSecondary">Requested</button></form> : friendState === "RECEIVED" ? <div className="friendResponse"><form action={respondFriendRequest}><input type="hidden" name="requestId" value={requestId ?? ""}/><input type="hidden" name="decision" value="ACCEPTED"/><button className="socialActionPrimary">Accept</button></form><form action={respondFriendRequest}><input type="hidden" name="requestId" value={requestId ?? ""}/><input type="hidden" name="decision" value="DECLINED"/><button className="socialActionSecondary">Decline</button></form></div> : <form action={sendFriendRequest}><input type="hidden" name="targetUserId" value={targetUserId}/><button className="socialActionSecondary"><Icon name="plus"/> Add Friend</button></form>}
  </div>;
}
