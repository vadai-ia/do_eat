"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Plus, Trash2 } from "lucide-react";
import { logWeight, type WeightState } from "./actions";
import { Btn, cx, inputClass } from "@/components/ui";

export function WeightForm() {
  const [state, action, pending] = useActionState<WeightState, FormData>(logWeight, {});
  const [kg, setKg] = useState("");
  const [seenOk, setSeenOk] = useState(state.ok);
  if (state.ok !== seenOk) { setSeenOk(state.ok); setKg(""); }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="weight_kg">Peso en kg</label>
      <div className="relative w-36">
        <input id="weight_kg" name="weight_kg" value={kg} onChange={(e) => setKg(e.target.value)} inputMode="decimal" required
          placeholder="Ej. 72.4" className={cx(inputClass, "pr-9 tnum")} />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] text-muted">kg</span>
      </div>
      <Btn type="submit" small icon={Plus} disabled={pending || !kg.trim()}>{pending ? "Guardando…" : "Registrar"}</Btn>
      <span aria-live="polite" className={cx("text-[12.5px]", state.error ? "text-red" : "text-muted")}>
        {state.error ?? (state.ok ? "¡Registrado!" : "")}
      </span>
    </form>
  );
}

export function DeleteWeight() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-label="Borrar registro"
      onClick={(e) => { if (!window.confirm("¿Borrar este registro de peso?")) e.preventDefault(); }}
      className="text-muted hover:text-red disabled:opacity-50"><Trash2 size={14} /></button>
  );
}
