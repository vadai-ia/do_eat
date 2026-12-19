"use server";

import { refresh } from "next/cache";
import { clientDb } from "../_lib/server";

export type WeightState = { error?: string; ok?: number };

/** Client logs their own weight (no limit per day; decision 2026-12-18). */
export async function logWeight(_prev: WeightState, fd: FormData): Promise<WeightState> {
  const kg = Number(String(fd.get("weight_kg") ?? "").replace(",", "."));
  if (!Number.isFinite(kg) || kg < 20 || kg > 400) return { error: "Escribe tu peso en kg (entre 20 y 400)." };
  const { db, user } = await clientDb();
  const { error } = await db.from("weight_logs").insert({ user_id: user.id, weight_kg: Math.round(kg * 10) / 10 });
  if (error) return { error: error.message };
  refresh();
  return { ok: Date.now() };
}

export async function deleteWeight(fd: FormData) {
  const { db, user } = await clientDb();
  const { error } = await db.from("weight_logs").delete().eq("id", String(fd.get("id") ?? "")).eq("user_id", user.id);
  if (error) throw new Error(error.message);
  refresh();
}
