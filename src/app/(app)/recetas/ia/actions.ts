"use server";

import { clientDb } from "../../_lib/server";
import { AI_MODEL, AiError, generateJson } from "@/lib/ai/claude";
import { dayFoods, loadFoodData, recipeSchema, recipeSystemPrompt } from "@/lib/ai/prompts";
import { aiPreflight, consumeQuota, logAiRequest, type Svc } from "@/lib/ai/run";
import { validateRecipe, type Day, type Violation } from "@/lib/food/validate";

export type GeneratedRecipe = {
  day: Day;
  title: string;
  description: string;
  kind: "dulce" | "salado";
  prep_minutes: number;
  ingredients: { name: string; quantity: string }[];
  steps: string[];
};
export type RecipeState = { error?: string; recipe?: GeneratedRecipe; left?: number };

export async function generateRecipe(_prev: RecipeState, fd: FormData): Promise<RecipeState> {
  const day = String(fd.get("day") ?? "") as Day;
  const kind = String(fd.get("kind") ?? "");
  const have = fd.getAll("have").map(String);
  const extra = String(fd.get("extra") ?? "").trim().slice(0, 300);
  if (day !== "A" && day !== "B") return { error: "Elige Día A o Día B." };

  const { db, user } = await clientDb();
  let svc: Svc | null = null;
  let consumed = false;
  const usage = { model: AI_MODEL as string | null, input: 0, output: 0 };
  try {
    svc = aiPreflight();
    const left = await consumeQuota(db);
    consumed = true;

    const [food, settings] = await Promise.all([loadFoodData(svc), svc.from("ai_prompts").select("prompt").eq("key", "recipe").maybeSingle()]);
    const { allowed, byKey } = dayFoods(food, day);
    const chosen = allowed.filter((f) => have.includes(f.id));

    const ask = [
      `Crea una receta para Día ${day}${kind === "dulce" || kind === "salado" ? `, ${kind}` : ""}.`,
      chosen.length ? `Tengo estos ingredientes y quiero usarlos: ${chosen.map((f) => `[${f.key}] ${f.name}`).join(", ")}.` : "",
      extra ? `Lo que el cliente pide (solo si respeta la lista): ${extra}` : "",
    ].filter(Boolean).join("\n");

    const system = recipeSystemPrompt(settings.data?.prompt ?? "", food, day);
    let violations: Violation[] = [];
    let out: GeneratedRecipe | null = null;

    // Generate → validate → one retry with the reasons → reject.
    for (let attempt = 0; attempt < 2; attempt++) {
      const retry = attempt > 0 ? `\n\nTU RECETA ANTERIOR FUE RECHAZADA por: ${violations.map((v) => v.message).join(" ")} Corrígela respetando la lista.` : "";
      const res = await generateJson({ system: system + retry, messages: [{ role: "user", content: ask }], schema: recipeSchema, effort: "medium" });
      usage.model = res.model; usage.input += res.inputTokens; usage.output += res.outputTokens;
      const r = res.data;
      const rows = r.ingredients.map((i) => ({ food: byKey.get(i.food_key.replace(/[[\]\s]/g, "")), quantity: i.quantity }));
      violations = validateRecipe({
        day,
        ingredientFoodIds: rows.map((x, i) => x.food?.id ?? `unknown:${r.ingredients[i].food_key}`),
        text: [r.title, r.description, ...r.steps, ...r.ingredients.map((i) => i.quantity)].join("\n"),
        foods: food.foods,
        rules: food.rules,
      });
      if (violations.length === 0) {
        out = {
          day, title: r.title, description: r.description, kind: r.kind, prep_minutes: r.prep_minutes, steps: r.steps,
          ingredients: rows.map((x) => ({ name: x.food!.name, quantity: x.quantity })),
        };
        break;
      }
    }

    await logAiRequest(svc, { user_id: user.id, feature: "recipe_request", model: usage.model, input_tokens: usage.input, output_tokens: usage.output, status: out ? "ok" : "rejected" });
    if (!out) return { error: "No logré una receta que cumpla con la lista de tu día. Intenta con otros ingredientes.", left };
    return { recipe: out, left };
  } catch (e) {
    if (!(e instanceof AiError)) throw e;
    if (svc && consumed) {
      await logAiRequest(svc, { user_id: user.id, feature: "recipe_request", model: usage.model, input_tokens: usage.input, output_tokens: usage.output, status: e.status });
    }
    return { error: e.message };
  }
}
