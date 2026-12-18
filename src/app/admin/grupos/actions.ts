"use server";

import { adminDb, bool, done, doneTo, intOrNull, oneOf, str, strOrNull } from "../_lib/server";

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
