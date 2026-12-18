import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isPreviewMode, PREVIEW_CLIENT_ID } from "@/lib/supabase/preview";

export type ClientUser = {
  id: string;
  fullName: string;
  email: string | null;
  role: "admin" | "user";
  planType: "GROUP" | "INDIVIDUAL" | null;
};

/**
 * Every client-app read/write goes through here: signed in, active, with access (has_access()).
 * Queries always filter by the user's own id too, so an admin opening the app sees their own (empty) data.
 */
export const clientDb = cache(async () => {
  await connection();
  const db = await createClient();

  if (isPreviewMode()) {
    const { data: p } = await db.from("profiles").select("*").eq("id", PREVIEW_CLIENT_ID).single();
    const user: ClientUser = { id: PREVIEW_CLIENT_ID, fullName: p?.full_name ?? "Cliente", email: p?.email ?? null, role: "user", planType: p?.plan_type ?? null };
    return { db, user };
  }

  const current = await getCurrentUser();
  if (!current) redirect("/login?next=/inicio");
  if (!current.isActive) redirect("/sin-acceso");
  const { data: ok, error } = await db.rpc("has_access");
  if (error) throw new Error(error.message);
  if (!ok) redirect("/sin-acceso");

  const { data: p } = await db.from("profiles").select("plan_type").eq("id", current.id).single();
  const user: ClientUser = { id: current.id, fullName: current.fullName, email: current.email, role: current.role, planType: p?.plan_type ?? null };
  return { db, user };
});

/** Ids of the groups the user belongs to. */
export async function myGroupIds(db: Awaited<ReturnType<typeof clientDb>>["db"], userId: string) {
  const { data, error } = await db.from("group_members").select("group_id").eq("user_id", userId);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: { group_id: string }) => r.group_id);
}

/** Level for a points total: the highest level whose minimum is reached. */
export function levelFor(points: number, levels: { id: string; name: string; min_points: number }[]) {
  const sorted = [...levels].sort((a, b) => a.min_points - b.min_points);
  const current = [...sorted].reverse().find((l) => points >= l.min_points) ?? null;
  const next = sorted.find((l) => l.min_points > points) ?? null;
  return { current, next };
}
