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
