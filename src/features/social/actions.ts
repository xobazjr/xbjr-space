"use server";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/src/lib/db";
import { clearSession, createSession, requireUser } from "@/src/lib/auth";
import { MAX_IMAGE_BYTES } from "@/src/lib/limits";
import { validatePlace } from "@/src/server/services/places";
import { readTaggedUserIds, validateFriendTagIds } from "@/src/server/services/post-tags";
import { isSupportedPostImage, normalizePostImage } from "@/src/server/media/normalize-post-image";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const fail = (message: string, route = "/"): never => redirect(`${route}?error=${encodeURIComponent(message)}`);

export async function signUp(form: FormData) {
  const name = text(form, "name"), email = text(form, "email").toLowerCase(), password = text(form, "password");
  if (name.length < 2 || name.length > 60) fail("ชื่อควรมี 2–60 ตัวอักษร", "/register");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("กรุณาใส่อีเมลให้ถูกต้อง", "/register");
  if (password.length < 8 || password.length > 72) fail("รหัสผ่านต้องมี 8–72 ตัวอักษร", "/register");
  if (await db.user.findUnique({ where: { email } })) fail("อีเมลนี้ถูกใช้งานแล้ว", "/register");
  const base = email.split("@")[0].replace(/[^a-z0-9_]/g, "").slice(0, 20) || "member";
  const handle = `${base}_${randomUUID().slice(0, 5)}`;
  const user = await db.user.create({ data: { email, passwordHash: await bcrypt.hash(password, 12), profile: { create: { name, handle } } } });
  await createSession(user.id); revalidatePath("/"); redirect("/");
}
export async function signIn(form: FormData) {
  const email = text(form, "email").toLowerCase(), password = text(form, "password");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) fail("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  await createSession(user!.id); redirect("/");
}
export async function signOut() { await clearSession(); revalidatePath("/"); redirect("/"); }

