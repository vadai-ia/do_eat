import Link from "next/link";
import { ChefHat, Clock, ShoppingCart, Sparkles } from "lucide-react";
import { clientDb } from "../_lib/server";
import { FavoriteButton } from "./favorite-button";
import { Badge, BtnLink, Card, DAY, Empty, SectionTitle, TabLinks } from "@/components/ui";

export const metadata = { title: "Recetas" };

type Recipe = { id: string; title: string; day_type: "A" | "B"; kind: "dulce" | "salado" | null; prep_minutes: number | null; source: string };
const TABS = ["A", "B", "favoritas"] as const;
type Tab = (typeof TABS)[number];

export default async function Recetas({ searchParams }: PageProps<"/recetas">) {
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "A";
  const { db, user } = await clientDb();

  const [{ data: favRows, error: fErr }, cart] = await Promise.all([
    db.from("recipe_favorites").select("recipe_id").eq("user_id", user.id),
    db.from("shopping_recipes").select("recipe_id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  if (fErr) throw new Error(fErr.message);
  const favIds = new Set(((favRows ?? []) as { recipe_id: string }[]).map((f) => f.recipe_id));

  const cols = "id, title, day_type, kind, prep_minutes, source";
  const q = tab === "favoritas"
    ? (favIds.size ? db.from("recipes").select(cols).eq("status", "published").in("id", [...favIds]).order("title") : null)
    : db.from("recipes").select(cols).eq("status", "published").eq("day_type", tab).order("title");
  const res = q ? await q : { data: [], error: null };
  if (res.error) throw new Error(res.error.message);
  const recipes = (res.data ?? []) as Recipe[];

  return (
    <div className="space-y-3.5">
      <SectionTitle title="Recetas" sub="Todas usan solo alimentos de la lista oficial de su día."
        right={(
          <div className="flex gap-2">
            <BtnLink href="/recetas/super" small kind="ghost" icon={ShoppingCart}>Súper{cart.count ? ` (${cart.count})` : ""}</BtnLink>
            <BtnLink href="/recetas/ia" small icon={Sparkles}>Crear con IA</BtnLink>
          </div>
        )} />
      <TabLinks value={tab} tabs={[
        { id: "A", label: "Día A", href: "/recetas" },
        { id: "B", label: "Día B", href: "/recetas?tab=B" },
        { id: "favoritas", label: "Favoritas", href: "/recetas?tab=favoritas", count: favIds.size },
      ]} />
      {tab !== "favoritas" && <p className="text-[13px] text-muted">{DAY[tab].name}: {DAY[tab].short}.</p>}

      {recipes.length ? (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((r) => (
            <Card key={r.id} pad={false} className="flex items-start gap-2 p-3.5 hover:border-sage/50">
              <Link href={`/recetas/${r.id}`} className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-1.5 text-muted"><ChefHat size={15} />
                  <Badge tone={r.day_type === "A" ? "yellow" : "green"}>Día {r.day_type}</Badge>
                  {r.kind && <Badge tone="muted">{r.kind === "dulce" ? "Dulce" : "Salado"}</Badge>}
                </div>
                <div className="text-[14px] font-extrabold leading-snug">{r.title}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                  {r.prep_minutes != null && <span className="inline-flex items-center gap-1"><Clock size={12} /> {r.prep_minutes} min</span>}
                  {r.source === "community" && <span>De la comunidad</span>}
                </div>
              </Link>
              <FavoriteButton recipeId={r.id} on={favIds.has(r.id)} />
            </Card>
          ))}
        </div>
      ) : (
        <Card><Empty>{tab === "favoritas" ? "Toca el corazón de una receta para guardarla aquí." : "Aún no hay recetas publicadas para este día."}</Empty></Card>
      )}
    </div>
  );
}
