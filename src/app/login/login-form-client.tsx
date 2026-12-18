"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { signIn, type LoginState } from "./actions";
import { Btn, Field, Input, cx } from "@/components/ui";

export function LoginFormClient({ next, notice }: { next: string; notice?: { tone: "ok" | "error"; text: string } }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} className="grid gap-3">
      {notice && !state.error && (
        <div role="status" className={cx("rounded-[10px] p-3 text-[13px]", notice.tone === "ok" ? "bg-green/10 text-green" : "bg-red/10 text-red")}>
          {notice.text}
        </div>
      )}
      <input type="hidden" name="next" value={next} />
      <Field label="Correo"><Input name="email" type="email" autoComplete="email" required /></Field>
      <Field label="Contraseña"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      {state.error && <div role="alert" className="text-[13px] text-red">{state.error}</div>}
      <Btn type="submit" icon={LogIn} disabled={pending} className="justify-center">{pending ? "Entrando…" : "Entrar"}</Btn>
      <Link href="/recuperar" className="text-center text-[13px] font-bold text-sage hover:text-sage-ink">¿Olvidaste tu contraseña?</Link>
    </form>
  );
}