export async function createPost(form: FormData) {
  const user = await requireUser(); const body = text(form, "body"), placeData = text(form, "placeData");
  const candidateTags = readTaggedUserIds(form);
  const taggedUserIds = await validateFriendTagIds(user.id, candidateTags);
  if (!taggedUserIds) return fail("แท็กได้เฉพาะเพื่อน และไม่เกิน 20 คน กรุณาตรวจสอบรายชื่อแล้วลองใหม่");
  const files = form.getAll("image").filter((item): item is File => item instanceof File && item.size > 0);
  if (!body && files.length === 0 && !placeData) fail("เขียนข้อความ เลือกรูป หรือแนบสถานที่ก่อนโพสต์");
  if (body.length > 2000) fail("ข้อความยาวเกิน 2,000 ตัวอักษร");
  if (placeData.length > 4000) fail("ข้อมูลสถานที่ไม่ถูกต้อง");
  for (const file of files) {
    if (file.size > MAX_IMAGE_BYTES) fail("รูปแต่ละไฟล์ต้องมีขนาดไม่เกิน 8 MB");
    if (!isSupportedPostImage(file)) fail("รองรับเฉพาะ JPEG, PNG, WebP, GIF หรือ HEIC/HEIF");
  }
  let media: { url: string; mimeType: string; sizeBytes: bigint; altText: string; kind: string; sortOrder: number }[] = [];
  if (files.length) {
    const dir = path.join(process.cwd(), "public", "uploads"); await mkdir(dir, { recursive: true });
    const altTexts = form.getAll("altText").map(value => String(value).trim().slice(0, 200));
    media = await Promise.all(files.map(async (file, index) => {
      let normalized: Awaited<ReturnType<typeof normalizePostImage>>;
      try { normalized = await normalizePostImage(file); } catch { fail("ไฟล์รูปนี้อ่านไม่ได้ กรุณาเลือกรูปใหม่"); }
      const filename = `${randomUUID()}.${normalized.extension}`;
      await writeFile(path.join(dir, filename), normalized.buffer);
      return { url: `/uploads/${filename}`, mimeType: normalized.mimeType, sizeBytes: BigInt(normalized.buffer.length), altText: altTexts[index] ?? "", kind: "image", sortOrder: index };
    }));
  }
  let place = null;
  if (placeData) {
    try { place = validatePlace(JSON.parse(placeData)); } catch { place = null; }
    if (!place) fail("ข้อมูลสถานที่ไม่ถูกต้อง กรุณาเลือกสถานที่อีกครั้ง");
  }
  await db.$transaction(async tx => {
    const savedPlace = place ? await tx.place.upsert({ where: { provider_providerPlaceId: { provider: place.provider, providerPlaceId: place.providerPlaceId } }, create: { provider: place.provider, providerPlaceId: place.providerPlaceId, name: place.name, category: place.category, address: place.address, latitude: place.latitude, longitude: place.longitude }, update: { name: place.name, category: place.category, address: place.address, latitude: place.latitude, longitude: place.longitude } }) : null;
    const post = await tx.post.create({ data: { authorId: user.id, body, ...(savedPlace ? { placeId: savedPlace.id } : {}), ...(media.length ? { media: { create: media } } : {}) } });
    if (taggedUserIds.length) await tx.notification.createMany({ data: taggedUserIds.map(recipientId => ({ recipientId, actorId: user.id, postId: post.id, type: "POST_TAG" })) });
  });
  revalidatePath("/"); revalidatePath("/notifications");
}
export async function editPost(form: FormData) {
  const user = await requireUser(), id = text(form, "postId"), body = text(form, "body"), placeData = text(form, "placeData");
  if (body.length > 2000) fail("ข้อความยาวเกิน 2,000 ตัวอักษร");
  if (placeData.length > 4000) fail("ข้อมูลสถานที่ไม่ถูกต้อง");
  const post = await db.post.findFirst({ where: { id, authorId: user.id }, select: { id: true, media: { select: { id: true, kind: true, sortOrder: true } }, notifications: { where: { type: "POST_TAG" }, select: { recipientId: true } } } });
  if (!post) return fail("ไม่พบโพสต์หรือคุณไม่มีสิทธิ์แก้ไข");
  const files = form.getAll("image").filter((item): item is File => item instanceof File && item.size > 0);
  for (const file of files) {
    if (!isSupportedPostImage(file)) fail("รองรับเฉพาะ JPEG, PNG, WebP, GIF หรือ HEIC/HEIF");
    if (file.size > MAX_IMAGE_BYTES) fail("รูปแต่ละไฟล์ต้องมีขนาดไม่เกิน 8 MB");
  }
  if (!body && !placeData && !post.media.length && !files.length) fail("โพสต์ต้องมีข้อความ รูปภาพ หรือสถานที่อย่างน้อยหนึ่งรายการ");
  let place = null;
  if (placeData) {
    try { place = validatePlace(JSON.parse(placeData)); } catch { place = null; }
    if (!place) fail("ข้อมูลสถานที่ไม่ถูกต้อง กรุณาเลือกสถานที่อีกครั้ง");
  }
  const candidateTags = readTaggedUserIds(form);
  const taggedUserIds = await validateFriendTagIds(user.id, candidateTags);
  if (!taggedUserIds) return fail("แท็กได้เฉพาะเพื่อน และไม่เกิน 20 คน");
  const altTexts = form.getAll("altText").map(value => String(value).trim().slice(0, 200));
  const directory = path.join(process.cwd(), "public", "uploads");
  if (files.length) await mkdir(directory, { recursive: true });
  const media = await Promise.all(files.map(async (file, index) => {
    let normalized: Awaited<ReturnType<typeof normalizePostImage>>;
    try { normalized = await normalizePostImage(file); } catch { fail("ไฟล์รูปนี้อ่านไม่ได้ กรุณาเลือกรูปใหม่"); }
    const filename = `${randomUUID()}.${normalized.extension}`;
    await writeFile(path.join(directory, filename), normalized.buffer);
    return { url: `/uploads/${filename}`, mimeType: normalized.mimeType, sizeBytes: BigInt(normalized.buffer.length), altText: altTexts[index] ?? "", kind: "image", sortOrder: Math.max(-1, ...post.media.map(item => item.sortOrder)) + index + 1 };
  }));
  await db.$transaction(async tx => {
    const savedPlace = place ? await tx.place.upsert({ where: { provider_providerPlaceId: { provider: place.provider, providerPlaceId: place.providerPlaceId } }, create: { provider: place.provider, providerPlaceId: place.providerPlaceId, name: place.name, category: place.category, address: place.address, latitude: place.latitude, longitude: place.longitude }, update: { name: place.name, category: place.category, address: place.address, latitude: place.latitude, longitude: place.longitude } }) : null;
    await tx.post.update({ where: { id }, data: { body, placeId: savedPlace?.id ?? null, ...(media.length ? { media: { create: media } } : {}) } });
    const previousIds = post.notifications.map(item => item.recipientId);
    const removedIds = previousIds.filter(recipientId => !taggedUserIds.includes(recipientId));
    if (removedIds.length) await tx.notification.deleteMany({ where: { postId: id, type: "POST_TAG", recipientId: { in: removedIds } } });
    const addedIds = taggedUserIds.filter(recipientId => !previousIds.includes(recipientId));
    if (addedIds.length) await tx.notification.createMany({ data: addedIds.map(recipientId => ({ recipientId, actorId: user.id, postId: id, type: "POST_TAG" })) });
  });
  revalidatePath("/", "layout"); revalidatePath(`/posts/${id}`); revalidatePath("/shorts"); revalidatePath("/notifications");
  if (user.profile?.handle) revalidatePath(`/u/${user.profile.handle}`);
}
export async function deletePost(form: FormData) {
  const user = await requireUser(); await db.post.deleteMany({ where: { id: text(form, "postId"), authorId: user.id } }); revalidatePath("/");
}
export async function addComment(form: FormData) {
  const user = await requireUser(), postId = text(form, "postId"), parentId = text(form, "parentId"), body = text(form, "body");
  if (!body || body.length > 1000) fail("ความคิดเห็นต้องมี 1–1,000 ตัวอักษร");
  if (parentId) {
    const parent = await db.comment.findFirst({ where: { id: parentId, postId }, select: { id: true } });
    if (!parent) fail("ไม่พบความคิดเห็นที่ต้องการตอบกลับ");
  }
  await db.comment.create({ data: { postId, parentId: parentId || null, authorId: user.id, body } }); revalidatePath("/", "layout");
}

