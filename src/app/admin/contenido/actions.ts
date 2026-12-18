"use server";

import { adminDb, bool, done, doneTo, intOrNull, oneOf, str, strOrNull } from "../_lib/server";
import { validateRecipe, type FoodRow, type RuleRow } from "@/lib/food/validate";

/* ───────── recipes ───────── */
const steps = (fd: FormData) => str(fd, "steps").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

export async function createRecipe(fd: FormData) {
  const { db, user } = await adminDb();
  if (!str(fd, "title")) throw new Error("El título es obligatorio.");
  const { data, error } = await db.from("recipes").insert({
    title: str(fd, "title"),
    day_type: oneOf(fd, "day_type", ["A", "B"] as const),
    kind: strOrNull(fd, "kind"),
    status: "draft",
    source: "admin",
    author_id: user.id,
  }).select("id").single();
  doneTo(error, `/admin/contenido/recetas/${data?.id ?? ""}`);
}

export async function updateRecipe(fd: FormData) {
  const { db } = await adminDb();
  const kind = str(fd, "kind");
  const { error } = await db.from("recipes").update({
    title: str(fd, "title"),
    kind: kind === "dulce" || kind === "salado" ? kind : null,
    description: strOrNull(fd, "description"),
    prep_minutes: intOrNull(fd, "prep_minutes"),
    steps: steps(fd),
    featured_on: strOrNull(fd, "featured_on"),
  }).eq("id", str(fd, "id"));
  done(error);
}

export async function addIngredient(fd: FormData) {
  const { db } = await adminDb();
  const recipeId = str(fd, "recipe_id");
  const foodId = str(fd, "food_id");
  if (!foodId) throw new Error("Elige un alimento de la lista.");
  const [{ data: recipe }, { data: food }] = await Promise.all([
    db.from("recipes").select("day_type").eq("id", recipeId).single(),
    db.from("foods").select("day_type, section, is_active").eq("id", foodId).single(),
  ]);
  if (!recipe || !food || food.day_type !== recipe.day_type || food.section === "dont" || !food.is_active) {
    throw new Error("Ese alimento no está permitido en el día de esta receta.");
  }
  const { count } = await db.from("recipe_ingredients").select("id", { count: "exact", head: true }).eq("recipe_id", recipeId);
  const { error } = await db.from("recipe_ingredients").insert({
    recipe_id: recipeId, food_id: foodId, quantity_text: strOrNull(fd, "quantity_text"), sort_order: count ?? 0,
  });
  done(error);
}

export async function removeIngredient(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("recipe_ingredients").delete().eq("id", str(fd, "id"));
  done(error);
}

/** Publishing (or approving a community recipe) always re-validates against the food list. */
export async function setRecipeStatus(fd: FormData) {
  const { db } = await adminDb();
  const id = str(fd, "id");
  const status = oneOf(fd, "status", ["draft", "published", "rejected"] as const);
  let validation = null;
  if (status === "published") {
    const [{ data: r }, { data: ings }, { data: foods }, { data: rules }] = await Promise.all([
      db.from("recipes").select("title, description, steps, day_type").eq("id", id).single(),
      db.from("recipe_ingredients").select("food_id, quantity_text").eq("recipe_id", id),
      db.from("foods").select("id, day_type, section, name, is_active"),
      db.from("food_rules").select("day_type, kind, term, message_es, is_active"),
    ]);
    if (!r) throw new Error("Receta no encontrada.");
    const text = [r.title, r.description ?? "", ...((r.steps as string[]) ?? []), ...(ings ?? []).map((i) => i.quantity_text ?? "")].join("\n");
    const violations = validateRecipe({
      day: r.day_type, ingredientFoodIds: (ings ?? []).map((i) => i.food_id), text,
      foods: (foods ?? []) as FoodRow[], rules: (rules ?? []) as RuleRow[],
    });
    if (violations.length) throw new Error(`No se puede publicar: ${violations.map((v) => v.message).join(" · ")}`);
    validation = { ok: true, checked_at: new Date().toISOString() };
  }
  const { error } = await db.from("recipes").update({ status, ...(validation ? { validation } : {}) }).eq("id", id);
  done(error);
}

