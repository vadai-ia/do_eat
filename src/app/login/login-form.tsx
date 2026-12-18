import { redirect } from "next/navigation";
import { LoginFormClient } from "./login-form-client";
import { destinationFor, getCurrentUser } from "@/lib/auth";
import { isPreviewMode } from "@/lib/supabase/preview";

const NOTICES: Record<string, { tone: "ok" | "error"; text: string }> = {
  "enlace-invalido": { tone: "error", text: "El enlace no es válido o ya venció. Pide uno nuevo." },
  "sesion": { tone: "error", text: "Tu sesión terminó. Entra de nuevo." },
};

export async function LoginForm({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/";

  // Already signed in: go straight to the right place for the role.
  if (!isPreviewMode()) {
    const user = await getCurrentUser();
    if (user) redirect(user.isActive ? destinationFor(user.role, next) : "/sin-acceso");
  }

  const notice = typeof sp.aviso === "string" ? NOTICES[sp.aviso] : undefined;
  return <LoginFormClient next={next} notice={notice} />;
}