export async function togglePostLike(postId: string) {
  const user = await requireUser();
  const result = await db.$transaction(async tx => {
    const post = await tx.post.findUnique({ where: { id: postId }, select: { authorId: true, author: { select: { profile: { select: { handle: true } } } } } });
    if (!post) return null;
    const existing = await tx.postLike.findUnique({ where: { userId_postId: { userId: user.id, postId } }, select: { id: true } });
    if (existing) {
      await tx.postLike.delete({ where: { id: existing.id } });
      return { liked: false, count: await tx.postLike.count({ where: { postId } }), authorId: post.authorId, authorHandle: post.author.profile?.handle ?? null };
    }
    await tx.postLike.create({ data: { userId: user.id, postId } });
    if (post.authorId !== user.id) await tx.notification.create({ data: { recipientId: post.authorId, actorId: user.id, postId, type: "POST_LIKE" } });
    return { liked: true, count: await tx.postLike.count({ where: { postId } }), authorId: post.authorId, authorHandle: post.author.profile?.handle ?? null };
  });
  if (!result) return { liked: false, count: 0 };
  revalidatePath("/"); revalidatePath("/shorts"); revalidatePath("/notifications");
  if (result.authorHandle) revalidatePath(`/u/${result.authorHandle}`);
  if (user.profile?.handle) revalidatePath(`/u/${user.profile.handle}`);
  return { liked: result.liked, count: result.count };
}

