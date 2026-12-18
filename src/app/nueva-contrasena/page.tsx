import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthCard } from "@/app/login/auth-card";
import { getCurrentUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Nueva contraseña" };

// Reached from an invitation or a reset link (the link already started the session in /auth/confirm).
export default function NuevaContrasenaPage() {
  return (
    <AuthCard title="Crea tu contraseña" sub="Mínimo 8 caracteres. La usarás para entrar a DO eat.">
      <Suspense fallback={<div className="h-40 animate-soft-pulse rounded-[10px] bg-panel" />}>
        <Gate />
      </Suspense>
    </AuthCard>
  );
}

async function Gate() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?aviso=enlace-invalido");
  return <PasswordForm email={user.email} />;
}
