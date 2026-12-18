"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { destinationFor } from "@/lib/auth";

export type LoginState = { error?: string };
export type ResetState = { error?: string; sent?: boolean };
export type PasswordState = { error?: string };

const MIN_PASSWORD = 8;
const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

export async function signIn(_: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Escribe tu correo y contraseña." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    if (error?.code === "email_not_confirmed") return { error: "Tu correo aún no está confirmado. Revisa tu bandeja de entrada." };
    return { error: "Correo o contraseña incorrectos." };
  }

  const { data: p } = await supabase.from("profiles").select("role, is_active").eq("id", data.user.id).single();
  if (!p || !p.is_active) redirect("/sin-acceso");
  // Admins go to the panel, clients to their app; `next` only if the role may open it.
  redirect(destinationFor(p.role, formData.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/** Sends the password-reset email. Same answer whether the account exists or not (no account probing). */
export async function requestPasswordReset(_: ResetState, formData: FormData): Promise<ResetState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Escribe un correo válido." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl()}/auth/confirm?next=/nueva-contrasena`,
  });
  if (error?.status === 429) return { error: "Demasiados intentos. Espera unos minutos y vuelve a intentar." };
  return { sent: true };
}

/** Sets the password for the signed-in user (after an invite or a reset link). */
export async function setNewPassword(_: PasswordState, formData: FormData): Promise<PasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.` };
  if (password !== confirm) return { error: "Las contraseñas no coinciden." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { error: "Tu enlace venció. Pide uno nuevo en «¿Olvidaste tu contraseña?»." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "Usa una contraseña distinta a la anterior." };
    if (error.code === "weak_password") return { error: "La contraseña es muy débil. Usa letras y números." };
    return { error: "No se pudo guardar la contraseña. Intenta de nuevo." };
  }
  redirect("/");
}
