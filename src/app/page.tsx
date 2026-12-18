import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";

// Entry point: admins go to the panel, clients to their app.
export default function Home() {
  return (
    <Suspense fallback={null}>
      <RoleRedirect />
    </Suspense>
  );
}

async function RoleRedirect(): Promise<ReactNode> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.isActive) redirect("/sin-acceso");
  redirect(homeFor(user.role));
}
