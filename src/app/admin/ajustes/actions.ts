"use server";

import { adminDb, bool, done, intOrNull, str } from "../_lib/server";

export async function saveSettings(fd: FormData) {
  const { db, user } = await adminDb();
  const n = (k: string) => {
    const v = intOrNull(fd, k);
    if (v === null || v < 0) throw new Error("Los valores deben ser números positivos.");
    return v;
  };
  const min = n("group_min_default");
  const max = n("group_max_default");
  if (min > max) throw new Error("El mínimo no puede ser mayor que el cupo máximo.");
  const { error } = await db.from("app_settings").update({
    ai_daily_limit_default: n("ai_daily_limit_default"),
    individual_menu_interval_days: n("individual_menu_interval_days"),
    bot_enabled: bool(fd, "bot_enabled"),
    group_min_default: min,
    group_max_default: max,
    updated_by: user.id,
  }).eq("id", true);
  done(error);
}

export async function saveLevel(fd: FormData) {
  const { db } = await adminDb();
  const row = { name: str(fd, "name"), min_points: intOrNull(fd, "min_points") ?? 0, sort_order: intOrNull(fd, "min_points") ?? 0 };
  if (!row.name) throw new Error("El nivel necesita nombre.");
  const id = str(fd, "id");
  const { error } = id ? await db.from("levels").update(row).eq("id", id) : await db.from("levels").insert(row);
  done(error);
}

export async function deleteLevel(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("levels").delete().eq("id", str(fd, "id"));
  done(error);
}

export async function savePointRule(fd: FormData) {
  const { db } = await adminDb();
  const label = str(fd, "label");
  if (!label) throw new Error("La acción necesita nombre.");
  const row = {
    label,
    points: intOrNull(fd, "points") ?? 0,
    is_active: bool(fd, "is_active"),
    sort_order: intOrNull(fd, "sort_order") ?? 0,
  };
  const id = str(fd, "id");
  const code = str(fd, "code") || label.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const { error } = id ? await db.from("point_rules").update(row).eq("id", id) : await db.from("point_rules").insert({ ...row, code });
  done(error);
}