export async function updateProfile(form: FormData) {
  const user = await requireUser(), name = text(form, "name"), bio = text(form, "bio");
  const submittedHandle = text(form, "handle").toLowerCase();
  const handle = submittedHandle || user.profile?.handle || "";
  const avatar = form.get("avatar");
  const cover = form.get("cover");
  const backTo = `/u/${user.profile?.handle ?? ""}`;
  if (name.length < 2 || name.length > 60 || bio.length > 160) redirect(`${backTo}?error=${encodeURIComponent("ตรวจสอบชื่อและประวัติ (สูงสุด 160 ตัวอักษร)")}`);
  if (!/^[a-z0-9_]{3,32}$/.test(handle)) redirect(`${backTo}?error=${encodeURIComponent("ชื่อผู้ใช้ต้องมี 3–32 ตัว เป็น a-z, 0-9 หรือ _")}`);
  const duplicate = await db.profile.findFirst({ where: { handle, userId: { not: user.id } } });
  if (duplicate) redirect(`${backTo}?error=${encodeURIComponent("ชื่อผู้ใช้นี้ถูกใช้แล้ว")}`);
  const acceptedProfileImages = new Set(["image/jpeg", "image/png", "image/webp"]);
  if (cover instanceof File && cover.size > 0 && (!acceptedProfileImages.has(cover.type) || cover.size > MAX_IMAGE_BYTES)) redirect(`${backTo}?error=${encodeURIComponent("หน้าปกต้องเป็น JPEG, PNG หรือ WebP ขนาดไม่เกิน 8 MB")}`);
  let avatarUrl = user.profile?.avatarUrl;
  let coverUrl = user.profile?.coverUrl;
  if (avatar instanceof File && avatar.size > 0) {
    if (!acceptedProfileImages.has(avatar.type) || avatar.size > MAX_IMAGE_BYTES) redirect(`${backTo}?error=${encodeURIComponent("รูปโปรไฟล์ต้องเป็น JPEG, PNG หรือ WebP ขนาดไม่เกิน 8 MB")}`);
    const ext = avatar.type === "image/jpeg" ? "jpg" : avatar.type.split("/")[1];
    const filename = `avatar-${user.id}-${randomUUID()}.${ext}`;
    const dir = path.join(process.cwd(), "public", "uploads"); await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, filename), Buffer.from(await avatar.arrayBuffer()));
    avatarUrl = `/uploads/${filename}`;
  }
  if (cover instanceof File && cover.size > 0) {
    const ext = cover.type === "image/jpeg" ? "jpg" : cover.type.split("/")[1];
    const filename = `cover-${user.id}-${randomUUID()}.${ext}`;
    const dir = path.join(process.cwd(), "public", "uploads"); await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, filename), Buffer.from(await cover.arrayBuffer()));
    coverUrl = `/uploads/${filename}`;
  }
  await db.profile.update({ where: { userId: user.id }, data: { name, handle, bio, avatarUrl, coverUrl } });
  revalidatePath("/"); revalidatePath(backTo); revalidatePath(`/u/${handle}`); redirect(`/u/${handle}?saved=1`);
}

async function refreshPeople(...userIds: string[]) {
  const profiles = await db.profile.findMany({ where: { userId: { in: userIds } }, select: { handle: true } });
  for (const profile of profiles) revalidatePath(`/u/${profile.handle}`);
  revalidatePath("/search"); revalidatePath("/friends"); revalidatePath("/notifications");
}

