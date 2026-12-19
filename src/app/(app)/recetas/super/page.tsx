import Link from "next/link";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { clientDb } from "../../_lib/server";
import { clearShopping } from "../actions";
import { ShoppingButton, ShoppingItem } from "../shopping-bits";
import { ConfirmSubmit, Submit } from "@/components/form-bits";
import { Card, CardTitle, DayBadge, Empty, SectionTitle } from "@/components/ui";
import { buildShoppingList } from "@/lib/app/shopping";

export const metadata = { title: "Lista del súper" };

const SECTION: Record<string, string> = {
  proteina: "Proteína", desayuno: "Desayuno", comida: "Comida", cena: "Cena", colaciones: "Colaciones",
  verduras: "Verduras", frutas: "Frutas", do: "Extras", dont: "Otros",
};

type Picked = { recipe_id: string; recipes: { id: string; title: string; day_type: "A" | "B" } | null };
type Ing = { recipe_id: string; foods: { id: string; name: string; section: string } | null };

/** Ingredients of the recipes the client added, without repeats, grouped by section (no quantity sums). */
export default async function Super() {
  const { db, user } = await clientDb();
  const { data: picked, error } = await db.from("shopping_recipes").select("recipe_id, recipes(id, title, day_type)")
    .eq("user_id", user.id).order("added_at");
  if (error) throw new Error(error.message);
  const recipes = ((picked ?? []) as unknown as Picked[]).flatMap((p) => (p.recipes ? [p.recipes] : [])); // unpublished recipes drop out
  const ids = recipes.map((r) => r.id);

  const [ings, checks] = await Promise.all([
    ids.length ? db.from("recipe_ingredients").select("recipe_id, foods(id, name, section)").in("recipe_id", ids) : Promise.resolve({ data: [], error: null }),
    db.from("shopping_checks").select("food_id").eq("user_id", user.id),
  ]);
  const err = ings.error ?? checks.error;
  if (err) throw new Error(err.message);

  const titleOf = new Map(recipes.map((r) => [r.id, r.title]));
  const { list, sections } = buildShoppingList((ings.data ?? []) as unknown as Ing[], titleOf);
  const checked = new Set(((checks.data ?? []) as { food_id: string }[]).map((c) => c.food_id));
  const done = list.filter((i) => checked.has(i.id)).length;

  return (
    <div className="mx-auto max-w-2xl space-y-3.5">
      <Link href="/recetas" className="inline-flex items-center gap-1 text-[13px] font-semibold text-sage hover:text-sage-ink">
        <ArrowLeft size={15} /> Recetas
      </Link>
      <SectionTitle title="Lista del súper" sub={list.length ? `${done} de ${list.length} en el carrito` : "Agrega recetas con el carrito y aquí se juntan sus ingredientes."} />

      {list.length === 0 ? (
        <Card><Empty><ShoppingCart className="mx-auto mb-1" size={18} />Tu lista está vacía. Abre una receta y toca «Al súper».</Empty></Card>
      ) : (
        <>
          {sections.map((s) => (
            <Card key={s}>
              <CardTitle>{SECTION[s] ?? s}</CardTitle>
              <div className="divide-y divide-line">
                {list.filter((i) => i.section === s).map((i) => (
                  <ShoppingItem key={i.id} foodId={i.id} on={checked.has(i.id)} name={i.name} note={`Para: ${i.recipes.join(", ")}`} />
                ))}
              </div>
            </Card>
          ))}
          <div className="flex flex-wrap gap-2">
            {done > 0 && (
              <form action={clearShopping}><input type="hidden" name="what" value="checks" />
                <Submit small kind="ghost" pendingText="…">Desmarcar todo</Submit></form>
            )}
            <form action={clearShopping}><input type="hidden" name="what" value="all" />
              <ConfirmSubmit small kind="ghost" pendingText="…" message="¿Vaciar tu lista del súper?">Vaciar lista</ConfirmSubmit></form>
          </div>
        </>
      )}

      {recipes.length > 0 && (
        <Card>
          <CardTitle>Recetas en tu lista</CardTitle>
          <ul className="divide-y divide-line">
            {recipes.map((r) => (
              <li key={r.id} className="flex items-center gap-2 py-1.5 text-[13.5px]">
                <DayBadge day={r.day_type} />
                <Link href={`/recetas/${r.id}`} className="min-w-0 flex-1 truncate font-semibold hover:text-sage-ink">{r.title}</Link>
                <ShoppingButton recipeId={r.id} on />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
