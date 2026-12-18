"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { setNewPassword, type PasswordState } from "@/app/login/actions";
import { Btn, Field, Input } from "@/components/ui";

export function PasswordForm({ email }: { email: string | null }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(setNewPassword, {});
  return (
    <form action={action} className="grid gap-3">
      {/* Lets password managers save the new password under the right account. */}
      {email && <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />}
      <Field label="Nueva contraseña"><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
      <Field label="Repite la contraseña"><Input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></Field>
      {state.error && <div role="alert" className="text-[13px] text-red">{state.error}</div>}
      <Btn type="submit" icon={KeyRound} disabled={pending} className="justify-center">{pending ? "Guardando…" : "Guardar y entrar"}</Btn>
    </form>
  );
}