export async function toggleFollow(form: FormData) {
  const actor = await requireUser(), targetId = text(form, "targetUserId");
  if (!targetId || targetId === actor.id) return;
  await db.$transaction(async tx => {
    const existing = await tx.follow.findUnique({ where: { followerId_followingId: { followerId: actor.id, followingId: targetId } } });
    if (existing) {
      await tx.follow.delete({ where: { id: existing.id } });
    } else {
      await tx.follow.create({ data: { followerId: actor.id, followingId: targetId } });
      await tx.notification.create({ data: { recipientId: targetId, actorId: actor.id, type: "FOLLOW" } });
    }
  });
  await refreshPeople(actor.id, targetId);
}

export async function sendFriendRequest(form: FormData) {
  const actor = await requireUser(), targetId = text(form, "targetUserId");
  if (!targetId || targetId === actor.id) return;
  await db.$transaction(async tx => {
    const [a, b] = actor.id < targetId ? [actor.id, targetId] : [targetId, actor.id];
    const friendship = await tx.friendship.findUnique({ where: { userAId_userBId: { userAId: a, userBId: b } } });
    if (friendship) return;
    const pending = await tx.friendRequest.findFirst({ where: { status: "PENDING", OR: [{ senderId: actor.id, receiverId: targetId }, { senderId: targetId, receiverId: actor.id }] } });
    if (pending) return;
    const request = await tx.friendRequest.create({ data: { senderId: actor.id, receiverId: targetId } });
    await tx.notification.create({ data: { recipientId: targetId, actorId: actor.id, type: "FRIEND_REQUEST", friendRequestId: request.id } });
    return request;
  });
  await refreshPeople(actor.id, targetId);
}

export async function respondFriendRequest(form: FormData) {
  const actor = await requireUser(), requestId = text(form, "requestId"), decision = text(form, "decision");
  if (decision !== "ACCEPTED" && decision !== "DECLINED") return;
  const result = await db.$transaction(async tx => {
    const request = await tx.friendRequest.findUnique({ where: { id: requestId } });
    if (!request || request.receiverId !== actor.id || request.status !== "PENDING") return null;
    await tx.friendRequest.update({ where: { id: request.id }, data: { status: decision } });
    await tx.notification.updateMany({ where: { recipientId: actor.id, actorId: request.senderId, type: "FRIEND_REQUEST", readAt: null }, data: { readAt: new Date() } });
    if (decision === "ACCEPTED") {
      const [userAId, userBId] = actor.id < request.senderId ? [actor.id, request.senderId] : [request.senderId, actor.id];
      await tx.friendship.upsert({ where: { userAId_userBId: { userAId, userBId } }, create: { userAId, userBId }, update: {} });
      await tx.notification.create({ data: { recipientId: request.senderId, actorId: actor.id, type: "FRIEND_ACCEPTED", friendRequestId: request.id } });
    }
    return request;
  });
  if (result) await refreshPeople(actor.id, result.senderId);
}

export async function removeFriend(form: FormData) {
  const actor = await requireUser(), targetId = text(form, "targetUserId");
  const [userAId, userBId] = actor.id < targetId ? [actor.id, targetId] : [targetId, actor.id];
  await db.friendship.deleteMany({ where: { userAId, userBId } }); await refreshPeople(actor.id, targetId);
}

export async function cancelFriendRequest(form: FormData) {
  const actor = await requireUser(), requestId = text(form, "requestId");
  const request = await db.friendRequest.findFirst({ where: { id: requestId, senderId: actor.id, status: "PENDING" } });
  if (request) {
    await db.$transaction([db.friendRequest.update({ where: { id: request.id }, data: { status: "CANCELLED" } }), db.notification.deleteMany({ where: { recipientId: request.receiverId, actorId: actor.id, type: "FRIEND_REQUEST", readAt: null } })]);
    await refreshPeople(actor.id, request.receiverId);
  }
}

export async function markNotificationsRead() {
  const user = await requireUser();
  await db.notification.updateMany({ where: { recipientId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/notifications");
}
