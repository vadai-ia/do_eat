import { notFound } from "next/navigation";
import { ChevronLeft, Plus, Save, Send, Trash2, Undo2, X } from "lucide-react";
import { adminDb } from "../../../_lib/server";
import { addIngredient, deleteRecipe, removeIngredient, setRecipeStatus, updateRecipe } from "../../actions";
import { Badge, BtnLink, Card, DayBadge, Empty, Field, Input, SectionTitle, Select, Textarea } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/form-bits";

const SECTION_LABEL: Record<string, string> = {
  proteina: "Proteína", verduras: "Verduras", frutas: "Frutas", desayuno: "Desayuno", colaciones: "Colaciones",
  comida: "Comida", cena: "Cena", do: "DO",
};

export default async function RecetaPage({ params }: PageProps<"/admin/contenido/recetas/[id]">) {
  const { id } = await params;
  const { db } = await adminDb();
  const { data: r } = await db.from("recipes").select("*").eq("id", id).maybeSingle();
  if (!r) notFound();
  const [{ data: ings }, { data: foods }] = await Promise.all([
    db.from("recipe_ingredients").select("id, quantity_text, foods(name, section)").eq("recipe_id", id).order("sort_order"),
    db.from("foods").select("id, name, section").eq("day_type", r.day_type).eq("is_active", true).neq("section", "dont").order("section").order("sort_order"),
  ]);
  const bySection = new Map<string, { id: string; name: string }[]>();
  for (const f of foods ?? []) bySection.set(f.section, [...(bySection.get(f.section) ?? []), f]);

  const status = r.status as string;
  return (
    <div className="animate-in">
      <BtnLink href="/admin/contenido" kind="ghost" small icon={ChevronLeft} className="mb-3">Recetas</BtnLink>
      <SectionTitle
        title={r.title}
        sub={<span className="flex flex-wrap items-center gap-2"><DayBadge day={r.day_type} />
          <Badge tone={status === "published" ? "green" : status === "pending_review" ? "yellow" : status === "rejected" ? "red" : "muted"}>
            {({ published: "Publicada", pending_review: "Por revisar", draft: "Borrador", rejected: "Rechazada" } as Record<string, string>)[status]}
          </Badge>
          {r.validation?.ok && <Badge tone="green">Validada contra la lista</Badge>}</span>}
        right={<>
          {status !== "published" && (
            <form action={setRecipeStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="published" />
              <Submit icon={<Send />} pendingText="Validando…">Validar y publicar</Submit></form>
          )}
          {status === "published" && (
            <form action={setRecipeStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="draft" />
              <Submit kind="soft" icon={<Undo2 />}>Despublicar</Submit></form>
          )}
          {status === "pending_review" && (
            <form action={setRecipeStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="rejected" />
              <ConfirmSubmit kind="ghost" icon={<X />} message="¿Rechazar esta receta?">Rechazar</ConfirmSubmit></form>
          )}
          <form action={deleteRecipe}><input type="hidden" name="id" value={r.id} />
            <ConfirmSubmit kind="danger" icon={<Trash2 />} message="¿Eliminar la receta? No se puede deshacer.">Eliminar</ConfirmSubmit></form>
        </>}
      />

      <div className="grid gap-3.5 lg:grid-cols-2">
        <Card>
          <div className="mb-2 font-extrabold">Ingredientes <span className="text-[12.5px] font-semibold text-muted">· solo de la lista del {r.day_type === "A" ? "Día A" : "Día B"}</span></div>
          {(ings ?? []).length === 0 && <Empty>Agrega al menos un ingrediente.</Empty>}
          {(ings ?? []).map((i) => {
            const f = i.foods as unknown as { name: string; section: string };
            return (
              <div key={i.id} className="flex items-center justify-between gap-2 border-t border-line py-2 text-[13.5px]">
                <span><b>{f.name}</b>{i.quantity_text && <span className="text-muted"> · {i.quantity_text}</span>} <Badge className="ml-1">{SECTION_LABEL[f.section] ?? f.section}</Badge></span>
                <form action={removeIngredient}><input type="hidden" name="id" value={i.id} />
                  <Submit small kind="ghost" icon={<Trash2 />} pendingText="…" aria-label="Quitar" /></form>
              </div>
            );
          })}
          <form action={addIngredient} className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
            <input type="hidden" name="recipe_id" value={r.id} />
            <Field label="Alimento">
              <Select name="food_id" defaultValue="" required>
                <option value="" disabled>Elige de la lista…</option>
                {[...bySection].map(([section, list]) => (
                  <optgroup key={section} label={SECTION_LABEL[section] ?? section}>
                    {list.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </optgroup>
                ))}
              </Select>
            </Field>
            <Field label="Cantidad"><Input name="quantity_text" placeholder="150 g" /></Field>
            <Submit small icon={<Plus />}>Agregar</Submit>
          </form>
        </Card>

        <Card>
          <div className="mb-2 font-extrabold">Receta</div>
          <form action={updateRecipe} className="grid gap-2.5 sm:grid-cols-2">
            <input type="hidden" name="id" value={r.id} />
            <Field label="Título" className="sm:col-span-2"><Input name="title" required defaultValue={r.title} /></Field>
            <Field label="Tipo">
              <Select name="kind" defaultValue={r.kind ?? ""}><option value="">—</option><option value="salado">Salado</option><option value="dulce">Dulce</option></Select>
            </Field>
            <Field label="Minutos"><Input name="prep_minutes" type="number" min={0} defaultValue={r.prep_minutes ?? ""} /></Field>
            <Field label="Descripción" className="sm:col-span-2"><Textarea name="description" defaultValue={r.description ?? ""} /></Field>
            <Field label="Paso a paso (uno por línea)" className="sm:col-span-2">
              <Textarea name="steps" defaultValue={((r.steps as string[]) ?? []).join("\n")} className="min-h-36" />
            </Field>
            <Field label="Receta del día (fecha)" hint="Aparece en el inicio de los clientes ese día"><Input name="featured_on" type="date" defaultValue={r.featured_on ?? ""} /></Field>
            <div className="flex items-end"><Submit icon={<Save />}>Guardar</Submit></div>
          </form>
          <div className="mt-3 text-[12px] text-muted">El día (A/B) no se cambia después de crearla para no mezclar ingredientes de días distintos.</div>
        </Card>
      </div>
    </div>
  );
}
