"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { requestPasswordReset, type ResetState } from "@/app/login/actions";
import { Btn, Field, Input } from "@/components/ui";

export function ResetForm() {
  const [state, action, pending] = useActionState<ResetState, FormData>(requestPasswordReset, {});
  if (state.sent) {
    return (
      <div className="grid gap-4 text-center">
        <div role="status" className="rounded-[10px] bg-green/10 p-3 text-[13px] text-green">
          Si el correo está registrado, te llegará un enlace en unos minutos. Revisa también tu carpeta de spam.
        </div>
        <Link href="/login" className="text-[13px] font-bold text-sage hover:text-sage-ink">Volver a entrar</Link>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-3">
      <Field label="Correo"><Input name="email" type="email" autoComplete="email" required /></Field>
      {state.error && <div role="alert" className="text-[13px] text-red">{state.error}</div>}
      <Btn type="submit" icon={Mail} disabled={pending} className="justify-center">{pending ? "Enviando…" : "Enviar enlace"}</Btn>
      <Link href="/login" className="text-center text-[13px] font-bold text-sage hover:text-sage-ink">Volver a entrar</Link>
    </form>
  );
}
