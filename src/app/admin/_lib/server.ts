import "server-only";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Every admin read/write goes through here: verifies admin, then uses the RLS-bound client. */
export async function adminDb() {
  await connection(); // admin data is always request-time (dates, session)
  const user = await requireAdmin();
  const db = await createClient();
  return { user, db };
}

/** Throws a readable error if Supabase returned one, then refreshes the current page. */
export function done(error: { message: string } | null) {
  if (error) throw new Error(error.message);
  refresh();
}

/** Throws on error, otherwise navigates to `path` (closes ?nuevo / ?editar forms). */
export function doneTo(error: { message: string } | null, path: string): never {
  if (error) throw new Error(error.message);
  redirect(path);
}

/* ───────── FormData helpers ───────── */
export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const strOrNull = (fd: FormData, k: string) => str(fd, k) || null;
export const numOrNull = (fd: FormData, k: string) => {
  const v = str(fd, k).replace(",", ".");
  if (v === "") return null;
  const n = Number(v);
  if (Number.isNaN(n)) throw new Error(`Valor inválido en ${k}`);
  return n;
};
export const intOrNull = (fd: FormData, k: string) => {
  const n = numOrNull(fd, k);
  return n === null ? null : Math.trunc(n);
};
export const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
export const oneOf = <T extends string>(fd: FormData, k: string, allowed: readonly T[]): T => {
  const v = str(fd, k) as T;
  if (!allowed.includes(v)) throw new Error(`Valor inválido en ${k}`);
  return v;
};
