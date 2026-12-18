"use server";

import { adminDb, bool, done, oneOf, str, strOrNull } from "../_lib/server";

const SECTIONS = ["proteina", "verduras", "frutas", "desayuno", "colaciones", "comida", "cena", "do", "dont"] as const;

export async function addFood(fd: FormData) {
  const { db } = await adminDb();
  const name = str(fd, "name");
  if (!name) throw new Error("Escribe el alimento.");
  const day = oneOf(fd, "day_type", ["A", "B"] as const);
  const section = oneOf(fd, "section", SECTIONS);
  const { data: last } = await db.from("foods").select("sort_order, meal_hint").eq("day_type", day).eq("section", section)
    .order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await db.from("foods").insert({
    day_type: day, section, name, meal_hint: last?.meal_hint ?? null, sort_order: (last?.sort_order ?? -1) + 1,
  });
  done(error);
}

export async function updateFood(fd: FormData) {
  const { db } = await adminDb();
  const name = str(fd, "name");
  if (!name) throw new Error("El nombre no puede quedar vacío.");
  const { error } = await db.from("foods").update({ name, is_active: bool(fd, "is_active") }).eq("id", str(fd, "id"));
  done(error);
}

export async function updateNote(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("food_day_notes").update({ text: str(fd, "text") }).eq("id", str(fd, "id"));
  done(error);
}

export async function saveRule(fd: FormData) {
  const { db } = await adminDb();
  const day = str(fd, "day_type");
  const row = {
    day_type: day === "A" || day === "B" ? day : null,
    kind: oneOf(fd, "kind", ["forbidden_term", "quantity_limit"] as const),
    term: str(fd, "term").toLowerCase(),
    limit_text: strOrNull(fd, "limit_text"),
    message_es: str(fd, "message_es"),
    source: strOrNull(fd, "source"),
    is_active: bool(fd, "is_active"),
  };
  if (!row.term || !row.message_es) throw new Error("Término y mensaje son obligatorios.");
  const id = str(fd, "id");
  const { error } = id ? await db.from("food_rules").update(row).eq("id", id) : await db.from("food_rules").insert(row);
  done(error);
}
