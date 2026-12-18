import { AuthCard } from "@/app/login/auth-card";
import { HashSession } from "./hash-session";

export const metadata = { title: "Entrando…" };

export default function AuthCallbackPage() {
  return (
    <AuthCard title="Entrando…" sub="Un momento, estamos verificando tu enlace.">
      <HashSession />
    </AuthCard>
  );
}
