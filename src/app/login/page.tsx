import { Suspense } from "react";
import { AuthCard } from "./auth-card";
import { LoginForm } from "./login-form";
import { hasPublicEnv } from "@/lib/env";

export const metadata = { title: "Entrar" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthCard title="Entrar a DO eat" sub="Come lo que quieras, si sabes cómo.">
      {!hasPublicEnv() && (
        <div className="mb-4 rounded-[10px] border border-yellow/40 bg-yellow/10 p-3 text-[12.5px] text-yellow">
          Falta configurar Supabase en <code>.env.local</code> (ver <code>.env.example</code>).
        </div>
      )}
      <Suspense fallback={null}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
