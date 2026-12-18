import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isPreviewMode, PREVIEW_USER_ID } from "@/lib/supabase/preview";

import type { Role } from "@/lib/auth-paths";

export { destinationFor, homeFor, safePath, type Role } from "@/lib/auth-paths";
export type CurrentUser = { id: string; fullName: string; email: string | null; role: Role; isActive: boolean };

// Data Access Layer: one place that reads the session. Deduped per request.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  if (isPreviewMode()) {
    return { id: PREVIEW_USER_ID, fullName: "Rudy Oviedo (vista previa)", email: "rudy@ejemplo.mx", role: "admin", isActive: true };
  }
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;
  const { data: p } = await supabase.from("profiles").select("id, full_name, email, role, is_active").eq("id", id).single();
  if (!p) return null;
  return { id: p.id, fullName: p.full_name, email: p.email, role: p.role, isActive: p.is_active };
});

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!user.isActive) redirect("/sin-acceso");
  if (user.role !== "admin") redirect("/inicio");
  return user;
}
