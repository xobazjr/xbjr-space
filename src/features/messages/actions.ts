"use server";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/src/lib/auth";
import { db } from "@/src/lib/db";
import { MAX_IMAGE_BYTES } from "@/src/lib/limits";

const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const inbox = (id?: string) => `/messages${id ? `?conversation=${encodeURIComponent(id)}` : ""}`;

async function getConversationForUser(id: string, userId: string) {
  return db.conversation.findFirst({ where: { id, states: { some: { userId } } }, include: { states: true } });
}
async function isBlocked(firstId: string, secondId: string) {
  return Boolean(await db.userBlock.findFirst({ where: { OR: [{ blockerId: firstId, blockedId: secondId }, { blockerId: secondId, blockedId: firstId }] }, select: { id: true } }));
}

export async function startConversation(form: FormData) {
  const user = await requireUser();
  const targetId = value(form, "userId");
  if (!targetId || targetId === user.id) redirect("/messages");
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true } });
  if (!target) redirect("/messages");
  if (await isBlocked(user.id, targetId)) redirect(`/messages?error=${encodeURIComponent("ไม่สามารถเริ่มบทสนทนานี้ได้")}`);
  const [userAId, userBId] = user.id < targetId ? [user.id, targetId] : [targetId, user.id];
  const directKey = `${userAId}:${userBId}`;
  const conversation = await db.conversation.upsert({
    where: { directKey },
    create: { directKey, userAId, userBId, states: { create: [{ userId: userAId }, { userId: userBId }] } },
    update: {},
    select: { id: true },
  });
  await db.conversationParticipant.updateMany({ where: { conversationId: conversation.id, userId: user.id }, data: { archivedAt: null } });
  redirect(inbox(conversation.id));
}

export async function sharePostToUser(form: FormData) {
  const user = await requireUser();
  const targetId = value(form, "userId"), postId = value(form, "postId");
  if (!targetId || targetId === user.id) redirect("/messages");
  if (await isBlocked(user.id, targetId)) redirect(`/messages?error=${encodeURIComponent("ไม่สามารถส่งข้อความถึงผู้ใช้นี้ได้")}`);
  const post = await db.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) redirect("/messages");
  const [userAId, userBId] = user.id < targetId ? [user.id, targetId] : [targetId, user.id];
  const conversation = await db.conversation.upsert({ where: { directKey: `${userAId}:${userBId}` }, create: { directKey: `${userAId}:${userBId}`, userAId, userBId, states: { create: [{ userId: userAId }, { userId: userBId }] } }, update: {}, select: { id: true } });
  await db.message.create({ data: { conversationId: conversation.id, senderId: user.id, kind: "POST", postId } });
  await db.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
  await db.conversationParticipant.updateMany({ where: { conversationId: conversation.id, userId: user.id }, data: { lastReadAt: new Date(), archivedAt: null } });
  await db.conversationParticipant.updateMany({ where: { conversationId: conversation.id, userId: targetId }, data: { archivedAt: null } });
  revalidatePath("/messages"); redirect(inbox(conversation.id));
}

export async function sendMessage(form: FormData) {
  const user = await requireUser();
  const conversationId = value(form, "conversationId");
  const body = value(form, "body");
  const postId = value(form, "postId");
  const replyToId = value(form, "replyToId");
  const file = form.get("image");
  const conversation = await getConversationForUser(conversationId, user.id);
  if (!conversation) redirect("/messages");
  const recipientId = conversation.userAId === user.id ? conversation.userBId : conversation.userAId;
  if (await isBlocked(user.id, recipientId)) redirect(`${inbox(conversationId)}&error=${encodeURIComponent("ส่งข้อความไม่ได้ เนื่องจากมีการบล็อกผู้ใช้นี้")}`);
  const image = file instanceof File && file.size > 0 ? file : null;
  if (body.length > 2000) redirect(`${inbox(conversationId)}&error=${encodeURIComponent("ข้อความยาวเกิน 2,000 ตัวอักษร")}`);
  if (image && (image.size > MAX_IMAGE_BYTES || !new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]).has(image.type))) {
    redirect(`${inbox(conversationId)}&error=${encodeURIComponent("รองรับรูป JPEG, PNG, WebP หรือ GIF ขนาดไม่เกิน 8 MB")}`);
  }
  if (!body && !image && !postId) redirect(inbox(conversationId));
  let imageUrl: string | undefined;
  if (image) {
    const extension = image.type === "image/jpeg" ? "jpg" : image.type.split("/")[1];
    const filename = `message-${randomUUID()}.${extension}`;
    const directory = path.join(process.cwd(), "public", "uploads");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, filename), Buffer.from(await image.arrayBuffer()));
    imageUrl = `/uploads/${filename}`;
  }
  if (postId) {
    const post = await db.post.findUnique({ where: { id: postId }, select: { id: true } });
    if (!post) redirect(`${inbox(conversationId)}&error=${encodeURIComponent("ไม่พบโพสต์ที่แชร์")}`);
  }
  if (replyToId) {
    const reply = await db.message.findFirst({ where: { id: replyToId, conversationId }, select: { id: true } });
    if (!reply) redirect(inbox(conversationId));
  }
  const kind = postId ? "POST" : image ? "IMAGE" : "TEXT";
  await db.$transaction(async tx => {
    await tx.message.create({ data: { conversationId, senderId: user.id, kind, body, imageUrl, postId: postId || null, replyToId: replyToId || null } });
    await tx.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
    await tx.conversationParticipant.updateMany({ where: { conversationId, userId: user.id }, data: { lastReadAt: new Date(), archivedAt: null } });
    await tx.conversationParticipant.updateMany({ where: { conversationId, userId: recipientId }, data: { archivedAt: null } });
  });
  revalidatePath("/messages");
  redirect(inbox(conversationId));
}

