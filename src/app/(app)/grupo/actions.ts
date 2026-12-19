"use server";

import { refresh } from "next/cache";
import { clientDb, myGroupIds } from "../_lib/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validatePost, type Day, type FoodRow, type RuleRow } from "@/lib/food/validate";

export type WallState = { error?: string; ok?: number };

const MAX_BODY = 1000;
const MAX_PHOTO = 5 * 1024 * 1024; // the browser shrinks photos before sending; this is the hard cap
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function memberOf(groupId: string) {
  const { db, user } = await clientDb();
  if (!groupId || !(await myGroupIds(db, user.id)).includes(groupId)) throw new Error("No perteneces a este grupo.");
  return { db, user };
}

/**
 * New wall post. "Qué comí" is picked from the official list of the chosen day; the post is blocked if
 * the foods or the text break the rules (decision 2026-12-18). Rules are read with the service key:
 * clients have no read access to food_rules (PERMISSIONS.md).
 */
export async function createPost(_prev: WallState, fd: FormData): Promise<WallState> {
  const groupId = String(fd.get("group_id") ?? "");
  const dayRaw = String(fd.get("day") ?? "");
  const foodIds = [...new Set(fd.getAll("food").map(String).filter(Boolean))];
  const body = String(fd.get("body") ?? "").trim();
  const photo = fd.get("photo");
  const file = photo instanceof File && photo.size > 0 ? photo : null;

  if (body.length > MAX_BODY) return { error: `El texto puede tener hasta ${MAX_BODY} caracteres.` };
  if (!body && !foodIds.length && !file) return { error: "Escribe algo, elige lo que comiste o sube una foto." };
  if (dayRaw && dayRaw !== "A" && dayRaw !== "B") return { error: "Día inválido." };
  const day = (dayRaw || null) as Day | null;
  if (foodIds.length && !day) return { error: "Elige si fue Día A o Día B." };
  if (file && !PHOTO_TYPES[file.type]) return { error: "La foto debe ser JPG, PNG o WEBP." };
  if (file && file.size > MAX_PHOTO) return { error: "La foto pesa demasiado (máximo 5 MB)." };

  const { db, user } = await memberOf(groupId);

  let foods: FoodRow[] = [];
  if (day) {
    let rules: RuleRow[];
    try {
      const svc = createAdminClient();
      const [f, r] = await Promise.all([
        svc.from("foods").select("id, day_type, section, name, is_active"),
        svc.from("food_rules").select("day_type, kind, term, message_es, is_active"),
      ]);
      const err = f.error ?? r.error;
      if (err) throw new Error(err.message);
      foods = (f.data ?? []) as FoodRow[];
      rules = (r.data ?? []) as RuleRow[];
    } catch (e) {
      console.error("wall: food rules", e);
      return { error: "No pudimos revisar tu comida contra la lista. Intenta más tarde." };
    }
    const violations = validatePost({ day, foodIds, text: body, foods, rules });
    if (violations.length) return { error: `No se puede publicar: ${violations.map((v) => v.message).join(" ")}` };
  }

  const ateText = foodIds.map((id) => foods.find((f) => f.id === id)!.name).join(", ") || null;
  const { data: post, error } = await db.from("posts")
    .insert({ group_id: groupId, author_id: user.id, body: body || null, ate_text: ateText, day_type: day })
    .select("id").single();
  if (error) return { error: error.message };

  if (foodIds.length) {
    const { error: e } = await db.from("post_foods").insert(foodIds.map((food_id) => ({ post_id: post.id, food_id })));
    if (e) return await undo(post.id, e.message);
  }

  if (file) {
    const path = `${groupId}/${post.id}.${PHOTO_TYPES[file.type]}`;
    const up = await db.storage.from("wall").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) return await undo(post.id, `No se pudo subir la foto: ${up.error.message}`);
    const { error: e } = await db.from("post_media").insert({ post_id: post.id, storage_path: path });
    if (e) return await undo(post.id, e.message);
  }

  refresh();
  return { ok: Date.now() };

  // A half-saved post (no foods or photo) is hidden again so the author can retry.
  async function undo(postId: string, message: string): Promise<WallState> {
    await db.from("posts").update({ deleted_at: new Date().toISOString() }).eq("id", postId).eq("author_id", user.id);
    return { error: message };
  }
}

/** Soft delete of the author's own post (users are never hard-deleted, and neither is their content). */
export async function deletePost(fd: FormData) {
  const { db, user } = await clientDb();
  const { error } = await db.from("posts").update({ deleted_at: new Date().toISOString() })
    .eq("id", String(fd.get("post_id") ?? "")).eq("author_id", user.id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function addComment(_prev: WallState, fd: FormData): Promise<WallState> {
  const postId = String(fd.get("post_id") ?? "");
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return { error: "Escribe un comentario." };
  if (body.length > MAX_BODY) return { error: `El comentario puede tener hasta ${MAX_BODY} caracteres.` };
  const { db, user } = await clientDb();
  const { error } = await db.from("comments").insert({ post_id: postId, author_id: user.id, body });
  if (error) return { error: error.message };
  refresh();
  return { ok: Date.now() };
}

export async function deleteComment(fd: FormData) {
  const { db, user } = await clientDb();
  const { error } = await db.from("comments").update({ deleted_at: new Date().toISOString() })
    .eq("id", String(fd.get("comment_id") ?? "")).eq("author_id", user.id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function reportPost(_prev: WallState, fd: FormData): Promise<WallState> {
  const postId = String(fd.get("post_id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300) || null;
  const { db, user } = await clientDb();
  const { error } = await db.from("post_reports").insert({ post_id: postId, reporter_id: user.id, reason });
  if (error?.code === "23505") return { error: "Ya habías reportado esta publicación." };
  if (error) return { error: "No se pudo enviar el reporte." };
  return { ok: Date.now() };
}

/** One vote per member per poll; voting again changes it (RLS: member, poll open, option of that poll). */
export async function vote(fd: FormData) {
  const { db, user } = await clientDb();
  const pollId = String(fd.get("poll_id") ?? "");
  const optionId = String(fd.get("option_id") ?? "");
  const { error } = await db.from("poll_votes").upsert({ poll_id: pollId, user_id: user.id, option_id: optionId, created_at: new Date().toISOString() });
  if (error) throw new Error(error.code === "42501" ? "Esta encuesta ya cerró." : error.message);
  refresh();
}
