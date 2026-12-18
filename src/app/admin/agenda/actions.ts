"use server";

import { adminDb, done, doneTo, oneOf, str, strOrNull } from "../_lib/server";
import { localInputToISO } from "@/lib/format";

function payload(fd: FormData) {
  const startsAt = str(fd, "starts_at");
  if (!str(fd, "title") || !startsAt) throw new Error("Título y fecha son obligatorios.");
  const endsAt = str(fd, "ends_at");
  return {
    group_id: strOrNull(fd, "group_id"),
    title: str(fd, "title"),
    description: strOrNull(fd, "description"),
    starts_at: localInputToISO(startsAt),
    ends_at: endsAt ? localInputToISO(endsAt) : null,
    modality: oneOf(fd, "modality", ["virtual", "presencial"] as const),
    coach: strOrNull(fd, "coach"),
    location_or_url: strOrNull(fd, "location_or_url"),
    recording_url: strOrNull(fd, "recording_url"),
  };
}

export async function saveSession(fd: FormData) {
  const { db } = await adminDb();
  const id = str(fd, "id");
  const { error } = id ? await db.from("sessions").update(payload(fd)).eq("id", id) : await db.from("sessions").insert(payload(fd));
  doneTo(error, "/admin/agenda");
}

export async function deleteSession(fd: FormData) {
  const { db } = await adminDb();
  const { error } = await db.from("sessions").delete().eq("id", str(fd, "id"));
  done(error);
}
