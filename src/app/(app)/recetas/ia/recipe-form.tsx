"use client";

import { useActionState, useState } from "react";
import { ChefHat, Clock, Sparkles } from "lucide-react";
import { generateRecipe, type RecipeState } from "./actions";
import { Badge, Btn, Card, cx, inputClass } from "@/components/ui";

export type FoodOption = { id: string; day_type: "A" | "B"; section: string; name: string };

const LABEL: Record<string, string> = {
  proteina: "Proteína", desayuno: "Desayuno", comida: "Comida", cena: "Cena", colaciones: "Colaciones", verduras: "Verduras", frutas: "Frutas", do: "Extras permitidos",
};

// Controlled fields: React resets uncontrolled inputs after a form action.
export function RecipeForm({ foods, defaultDay, ready }: { foods: FoodOption[]; defaultDay: "A" | "B"; ready: boolean }) {
  const [state, action, pending] = useActionState<RecipeState, FormData>(generateRecipe, {});
  const [day, setDay] = useState<"A" | "B">(defaultDay);
  const [kind, setKind] = useState("");
  const [have, setHave] = useState<string[]>([]);
  const [extra, setExtra] = useState("");

  const list = foods.filter((f) => f.day_type === day);
  const sections = [...new Set(list.map((f) => f.section))];
  const toggle = (id: string) => setHave((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));
  const r = state.recipe;

  return (
    <div className="space-y-3.5">
      <Card>
        <form action={action} className="space-y-3">
          <input type="hidden" name="day" value={day} />
          <input type="hidden" name="kind" value={kind} />
          {have.filter((id) => list.some((f) => f.id === id)).map((id) => <input key={id} type="hidden" name="have" value={id} />)}

          <div className="flex flex-wrap gap-2">
            {(["A", "B"] as const).map((d) => (
              <button key={d} type="button" onClick={() => setDay(d)}
                className={cx("rounded-full border px-3 py-1 text-[13px] font-bold", day === d ? (d === "A" ? "border-yellow bg-yellow/15" : "border-green bg-green/15") : "border-line text-muted")}>Día {d}</button>
            ))}
            <span className="mx-1 w-px bg-line" />
            {[["", "Lo que sea"], ["salado", "Salado"], ["dulce", "Dulce"]].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setKind(k)}
                className={cx("rounded-full border px-3 py-1 text-[13px] font-bold", kind === k ? "border-sage bg-panel2" : "border-line text-muted")}>{l}</button>
            ))}
          </div>

          <div>
            <div className="mb-1.5 text-[13px] font-extrabold">¿Qué tienes? <span className="font-normal text-muted">(opcional)</span></div>
            <div className="space-y-2">
              {sections.map((s) => (
                <div key={s}>
                  <div className="mb-1 text-[11.5px] uppercase tracking-wide text-muted">{LABEL[s] ?? s}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.filter((f) => f.section === s).map((f) => (
                      <button key={f.id} type="button" onClick={() => toggle(f.id)}
                        className={cx("rounded-full border px-2.5 py-0.5 text-[12.5px]", have.includes(f.id) ? "border-sage bg-panel2 text-ink" : "border-line text-muted")}>{f.name}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <input name="extra" value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={300}
            placeholder="Algo más (ej. para la cena, rápida, sin horno)…" className={inputClass} />

          <div className="flex items-center gap-3">
            <Btn type="submit" disabled={!ready || pending} icon={Sparkles}>{pending ? "Creando receta…" : "Crear receta"}</Btn>
            <span aria-live="polite" className={cx("text-[12.5px]", state.error ? "text-red" : "text-muted")}>
              {!ready ? "Se activa cuando conectemos la inteligencia artificial." : state.error ?? (state.left != null ? `Te quedan ${state.left} preguntas hoy.` : "")}
            </span>
          </div>
        </form>
      </Card>

      {r && (
        <Card>
          <div className="mb-1 flex items-center gap-1.5 text-muted"><ChefHat size={15} />
            <Badge tone={r.day === "A" ? "yellow" : "green"}>Día {r.day}</Badge>
            <Badge tone="muted">{r.kind === "dulce" ? "Dulce" : "Salado"}</Badge>
            <span className="inline-flex items-center gap-1 text-xs"><Clock size={12} /> {r.prep_minutes} min</span>
          </div>
          <h2 className="font-display text-xl font-extrabold">{r.title}</h2>
          <p className="mt-1 text-[13.5px] text-muted">{r.description}</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_1.4fr]">
            <div>
              <div className="mb-1 text-[13px] font-extrabold">Ingredientes</div>
              <ul className="space-y-1 text-[13.5px]">{r.ingredients.map((i, n) => <li key={n}>• {i.name} <span className="text-muted">— {i.quantity}</span></li>)}</ul>
            </div>
            <div>
              <div className="mb-1 text-[13px] font-extrabold">Preparación</div>
              <ol className="list-decimal space-y-1 pl-5 text-[13.5px]">{r.steps.map((s, n) => <li key={n}>{s}</li>)}</ol>
            </div>
          </div>
          <p className="mt-3 text-[11.5px] text-muted">Revisada automáticamente contra la lista oficial del Día {r.day}.</p>
        </Card>
      )}
    </div>
  );
}
