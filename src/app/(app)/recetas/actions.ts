"use server";

import { refresh } from "next/cache";
import { clientDb } from "../_lib/server";

/** Adds or removes a recipe from the user's favorites (RLS: own rows, with access). */
export async function toggleFavorite(fd: FormData) {
  const { db, user } = await clientDb();
  const recipeId = String(fd.get("recipe_id") ?? "");
  if (!recipeId) throw new Error("Falta la receta.");
  const { error } = fd.get("on") === "1"
    ? await db.from("recipe_favorites").delete().eq("user_id", user.id).eq("recipe_id", recipeId)
    : await db.from("recipe_favorites").insert({ user_id: user.id, recipe_id: recipeId });
  if (error) throw new Error(error.message);
  refresh();
}

/* ───────── shopping list (built from the recipes the client picks; decision 2026-12-18) ───────── */
export async function toggleShopping(fd: FormData) {
  const { db, user } = await clientDb();
  const recipeId = String(fd.get("recipe_id") ?? "");
  if (!recipeId) throw new Error("Falta la receta.");
  const { error } = fd.get("on") === "1"
    ? await db.from("shopping_recipes").delete().eq("user_id", user.id).eq("recipe_id", recipeId)
    : await db.from("shopping_recipes").insert({ user_id: user.id, recipe_id: recipeId });
  if (error) throw new Error(error.message);
  refresh();
}

export async function toggleCheck(fd: FormData) {
  const { db, user } = await clientDb();
  const foodId = String(fd.get("food_id") ?? "");
  if (!foodId) throw new Error("Falta el alimento.");
  const { error } = fd.get("on") === "1"
    ? await db.from("shopping_checks").delete().eq("user_id", user.id).eq("food_id", foodId)
    : await db.from("shopping_checks").insert({ user_id: user.id, food_id: foodId });
  if (error && error.code !== "23505") throw new Error(error.message);
  refresh();
}

/** `what` = "checks" unchecks everything; "all" empties the list. */
export async function clearShopping(fd: FormData) {
  const { db, user } = await clientDb();
  const checks = await db.from("shopping_checks").delete().eq("user_id", user.id);
  if (checks.error) throw new Error(checks.error.message);
  if (fd.get("what") === "all") {
    const { error } = await db.from("shopping_recipes").delete().eq("user_id", user.id);
    if (error) throw new Error(error.message);
  }
  refresh();
}
