import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { clientDb } from "../../_lib/server";
import { RecipeForm, type FoodOption } from "./recipe-form";
import { SectionTitle } from "@/components/ui";
import { aiConfigured } from "@/lib/ai/claude";
import { todayISO } from "@/lib/format";

export const metadata = { title: "Receta con IA" };

const SECTIONS = ["proteina", "desayuno", "comida", "cena", "colaciones", "verduras", "frutas", "do"];

export default async function RecetaIA() {
  const { db, user } = await clientDb();
  const [foods, dayLog] = await Promise.all([
    db.from("foods").select("id, day_type, section, name, sort_order").neq("section", "dont").order("sort_order"),
    db.from("day_logs").select("day_type").eq("user_id", user.id).eq("date", todayISO()).maybeSingle(),
  ]);
  if (foods.error) throw new Error(foods.error.message);
  const options = ((foods.data ?? []) as (FoodOption & { sort_order: number })[])
    .sort((a, b) => SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section) || a.sort_order - b.sort_order);

  return (
    <div className="space-y-3.5">
      <Link href="/recetas" className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink"><ArrowLeft size={14} /> Recetas</Link>
      <SectionTitle title="Receta con IA" sub="Dinos qué tienes y te armamos una receta solo con alimentos de tu lista. Cuenta como una pregunta del día." />
      <RecipeForm foods={options} defaultDay={(dayLog.data?.day_type as "A" | "B" | undefined) ?? "A"} ready={aiConfigured()} />
    </div>
  );
}