export async function editMessage(form: FormData) {
  const user = await requireUser();
  const id = value(form, "messageId"), body = value(form, "body");
  if (!body || body.length > 2000) redirect("/messages?error=ข้อความไม่ถูกต้อง");
  const message = await db.message.findFirst({ where: { id, senderId: user.id, kind: "TEXT", deletedAt: null }, select: { conversationId: true } });
  if (!message) redirect("/messages");
  await db.message.update({ where: { id }, data: { body, editedAt: new Date() } });
  revalidatePath("/messages"); redirect(inbox(message.conversationId));
}

export async function deleteMessage(form: FormData) {
  const user = await requireUser();
  const id = value(form, "messageId");
  const message = await db.message.findFirst({ where: { id, senderId: user.id, deletedAt: null }, select: { conversationId: true } });
  if (!message) redirect("/messages");
  await db.message.update({ where: { id }, data: { body: "", imageUrl: null, postId: null, deletedAt: new Date() } });
  revalidatePath("/messages"); redirect(inbox(message.conversationId));
}

export async function archiveConversation(form: FormData) {
  const user = await requireUser();
  const id = value(form, "conversationId");
  await db.conversationParticipant.updateMany({ where: { conversationId: id, userId: user.id }, data: { archivedAt: new Date() } });
  revalidatePath("/messages"); redirect("/messages");
}

export async function toggleMuteConversation(form: FormData) {
  const user = await requireUser();
  const id = value(form, "conversationId");
  const state = await db.conversationParticipant.findFirst({ where: { conversationId: id, userId: user.id } });
  if (!state) redirect("/messages");
  await db.conversationParticipant.update({ where: { id: state.id }, data: { mutedUntil: state.mutedUntil && state.mutedUntil > new Date() ? null : new Date("2099-01-01") } });
  revalidatePath("/messages"); redirect(inbox(id));
}

export async function reportMessage(form: FormData) {
  const user = await requireUser();
  const id = value(form, "messageId"), reason = value(form, "reason").slice(0, 500) || "เนื้อหาไม่เหมาะสม";
  const message = await db.message.findFirst({ where: { id, conversation: { states: { some: { userId: user.id } } }, senderId: { not: user.id }, deletedAt: null }, select: { senderId: true, conversationId: true } });
  if (!message) redirect("/messages");
  await db.messageReport.upsert({ where: { messageId_reporterId: { messageId: id, reporterId: user.id } }, create: { messageId: id, reporterId: user.id, reportedUserId: message.senderId, reason }, update: { reason } });
  revalidatePath("/messages"); redirect(`${inbox(message.conversationId)}&reported=1`);
}

export async function toggleBlockUser(form: FormData) {
  const user = await requireUser();
  const targetId = value(form, "userId"), conversationId = value(form, "conversationId");
  if (!targetId || targetId === user.id) redirect("/messages");
  const existing = await db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: user.id, blockedId: targetId } } });
  if (existing) await db.userBlock.delete({ where: { id: existing.id } });
  else await db.userBlock.create({ data: { blockerId: user.id, blockedId: targetId } });
  revalidatePath("/messages"); redirect(inbox(conversationId));
}

export async function toggleMessageReaction(form: FormData) {
  const user = await requireUser();
  const messageId = value(form, "messageId"), emoji = value(form, "emoji");
  const allowed = new Set(["👍", "❤️", "😂", "😮", "😢"]);
  const message = await db.message.findFirst({ where: { id: messageId, conversation: { states: { some: { userId: user.id } } }, deletedAt: null }, select: { conversationId: true } });
  if (!message || !allowed.has(emoji)) redirect("/messages");
  const existing = await db.messageReaction.findUnique({ where: { messageId_userId_emoji: { messageId, userId: user.id, emoji } } });
  if (existing) await db.messageReaction.delete({ where: { id: existing.id } });
  else await db.messageReaction.create({ data: { messageId, userId: user.id, emoji } });
  revalidatePath("/messages"); redirect(inbox(message.conversationId));
}
