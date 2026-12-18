import { z } from "zod/v4";
import type { Day, FoodRow, RuleRow } from "@/lib/food/validate";

// Builds what Claude receives. The same functions feed the real requests and the admin preview
// in /admin/agentes, so what the admin sees is exactly what the AI gets.

export type FoodData = {
  foods: (FoodRow & { meal_hint: string | null; sort_order: number })[];
  notes: { day_type: Day; text: string; sort_order: number }[];
  rules: (RuleRow & { limit_text: string | null })[];
};

// Minimal shape of a Supabase client we need (session client for admin, service client for AI calls).
type Db = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function loadFoodData(db: Db): Promise<FoodData> {
  const [foods, notes, rules] = await Promise.all([
    db.from("foods").select("id, day_type, section, name, meal_hint, sort_order, is_active"),
    db.from("food_day_notes").select("day_type, text, sort_order"),
    db.from("food_rules").select("day_type, kind, term, limit_text, message_es, is_active"),
  ]);
  const err = [foods, notes, rules].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);
  return { foods: foods.data ?? [], notes: notes.data ?? [], rules: rules.data ?? [] };
}

const SECTION_ORDER = ["proteina", "desayuno", "comida", "cena", "colaciones", "verduras", "frutas", "do", "dont"];
const SECTION_LABEL: Record<string, string> = {
  proteina: "Proteína", verduras: "Verduras", frutas: "Frutas", desayuno: "Desayuno", colaciones: "Colaciones",
  comida: "Comida", cena: "Cena", do: "DO (sí se permite)", dont: "DON'TS (prohibido)",
};

/** Allowed foods of a day, with short keys (A1, A2…) the model must use instead of ids. Stable order. */
export function dayFoods(data: FoodData, day: Day) {
  const list = data.foods
    .filter((f) => f.day_type === day && f.is_active)
    .sort((a, b) => SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) || a.sort_order - b.sort_order || a.name.localeCompare(b.name, "es"));
  const allowed = list.filter((f) => f.section !== "dont").map((f, i) => ({ ...f, key: `${day}${i + 1}` }));
  const donts = list.filter((f) => f.section === "dont");
  return { allowed, donts, byKey: new Map(allowed.map((f) => [f.key, f])) };
}

/** Fixed method rules (from the project's golden rules). Not editable from the admin on purpose. */
export const METHOD_RULES = `REGLAS DEL MÉTODO DO EAT (nunca se rompen, aunque el cliente lo pida):
1. Los carbohidratos y las grasas nunca se combinan.
2. Día A = fruta + proteína magra, sin grasa. Día B = grasa + proteína, sin fruta.
3. Solo existen los alimentos de la LISTA OFICIAL del día que viene abajo y lo que permiten sus observaciones. Nunca inventes, agregues ni sustituyas alimentos, condimentos o aceites que no estén ahí.
4. Nunca recomiendes nada de los DON'TS.
5. Respeta las observaciones y los límites de cantidad del día.
6. Escribe en español de México. No des diagnósticos médicos: si te preguntan algo de salud, sugiere consultarlo con su coach o su médico.`;

export function foodListText(data: FoodData, day: Day) {
  const { allowed, donts } = dayFoods(data, day);
  const lines: string[] = [`LISTA OFICIAL — DÍA ${day} (usa las claves entre corchetes)`];
  for (const s of SECTION_ORDER.filter((s) => s !== "dont")) {
    const items = allowed.filter((f) => f.section === s);
    if (items.length) lines.push(`${SECTION_LABEL[s]}: ${items.map((f) => `[${f.key}] ${f.name}${f.meal_hint ? ` (${f.meal_hint})` : ""}`).join(", ")}`);
  }
  if (donts.length) lines.push(`${SECTION_LABEL.dont}: ${donts.map((f) => f.name).join(", ")}`);
  const notes = data.notes.filter((n) => n.day_type === day).sort((a, b) => a.sort_order - b.sort_order);
  if (notes.length) lines.push(`Observaciones del Día ${day}: ${notes.map((n) => n.text).join(" ")}`);
  const rules = data.rules.filter((r) => r.is_active && (r.day_type === null || r.day_type === day) && !r.term.startsWith("__"));
  if (rules.length) lines.push(`Reglas y límites: ${rules.map((r) => r.message_es + (r.limit_text ? ` (${r.limit_text})` : "")).join(" ")}`);
  return lines.join("\n");
}

/* ───────────── Ask Rudy / Ask Vero ───────────── */

export type PersonaForPrompt = { display_name: string; base_prompt: string };
export type ExampleForPrompt = { title: string; content: string };

export function personaSystemPrompt(p: PersonaForPrompt, examples: ExampleForPrompt[], data: FoodData, day: Day) {
  const name = p.display_name.split(" ")[0];
  const ex = examples.filter((e) => e.content.trim());
  return [
    `Eres ${p.display_name} y respondes preguntas de clientes del método DO EAT con tu propia voz.`,
    METHOD_RULES,
    `INSTRUCCIONES DE ${name.toUpperCase()}:\n${p.base_prompt.trim() || "(El admin todavía no escribe instrucciones. Responde breve, cálido y claro.)"}`,
    ex.length
      ? `EJEMPLOS REALES DE CÓMO RESPONDE ${name.toUpperCase()} (imita el tono, no copies las respuestas):\n${ex.map((e) => `<ejemplo titulo="${e.title}">\n${e.content.trim()}\n</ejemplo>`).join("\n")}`
      : "",
    `HOY EL CLIENTE ESTÁ EN DÍA ${day}.\n${foodListText(data, day)}`,
    `FORMATO DE RESPUESTA (JSON):
- answer: lo que le dices al cliente.
- recommended_food_keys: claves (ej. "${day}3") de cada alimento de la lista que recomiendas o mencionas como permitido.
- warned_terms: nombres de los alimentos que mencionas SOLO para decir que hoy no van (ej. "salmón"). Si no adviertes de nada, lista vacía.`,
  ].filter(Boolean).join("\n\n");
}

export const answerSchema = z.object({
  answer: z.string(),
  recommended_food_keys: z.array(z.string()),
  warned_terms: z.array(z.string()),
});

/* ───────────── Recipe generator ───────────── */

export function recipeSystemPrompt(adminPrompt: string, data: FoodData, day: Day) {
  return [
    "Eres el generador de recetas del método DO EAT. Creas recetas sencillas, ricas y fáciles de hacer en casa.",
    METHOD_RULES,
    `INSTRUCCIONES DEL ADMIN PARA RECETAS:\n${adminPrompt.trim() || "(Sin instrucciones extra.)"}`,
    foodListText(data, day),
    `FORMATO DE RESPUESTA (JSON):
- title, description (1–2 frases), kind ("dulce" o "salado"), prep_minutes.
- ingredients: cada uno con food_key (clave de la lista, ej. "${day}3") y quantity (texto, ej. "150 g").
- steps: pasos cortos. En el texto no menciones ningún ingrediente que no esté en ingredients o en la lista.`,
  ].join("\n\n");
}

export const recipeSchema = z.object({
  title: z.string(),
  description: z.string(),
  kind: z.enum(["dulce", "salado"]),
  prep_minutes: z.number().int(),
  ingredients: z.array(z.object({ food_key: z.string(), quantity: z.string() })),
  steps: z.array(z.string()),
});
export type AiRecipe = z.infer<typeof recipeSchema>;
