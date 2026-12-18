"use server";

import { adminDb, bool, done, intOrNull, oneOf, str, strOrNull } from "../_lib/server";

export async function savePersona(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("personas").update({
    display_name: str(fd, "display_name"),
    base_prompt: str(fd, "base_prompt"),
    is_active: bool(fd, "is_active"),
  }).eq("id", str(fd, "id"));
  done(error);
}

export async function saveRecipePrompt(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("ai_prompts").upsert({ key: "recipe", prompt: str(fd, "recipe_prompt"), updated_at: new Date().toISOString() });
  done(error);
}

export async function saveExample(fd: FormData) {
  const { db } = await adminDb();
  if (!str(fd, "title")) throw new Error("Ponle un título al ejemplo.");
  let imagePath = strOrNull(fd, "image_path");
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith("image/")) throw new Error("La captura debe ser una imagen.");
    imagePath = `${str(fd, "persona_id")}/${crypto.randomUUID()}-${file.name.normalize("NFD").replace(/[^\w.-]+/g, "_")}`;
    const { error: upErr } = await db.storage.from("personas").upload(imagePath, file, { contentType: file.type });
    if (upErr) throw new Error(`No se pudo subir la captura: ${upErr.message}`);
  }
  const row = {
    persona_id: str(fd, "persona_id"),
    title: str(fd, "title"),
    content: str(fd, "content"),
    image_path: imagePath,
    sort_order: intOrNull(fd, "sort_order") ?? 0,
  };
  if (!row.content && !row.image_path) throw new Error("Pega la conversación o sube una captura.");
  const id = str(fd, "id");
  // Any edit sends the example back to review so nothing unapproved reaches the AI.
  const { error } = id
    ? await db.from("persona_examples").update({ ...row, status: "pending" }).eq("id", id)
    : await db.from("persona_examples").insert({ ...row, status: "pending" });
  done(error);
}

export async function setExampleStatus(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("persona_examples")
    .update({ status: oneOf(fd, "status", ["approved", "rejected", "pending"] as const) }).eq("id", str(fd, "id"));
  done(error);
}

export async function deleteExample(fd: FormData) {
  const { db } = await adminDb();
  const { data } = await db.from("persona_examples").select("image_path").eq("id", str(fd, "id")).single();
  const { error } = await db.from("persona_examples").delete().eq("id", str(fd, "id"));
  if (!error && data?.image_path) await db.storage.from("personas").remove([data.image_path]);
  done(error);
}
