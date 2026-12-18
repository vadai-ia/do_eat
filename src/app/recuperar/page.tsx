import { AuthCard } from "@/app/login/auth-card";
import { ResetForm } from "./reset-form";

export const metadata = { title: "Recuperar contraseña" };

export default function RecuperarPage() {
  return (
    <AuthCard title="Recuperar contraseña" sub="Te mandamos un enlace a tu correo para crear una nueva.">
      <ResetForm />
    </AuthCard>
  );
}
