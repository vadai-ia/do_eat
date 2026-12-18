"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { askPersona, type AskState } from "./actions";
import { cx } from "@/components/ui";

// Controlled inputs: React resets uncontrolled fields after every form action, which would lose the chosen day
// and the typed question when the answer fails.
export function ChatForm({ persona, defaultDay, disabled, disabledText }: { persona: string; defaultDay: "A" | "B" | null; disabled: boolean; disabledText?: string }) {
  const [state, action, pending] = useActionState<AskState, FormData>(askPersona, {});
  const [day, setDay] = useState<"A" | "B" | null>(defaultDay);
  const [question, setQuestion] = useState("");
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !pending && !state.error) setQuestion(""); // clear after a successful send
    wasPending.current = pending;
  }, [pending, state]);

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="persona" value={persona} />
      <div className="flex items-center gap-2 text-[12.5px]">
        <span className="text-muted">Hoy es:</span>
        {(["A", "B"] as const).map((d) => (
          <label key={d} className="cursor-pointer">
            <input type="radio" name="day" value={d} checked={day === d} onChange={() => setDay(d)} required className="peer sr-only" disabled={disabled} />
            <span className={cx("rounded-full border border-line px-3 py-1 font-bold text-muted peer-checked:text-ink",
              d === "A" ? "peer-checked:border-yellow peer-checked:bg-yellow/15" : "peer-checked:border-green peer-checked:bg-green/15")}>Día {d}</span>
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <textarea name="question" required maxLength={1500} rows={2} disabled={disabled || pending}
          value={question} onChange={(e) => setQuestion(e.target.value)}
          placeholder={disabled ? disabledText : "Escribe tu pregunta…"}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          className="w-full resize-none rounded-[10px] border border-line bg-bg px-3 py-2 text-[13.5px] text-ink outline-none placeholder:text-muted/70 focus:border-sage/60 disabled:opacity-60" />
        <button type="submit" disabled={disabled || pending} aria-label="Enviar"
          className="rounded-[10px] bg-sage px-3 text-bg disabled:opacity-50"><SendHorizontal size={18} /></button>
      </div>
      <p aria-live="polite" className={cx("min-h-4 text-[12.5px]", state.error ? "text-red" : "text-muted")}>
        {pending ? "Pensando…" : state.error ?? (state.left != null ? `Te quedan ${state.left} preguntas hoy.` : "")}
      </p>
    </form>
  );
}
