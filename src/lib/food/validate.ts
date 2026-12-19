// Food-list validator (pure, no I/O). Used for admin recipes now and for every AI output later (Phase 5/6).
// Rules come from the DB (foods + food_rules), never from code.

export type Day = "A" | "B";
export type FoodRow = { id: string; day_type: Day; section: string; name: string; is_active: boolean };
export type RuleRow = { day_type: Day | null; kind: "forbidden_term" | "quantity_limit" | string; term: string; message_es: string; is_active: boolean };
export type Violation = { code: string; message: string };

export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Whole-word (or whole-phrase) match with simple plural tolerance. */
function mentions(text: string, term: string) {
  const t = normalize(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!t) return false;
  return new RegExp(`(^|[^a-z0-9ñ])${t}(es|s)?($|[^a-z0-9ñ])`).test(text);
}

/** Splits list items like "Frutas o verduras deshidratadas" stay whole; parenthetical notes are dropped for matching. */
const matchName = (name: string) => name.replace(/\(.*?\)/g, "").trim();

/** Every food id must exist, belong to `day`, be active and not be a DON'T. */
export function checkFoodIds(day: Day, ids: string[], foods: FoodRow[]): Violation[] {
  const v: Violation[] = [];
  const byId = new Map(foods.map((f) => [f.id, f]));
  for (const id of ids) {
    const f = byId.get(id);
    if (!f) v.push({ code: "unknown_food", message: "Hay un ingrediente que no está en la lista oficial." });
    else if (f.day_type !== day) v.push({ code: "wrong_day", message: `«${f.name}» no es del Día ${day}.` });
    else if (f.section === "dont") v.push({ code: "dont", message: `«${f.name}» está en los DON'TS del Día ${day}.` });
    else if (!f.is_active) v.push({ code: "inactive", message: `«${f.name}» está desactivado en la lista.` });
  }
  return v;
}

export function validateRecipe(input: {
  day: Day;
  ingredientFoodIds: string[];
  text: string; // title + description + steps + quantities
  foods: FoodRow[]; // all foods (both days)
  rules: RuleRow[];
}): Violation[] {
  const v: Violation[] = [];
  if (input.ingredientFoodIds.length === 0) v.push({ code: "no_ingredients", message: "La receta necesita al menos un ingrediente de la lista." });
  v.push(...checkFoodIds(input.day, input.ingredientFoodIds, input.foods));
  v.push(...scanText(input.day, input.text, input.foods, input.rules));
  return v.filter((x, i) => v.findIndex((y) => y.message === x.message) === i);
}

/**
 * Persona chat answer: recommended foods are checked like recipe ingredients, and the text is scanned.
 * `warnedTerms` are foods the answer names only to say they are NOT allowed today
 * ("el salmón va en Día B"); they are blanked out before the scan so a correct warning is not rejected.
 */
export function validateAnswer(input: {
  day: Day;
  recommendedFoodIds: string[];
  warnedTerms: string[];
  text: string;
  foods: FoodRow[];
  rules: RuleRow[];
}): Violation[] {
  let text = normalize(input.text);
  for (const t of input.warnedTerms) {
    const n = normalize(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (n) text = text.replace(new RegExp(`(^|[^a-z0-9ñ])${n}(es|s)?(?=$|[^a-z0-9ñ])`, "g"), "$1 ");
  }
  const v = [...checkFoodIds(input.day, input.recommendedFoodIds, input.foods), ...scanText(input.day, text, input.foods, input.rules)];
  return v.filter((x, i) => v.findIndex((y) => y.message === x.message) === i);
}

/** DON'TS of the day + forbidden terms from `food_rules`, matched on whole words. */
export function scanText(day: Day, rawText: string, foods: FoodRow[], rules: RuleRow[]): Violation[] {
  const v: Violation[] = [];
  const text = normalize(rawText);
  // DON'TS of the day
  for (const f of foods.filter((x) => x.day_type === day && x.section === "dont" && x.is_active)) {
    if (mentions(text, matchName(f.name))) v.push({ code: "dont_text", message: `Menciona «${f.name}», que está en los DON'TS del Día ${day}.` });
  }
  // Rules
  for (const r of rules.filter((x) => x.is_active && x.kind === "forbidden_term" && (x.day_type === null || x.day_type === day))) {
    if (r.term === "__fruit_day_a__") {
      const fruit = foods.find((f) => f.day_type === "A" && f.section === "frutas" && mentions(text, matchName(f.name)));
      if (fruit) v.push({ code: "fruit_on_b", message: `${r.message_es} (menciona «${fruit.name}»)` });
    } else if (r.term.startsWith("__")) {
      continue; // resolved at ingredient level (see wrong_day)
    } else if (mentions(text, r.term)) {
      v.push({ code: "forbidden", message: r.message_es });
    }
  }
  return v;
}

/**
 * Group wall post ("qué comí"): every picked food must belong to `day`, and the free text plus the picked
 * names are scanned. Any violation blocks the post (decision 2026-12-18).
 */
export function validatePost(input: { day: Day; foodIds: string[]; text: string; foods: FoodRow[]; rules: RuleRow[] }): Violation[] {
  const names = input.foodIds.map((id) => input.foods.find((f) => f.id === id)?.name ?? "").join("\n");
  const v = [...checkFoodIds(input.day, input.foodIds, input.foods), ...scanText(input.day, `${input.text}\n${names}`, input.foods, input.rules)];
  return v.filter((x, i) => v.findIndex((y) => y.message === x.message) === i);
}
