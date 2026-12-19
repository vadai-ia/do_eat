import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { clientDb } from "../../_lib/server";
import { FavoriteButton } from "../favorite-button";
import { ShoppingButton } from "../shopping-bits";
import { Badge, Card, CardTitle, DayBadge, Empty } from "@/components/ui";

export const metadata = { title: "Receta" };

type Ingredient = { id: string; quantity_text: string | null; sort_order: number; foods: { name: string } | null };

export default async function RecetaDetalle({ params }: PageProps<"/recetas/[id]">) {
  const { id } = await params;
  const { db, user } = await clientDb();

  const [recipe, ings, fav, cart] = await Promise.all([
    db.from("recipes").select("id, title, day_type, kind, description, prep_minutes, steps, source, status").eq("id", id).eq("status", "published").maybeSingle(),
    db.from("recipe_ingredients").select("id, quantity_text, sort_order, foods(name)").eq("recipe_id", id).order("sort_order"),
    db.from("recipe_favorites").select("recipe_id").eq("user_id", user.id).eq("recipe_id", id).maybeSingle(),
    db.from("shopping_recipes").select("recipe_id").eq("user_id", user.id).eq("recipe_id", id).maybeSingle(),
  ]);
  if (recipe.error) throw new Error(recipe.error.message);
  const r = recipe.data as { id: string; title: string; day_type: "A" | "B"; kind: string | null; description: string | null; prep_minutes: number | null; steps: unknown; source: string } | null;
  if (!r) notFound();
  const steps = Array.isArray(r.steps) ? (r.steps as unknown[]).map(String) : [];

  return (
    <div className="mx-auto max-w-2xl space-y-3.5">
      <Link href={`/recetas${r.day_type === "B" ? "?tab=B" : ""}`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-sage hover:text-sage-ink">
        <ArrowLeft size={15} /> Recetas
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] font-extrabold leading-tight">{r.title}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <DayBadge day={r.day_type} />
            {r.kind && <Badge tone="muted">{r.kind === "dulce" ? "Dulce" : "Salado"}</Badge>}
            {r.prep_minutes != null && <Badge tone="muted"><Clock size={11} /> {r.prep_minutes} min</Badge>}
            {r.source === "community" && <Badge tone="purple">De la comunidad</Badge>}
          </div>
        </div>
        <div className="flex flex-col items-end">
          <FavoriteButton recipeId={r.id} on={Boolean(fav.data)} withLabel />
          <ShoppingButton recipeId={r.id} on={Boolean(cart.data)} />
        </div>
      </div>
      {r.description && <p className="text-[14px] text-muted">{r.description}</p>}

      <Card>
        <CardTitle>Ingredientes</CardTitle>
        {ings.data?.length ? (
          <ul className="divide-y divide-line">
            {(ings.data as unknown as Ingredient[]).map((i) => (
              <li key={i.id} className="flex justify-between gap-3 py-2 text-[13.5px]">
                <span>{i.foods?.name ?? "—"}</span>
                <span className="text-muted">{i.quantity_text}</span>
              </li>
            ))}
          </ul>
        ) : <Empty>Sin ingredientes.</Empty>}
      </Card>

      <Card>
        <CardTitle>Preparación</CardTitle>
        {steps.length ? (
          <ol className="space-y-2.5">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-[13.5px]">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-panel2 text-xs font-extrabold text-sage-ink">{i + 1}</span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
        ) : <Empty>Sin pasos.</Empty>}
      </Card>
    </div>
  );
}