export async function deleteRecipe(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("recipes").delete().eq("id", str(fd, "id"));
  doneTo(error, "/admin/contenido");
}

/* ───────── challenges ───────── */
export async function saveChallenge(fd: FormData) {
  const { db } = await adminDb();
  if (!str(fd, "title")) throw new Error("El título es obligatorio.");
  const row = {
    title: str(fd, "title"),
    description: strOrNull(fd, "description"),
    points: intOrNull(fd, "points") ?? 0,
    goal: intOrNull(fd, "goal") ?? 1,
    week_start: strOrNull(fd, "week_start"),
    week_end: strOrNull(fd, "week_end"),
    is_active: bool(fd, "is_active"),
  };
  const id = str(fd, "id");
  const { error } = id ? await db.from("challenges").update(row).eq("id", id) : await db.from("challenges").insert(row);
  done(error);
}

export async function reviewCompletion(fd: FormData) {
  const { db, user } = await adminDb();
  const id = str(fd, "id");
  const status = oneOf(fd, "status", ["approved", "rejected"] as const);
  const { data: c, error } = await db.from("challenge_completions")
    .update({ status, reviewed_by: user.id }).eq("id", id).eq("status", "pending")
    .select("user_id, challenge_id, challenges(title, points)").single();
  if (error) throw new Error(error.message);
  if (status === "approved" && c) {
    const ch = c.challenges as unknown as { title: string; points: number };
    const { error: e2 } = await db.from("points_ledger").insert({
      user_id: c.user_id, delta: ch.points, reason: `Reto: ${ch.title}`, ref_table: "challenge_completions", ref_id: id, created_by: user.id,
    });
    if (e2) throw new Error(e2.message);
  }
  done(null);
}

/* ───────── rewards ───────── */
export async function saveReward(fd: FormData) {
  const { db } = await adminDb();
  if (!str(fd, "title")) throw new Error("El título es obligatorio.");
  const row = {
    title: str(fd, "title"),
    description: strOrNull(fd, "description"),
    emoji: strOrNull(fd, "emoji"),
    unlock_level_id: strOrNull(fd, "unlock_level_id"),
    points_cost: intOrNull(fd, "points_cost"),
    stock: intOrNull(fd, "stock"),
    is_active: bool(fd, "is_active"),
    sort_order: intOrNull(fd, "sort_order") ?? 0,
  };
  const id = str(fd, "id");
  const { error } = id ? await db.from("rewards").update(row).eq("id", id) : await db.from("rewards").insert(row);
  done(error);
}

/* ───────── materials ───────── */
export async function saveMaterial(fd: FormData) {
  const { db } = await adminDb();
  if (!str(fd, "title")) throw new Error("El título es obligatorio.");
  const audience = oneOf(fd, "audience", ["all", "plan", "group"] as const);
  const planType = str(fd, "plan_type");
  let filePath = strOrNull(fd, "file_path");
  const file = fd.get("file");
  if (file instanceof File && file.size > 0) {
    const safe = file.name.normalize("NFD").replace(/[^\w.-]+/g, "_");
    filePath = `${crypto.randomUUID()}/${safe}`;
    const { error: upErr } = await db.storage.from("materials").upload(filePath, file, { contentType: file.type || undefined });
    if (upErr) throw new Error(`No se pudo subir el archivo: ${upErr.message}`);
  }
  const row = {
    title: str(fd, "title"),
    description: strOrNull(fd, "description"),
    kind: str(fd, "kind") || "PDF",
    url: strOrNull(fd, "url"),
    file_path: filePath,
    audience,
    plan_type: audience === "plan" && (planType === "GROUP" || planType === "INDIVIDUAL") ? planType : null,
    group_id: audience === "group" ? strOrNull(fd, "group_id") : null,
    is_published: bool(fd, "is_published"),
  };
  if (audience === "group" && !row.group_id) throw new Error("Elige el grupo.");
  const id = str(fd, "id");
  const { error } = id ? await db.from("materials").update(row).eq("id", id) : await db.from("materials").insert(row);
  done(error);
}
