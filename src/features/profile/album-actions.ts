"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/src/lib/db";
import { requireUser } from "@/src/lib/auth";

const albumRoute = (handle: string, query = "") => `/u/${handle}?tab=albums${query ? `&${query}` : ""}`;

export async function createAlbum(form: FormData) {
  const user = await requireUser();
  const handle = user.profile?.handle;
  const name = String(form.get("name") ?? "").trim();
  if (!handle) redirect("/");
  if (name.length < 1 || name.length > 60) redirect(albumRoute(handle, `error=${encodeURIComponent("ชื่ออัลบั้มต้องมี 1–60 ตัวอักษร")}`));
  await db.album.create({ data: { ownerId: user.id, name } });
  revalidatePath(`/u/${handle}`);
  redirect(albumRoute(handle, "saved=created"));
}

export async function addPostsToAlbum(form: FormData) {
  const user = await requireUser();
  const handle = user.profile?.handle;
  const albumId = String(form.get("albumId") ?? "");
  const postIds = [...new Set(form.getAll("postId").map(String).filter(Boolean))];
  if (!handle) redirect("/");
  const album = await db.album.findFirst({ where: { id: albumId, ownerId: user.id }, select: { id: true } });
  if (!album) redirect(albumRoute(handle, `error=${encodeURIComponent("ไม่พบอัลบั้ม")}`));
  if (!postIds.length) redirect(albumRoute(handle, `error=${encodeURIComponent("เลือกโพสต์หรือวิดีโอที่ต้องการเพิ่มก่อน")}`));
  const ownedPosts = await db.post.findMany({ where: { id: { in: postIds }, authorId: user.id }, select: { id: true } });
  if (ownedPosts.length !== postIds.length) redirect(albumRoute(handle, `error=${encodeURIComponent("เลือกได้เฉพาะเนื้อหาของคุณเอง")}`));
  await db.$transaction(async tx => {
    const current = await tx.albumItem.aggregate({ where: { albumId }, _max: { sortOrder: true } });
    await tx.albumItem.createMany({ data: postIds.map((postId, index) => ({ albumId, postId, sortOrder: (current._max.sortOrder ?? -1) + index + 1 })), skipDuplicates: true });
  });
  revalidatePath(`/u/${handle}`);
  redirect(albumRoute(handle, "saved=added"));
}

export async function removePostFromAlbum(form: FormData) {
  const user = await requireUser();
  const handle = user.profile?.handle;
  const itemId = String(form.get("albumItemId") ?? "");
  if (!handle) redirect("/");
  await db.albumItem.deleteMany({ where: { id: itemId, album: { ownerId: user.id } } });
  revalidatePath(`/u/${handle}`);
  redirect(albumRoute(handle, "saved=removed"));
}

export async function deleteAlbum(form: FormData) {
  const user = await requireUser();
  const handle = user.profile?.handle;
  const albumId = String(form.get("albumId") ?? "");
  if (!handle) redirect("/");
  await db.album.deleteMany({ where: { id: albumId, ownerId: user.id } });
  revalidatePath(`/u/${handle}`);
  redirect(albumRoute(handle, "saved=deleted"));
}
