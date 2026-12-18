"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { safePath } from "@/lib/auth-paths";

/** Reads #access_token/#refresh_token (implicit-flow email links), stores the session in cookies, then moves on. */
export function HashSession() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const next = safePath(new URLSearchParams(window.location.search).get("next")) ?? "/";
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    // Drop the tokens from the address bar and history right away.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    if (!access_token || !refresh_token) {
      window.location.replace("/login?aviso=enlace-invalido");
      return;
    }
    createClient().auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) setFailed(true);
      else window.location.replace(next); // full load so the server sees the new cookies
    });
  }, []);

  if (!failed) return <div className="h-10 animate-soft-pulse rounded-[10px] bg-panel" />;
  return (
    <div className="grid gap-3 text-center">
      <div role="alert" className="rounded-[10px] bg-red/10 p-3 text-[13px] text-red">El enlace no es válido o ya venció.</div>
      <Link href="/recuperar" className="text-[13px] font-bold text-sage hover:text-sage-ink">Pedir un enlace nuevo</Link>
    </div>
  );
}
