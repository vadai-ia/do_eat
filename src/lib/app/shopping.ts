// Shopping list (no imports: unit-tested with node --test).
export type ShoppingItem = { id: string; name: string; section: string; recipes: string[] };

const ORDER = ["proteina", "verduras", "frutas", "desayuno", "comida", "cena", "colaciones", "do", "dont"];

/**
 * Distinct foods of the picked recipes, each with the recipe titles that use it (no quantity sums,
 * decision 2026-12-18). Ingredients of recipes that are no longer visible (no title) still count once.
 */
export function buildShoppingList(
  ingredients: { recipe_id: string; foods: { id: string; name: string; section: string } | null }[],
  titleOf: Map<string, string>,
) {
  const items = new Map<string, ShoppingItem>();
  for (const i of ingredients) {
    if (!i.foods) continue;
    const it = items.get(i.foods.id) ?? { ...i.foods, recipes: [] };
    const t = titleOf.get(i.recipe_id);
    if (t && !it.recipes.includes(t)) it.recipes.push(t);
    items.set(i.foods.id, it);
  }
  const list = [...items.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
  const rank = (s: string) => (ORDER.indexOf(s) === -1 ? ORDER.length : ORDER.indexOf(s));
  const sections = [...new Set(list.map((i) => i.section))].sort((a, b) => rank(a) - rank(b));
  return { list, sections };
}
