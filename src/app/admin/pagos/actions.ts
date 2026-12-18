"use server";

import { adminDb, bool, done, doneTo, intOrNull, numOrNull, oneOf, str, strOrNull } from "../_lib/server";

/** Manual (transfer/cash) payment registered by the admin. Card payments come from the Stripe webhook. */
export async function createManualPayment(fd: FormData) {
  const { db, user } = await adminDb();
  const userId = str(fd, "user_id");
  const planId = strOrNull(fd, "plan_id");
  if (!userId) throw new Error("Elige un cliente.");
  let amount = numOrNull(fd, "amount_mxn");
  if (amount === null && planId) {
    const { data } = await db.from("plans").select("amount_mxn").eq("id", planId).single();
    amount = data?.amount_mxn != null ? Number(data.amount_mxn) : null;
  }
  if (amount === null) throw new Error("Escribe el monto o elige un plan con precio.");
  const paid = str(fd, "status") === "paid";
  const { error } = await db.from("payments").insert({
    user_id: userId,
    plan_id: planId,
    group_id: strOrNull(fd, "group_id"),
    amount_mxn: amount,
    method: oneOf(fd, "method", ["transfer", "cash"] as const),
    status: paid ? "paid" : "pending",
    access_until: strOrNull(fd, "access_until"),
    reference: strOrNull(fd, "reference"),
    note: strOrNull(fd, "note"),
    confirmed_by: paid ? user.id : null,
    confirmed_at: paid ? new Date().toISOString() : null,
  });
  doneTo(error, "/admin/pagos");
}

export async function confirmPayment(fd: FormData) {
  const { db, user } = await adminDb();
  const { error } = await db.from("payments")
    .update({ status: "paid", confirmed_by: user.id, confirmed_at: new Date().toISOString(), access_until: strOrNull(fd, "access_until") })
    .eq("id", str(fd, "id")).in("method", ["transfer", "cash"]).eq("status", "pending");
  done(error);
}

export async function rejectPayment(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("payments").update({ status: "failed" })
    .eq("id", str(fd, "id")).in("method", ["transfer", "cash"]).eq("status", "pending");
  done(error);
}

export async function savePlan(fd: FormData) {
  const { db } = await adminDb();
  if (!str(fd, "name")) throw new Error("El nombre del plan es obligatorio.");
  const planType = str(fd, "plan_type");
  const row = {
    name: str(fd, "name"),
    description: strOrNull(fd, "description"),
    plan_type: planType === "GROUP" || planType === "INDIVIDUAL" ? planType : null,
    amount_mxn: numOrNull(fd, "amount_mxn"),
    interval: oneOf(fd, "interval", ["one_time", "month"] as const),
    stripe_price_id: strOrNull(fd, "stripe_price_id"),
    is_active: bool(fd, "is_active"),
    sort_order: intOrNull(fd, "sort_order") ?? 0,
  };
  const id = str(fd, "id");
  const { error } = id ? await db.from("plans").update(row).eq("id", id) : await db.from("plans").insert(row);
  done(error);
}
