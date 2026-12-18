"use server";

import { adminDb, done, doneTo, intOrNull, numOrNull, oneOf, str, strOrNull } from "../_lib/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Creates the auth user by email invitation; the DB trigger creates the profile. */
export async function inviteClient(fd: FormData) {
  await adminDb(); // verifies admin before using the service-role client
  const email = str(fd, "email").toLowerCase();
  const fullName = str(fd, "full_name");
  if (!email) throw new Error("El correo es obligatorio.");
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo: `${(process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "")}/auth/confirm?next=/nueva-contrasena`,
  });
  if (error) throw new Error(error.message);
  const planType = str(fd, "plan_type");
  if (planType) {
    const { error: e2 } = await admin.from("profiles").update({ plan_type: planType }).eq("id", data.user.id);
    if (e2) throw new Error(e2.message);
  }
  doneTo(null, `/admin/clientes/${data.user.id}`);
}

export async function updateProfile(fd: FormData) {
  const { db, user } = await adminDb();
  const id = str(fd, "id");
  const role = oneOf(fd, "role", ["admin", "user"] as const);
  if (id === user.id && role !== "admin") throw new Error("No puedes quitarte tu propio rol de admin.");
  const planType = str(fd, "plan_type");
  const { error } = await db.from("profiles").update({
    full_name: str(fd, "full_name"),
    phone: strOrNull(fd, "phone"),
    height_cm: numOrNull(fd, "height_cm"),
    birth_date: strOrNull(fd, "birth_date"),
    current_status: strOrNull(fd, "current_status"),
    plan_type: planType === "GROUP" || planType === "INDIVIDUAL" ? planType : null,
    start_date: strOrNull(fd, "start_date"),
    review_date: strOrNull(fd, "review_date"),
    ai_daily_limit: intOrNull(fd, "ai_daily_limit"),
    manual_access_until: strOrNull(fd, "manual_access_until"),
    role,
  }).eq("id", id);
  done(error);
}

/** Soft delete only: the user loses access, every row of their data is kept. */
export async function setActive(fd: FormData) {
  const { db, user } = await adminDb();
  const id = str(fd, "id");
  const active = str(fd, "active") === "true";
  if (id === user.id && !active) throw new Error("No puedes desactivarte a ti mismo.");
  const { error } = await db.from("profiles")
    .update({ is_active: active, deactivated_at: active ? null : new Date().toISOString() }).eq("id", id);
  done(error);
}

export async function addInbody(fd: FormData) {
  const { db, user } = await adminDb();
  const measuredAt = str(fd, "measured_at");
  if (!measuredAt) throw new Error("La fecha de la medición es obligatoria.");
  const { error } = await db.from("inbody_entries").insert({
    user_id: str(fd, "user_id"),
    measured_at: measuredAt,
    weight_kg: numOrNull(fd, "weight_kg"),
    body_fat_pct: numOrNull(fd, "body_fat_pct"),
    skeletal_muscle_kg: numOrNull(fd, "skeletal_muscle_kg"),
    visceral_fat: numOrNull(fd, "visceral_fat"),
    body_water_pct: numOrNull(fd, "body_water_pct"),
    interpretation: strOrNull(fd, "interpretation"),
    created_by: user.id,
  });
  done(error);
}

export async function updateInterpretation(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("inbody_entries").update({ interpretation: strOrNull(fd, "interpretation") }).eq("id", str(fd, "id"));
  done(error);
}

export async function deleteInbody(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("inbody_entries").delete().eq("id", str(fd, "id"));
  done(error);
}

export async function adjustPoints(fd: FormData) {
  const { db, user } = await adminDb();
  const delta = intOrNull(fd, "delta");
  if (!delta) throw new Error("Escribe los puntos (positivos o negativos).");
  const { error } = await db.from("points_ledger").insert({
    user_id: str(fd, "user_id"), delta, reason: str(fd, "reason") || "Ajuste manual", created_by: user.id,
  });
  done(error);
}
