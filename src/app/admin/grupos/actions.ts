"use server";

import { adminDb, bool, done, doneTo, intOrNull, oneOf, str, strOrNull } from "../_lib/server";
import { localInputToISO } from "@/lib/format";

function payload(fd: FormData) {
  if (!str(fd, "name")) throw new Error("El nombre es obligatorio.");
  return {
    code: strOrNull(fd, "code"),
    name: str(fd, "name"),
    description: strOrNull(fd, "description"),
    modality: oneOf(fd, "modality", ["virtual", "presencial"] as const),
    coach: strOrNull(fd, "coach"),
    starts_on: strOrNull(fd, "starts_on"),
    capacity: intOrNull(fd, "capacity"),
    min_to_confirm: intOrNull(fd, "min_to_confirm"),
    enrollment_open: bool(fd, "enrollment_open"),
    is_active: bool(fd, "is_active"),
  };
}

export async function createGroup(fd: FormData) {
  const { db, user } = await adminDb();
  const { data, error } = await db.from("groups").insert({ ...payload(fd), created_by: user.id }).select("id").single();
  doneTo(error, `/admin/grupos/${data?.id ?? ""}`);
}

export async function updateGroup(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("groups").update(payload(fd)).eq("id", str(fd, "id"));
  done(error);
}

export async function addMember(fd: FormData) {
  const { db } = await adminDb();
  const userId = str(fd, "user_id");
  if (!userId) throw new Error("Elige un cliente.");
  const { error } = await db.from("group_members").insert({ group_id: str(fd, "group_id"), user_id: userId });
  done(error);
}

export async function removeMember(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("group_members").delete().eq("group_id", str(fd, "group_id")).eq("user_id", str(fd, "user_id"));
  done(error);
}

/* ───────── polls (food voting per group; winning adds nothing to the food list) ───────── */
export async function createPoll(fd: FormData) {
  const { db, user } = await adminDb();
  const groupId = str(fd, "group_id");
  const question = str(fd, "question");
  const options = [...new Set(str(fd, "options").split(/\r?\n/).map((o) => o.trim()).filter(Boolean))];
  if (!question) throw new Error("Escribe la pregunta.");
  if (options.length < 2) throw new Error("La encuesta necesita al menos 2 opciones (una por línea).");
  if (options.length > 10) throw new Error("Máximo 10 opciones.");
  if (options.some((o) => o.length > 120)) throw new Error("Cada opción puede tener hasta 120 caracteres.");
  const closes = str(fd, "closes_at");
  const { data, error } = await db.from("polls")
    .insert({ group_id: groupId, question: question.slice(0, 200), closes_at: closes ? localInputToISO(closes) : null, created_by: user.id })
    .select("id").single();
  if (error) throw new Error(error.message);
  const { error: e } = await db.from("poll_options").insert(options.map((label, i) => ({ poll_id: data.id, label, sort_order: i })));
  if (e) {
    await db.from("polls").delete().eq("id", data.id);
    throw new Error(e.message);
  }
  done(null);
}

export async function setPollClosed(fd: FormData) {
  const { db } = await adminDb();
  const closed = str(fd, "closed") === "1";
  const { error } = await db.from("polls").update(closed ? { is_closed: true } : { is_closed: false, closes_at: null }).eq("id", str(fd, "id"));
  done(error);
}

export async function deletePoll(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("polls").delete().eq("id", str(fd, "id"));
  done(error);
}
