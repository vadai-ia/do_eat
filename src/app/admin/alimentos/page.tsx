import { Plus, Save, ShieldAlert } from "lucide-react";
import { adminDb } from "../_lib/server";
import { SectionTabs } from "../section-tabs";
import { addFood, saveRule, updateNote } from "./actions";
import { FoodRow } from "./food-row";
import { Badge, Card, Checkbox, DAY, Field, Input, SectionTitle, Select, TabLinks, Textarea, cx } from "@/components/ui";
import { Submit } from "@/components/form-bits";

export const metadata = { title: "Lista de alimentos" };

const SECTION_LABEL: Record<string, string> = {
  proteina: "Proteína", verduras: "Verduras", frutas: "Frutas", desayuno: "Desayuno", colaciones: "Colaciones",
  comida: "Comida", cena: "Cena", do: "DO", dont: "DON'TS",
};
const ORDER: Record<"A" | "B", string[]> = {
  A: ["proteina", "verduras", "frutas", "do", "dont"],
  B: ["desayuno", "colaciones", "comida", "cena", "verduras", "do", "dont"],
};

type Food = { id: string; section: string; name: string; meal_hint: string | null; sort_order: number; is_active: boolean };
type Rule = { id: string; day_type: string | null; kind: string; term: string; limit_text: string | null; message_es: string; source: string | null; is_active: boolean };

export default async function AlimentosPage({ searchParams }: PageProps<"/admin/alimentos">) {
  const { db } = await adminDb();
  const sp = await searchParams;
  const tab = sp.tab === "B" ? "B" : sp.tab === "reglas" ? "reglas" : "A";

  const [foods, notes, rules, counts] = await Promise.all([
    tab !== "reglas" ? db.from("foods").select("id, section, name, meal_hint, sort_order, is_active").eq("day_type", tab).order("sort_order") : Promise.resolve({ data: [] as Food[], error: null }),
    tab !== "reglas" ? db.from("food_day_notes").select("id, text").eq("day_type", tab).order("sort_order") : Promise.resolve({ data: [] as { id: string; text: string }[], error: null }),
    tab === "reglas" ? db.from("food_rules").select("*").order("day_type").order("created_at") : Promise.resolve({ data: [] as Rule[], error: null }),
    db.from("foods").select("day_type"),
  ]);
  if (foods.error) throw new Error(foods.error.message);
  const nA = (counts.data ?? []).filter((r) => r.day_type === "A").length;
  const nB = (counts.data ?? []).filter((r) => r.day_type === "B").length;

  return (
    <div className="animate-in">
      <SectionTabs section="agente" value="alimentos" />
      <SectionTitle
        title="Lista oficial de alimentos"
        sub="La única fuente de verdad. La IA solo puede usar lo que esté activo aquí, según el día."
      />
      <TabLinks value={tab} tabs={[
        { id: "A", label: `Día A · ${DAY.A.short}`, href: "/admin/alimentos", count: nA },
        { id: "B", label: `Día B · ${DAY.B.short}`, href: "/admin/alimentos?tab=B", count: nB },
        { id: "reglas", label: "Reglas de validación IA", href: "/admin/alimentos?tab=reglas" },
      ]} />

      {tab !== "reglas" ? (
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {ORDER[tab].map((section) => {
            const items = ((foods.data ?? []) as Food[]).filter((f) => f.section === section);
            const hint = items[0]?.meal_hint;
            const isDont = section === "dont";
            return (
              <Card key={section} className={cx(isDont && "border-red/40")}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="font-extrabold">{SECTION_LABEL[section]}{hint && <span className="ml-1.5 text-[12.5px] font-semibold text-muted">({hint})</span>}</div>
                  <Badge tone={isDont ? "red" : section === "do" ? "green" : DAY[tab].tone}>{items.filter((i) => i.is_active).length}</Badge>
                </div>
                <div className="space-y-1">
                  {items.map((f) => (
                    <FoodRow key={`${f.id}:${f.name}:${f.is_active}`} id={f.id} name={f.name} isActive={f.is_active} />
                  ))}
                </div>
                <form action={addFood} className="mt-2.5 flex gap-2 border-t border-line pt-2.5">
                  <input type="hidden" name="day_type" value={tab} />
                  <input type="hidden" name="section" value={section} />
                  <Input name="name" placeholder={`Agregar a ${SECTION_LABEL[section]}…`} className="py-1.5" />
                  <Submit small kind="soft" icon={<Plus />} pendingText="…">Agregar</Submit>
                </form>
              </Card>
            );
          })}
          {(notes.data ?? []).map((n) => (
            <Card key={n.id} className="lg:col-span-2">
              <div className="mb-2 font-extrabold">Observaciones · {DAY[tab].name}</div>
              <form action={updateNote} className="flex flex-col gap-2">
                <input type="hidden" name="id" value={n.id} />
                <Textarea name="text" defaultValue={n.text} />
                <div><Submit small kind="soft" icon={<Save />}>Guardar observaciones</Submit></div>
              </form>
            </Card>
          ))}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <Card className="border-yellow/40 text-[13px] text-muted">
            <div className="mb-1 flex items-center gap-2 font-extrabold text-ink"><ShieldAlert size={16} className="text-yellow" /> Cómo se usan</div>
            Además de exigir que cada ingrediente venga de la lista del día, la IA rechaza cualquier respuesta que mencione un término prohibido
            o que pase un límite de cantidad. Los términos especiales <code className="text-sage">__fruit_day_a__</code> (cualquier fruta del Día A)
            y <code className="text-sage">__fat__</code> (cualquier grasa) se resuelven contra la lista. Cada regla cita de dónde sale en la lista oficial.
          </Card>
          {[...((rules.data ?? []) as Rule[]), null].map((r) => (
            <Card key={r?.id ?? "new"} className={r ? "" : "border-dashed"}>
              <form action={saveRule} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[90px_150px_1fr_110px_1.4fr_auto] lg:items-end">
                {r && <input type="hidden" name="id" value={r.id} />}
                <Field label="Día">
                  <Select name="day_type" defaultValue={r?.day_type ?? ""}>
                    <option value="">Ambos</option><option value="A">A</option><option value="B">B</option>
                  </Select>
                </Field>
                <Field label="Tipo">
                  <Select name="kind" defaultValue={r?.kind ?? "forbidden_term"}>
                    <option value="forbidden_term">Prohibido</option><option value="quantity_limit">Límite de cantidad</option>
                  </Select>
                </Field>
                <Field label="Término"><Input name="term" required defaultValue={r?.term ?? ""} /></Field>
                <Field label="Límite"><Input name="limit_text" defaultValue={r?.limit_text ?? ""} /></Field>
                <Field label="Mensaje al usuario"><Input name="message_es" required defaultValue={r?.message_es ?? ""} /></Field>
                <div className="flex items-center gap-2 pb-1">
                  <Checkbox name="is_active" label="Activa" defaultChecked={r?.is_active ?? true} />
                  <Submit small icon={r ? <Save /> : <Plus />} pendingText="…">{r ? "Guardar" : "Agregar"}</Submit>
                </div>
                <Field label="Fuente en la lista oficial" className="sm:col-span-2 lg:col-span-6"><Input name="source" defaultValue={r?.source ?? ""} /></Field>
              </form>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
