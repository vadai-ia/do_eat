import { Plus, Save, Trash2 } from "lucide-react";
import { adminDb } from "../_lib/server";
import { deleteLevel, saveLevel, savePointRule, saveSettings } from "./actions";
import { Badge, Card, Checkbox, Field, Input, SectionTitle } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/form-bits";
import { fechaCorta } from "@/lib/format";

export const metadata = { title: "Ajustes" };

export default async function AjustesPage() {
  const { db } = await adminDb();
  const [{ data: s }, { data: levels }, { data: rules }] = await Promise.all([
    db.from("app_settings").select("*").single(),
    db.from("levels").select("*").order("min_points"),
    db.from("point_rules").select("*").order("sort_order"),
  ]);

  return (
    <div className="animate-in">
      <SectionTitle title="Ajustes" sub="Todos los números de la plataforma son editables. Los valores iniciales son de ejemplo." />
      <div className="grid gap-3.5 xl:grid-cols-3">
        <Card className="self-start">
          <div className="mb-2 font-extrabold">General</div>
          {s ? (
            <form action={saveSettings} className="grid gap-2.5">
              <Field label="Preguntas a la IA por cliente al día" hint="Se reinicia a medianoche (hora de México). Se puede cambiar por cliente.">
                <Input name="ai_daily_limit_default" type="number" min={0} defaultValue={s.ai_daily_limit_default} />
              </Field>
              <Field label="Menú del plan individual cada (días)"><Input name="individual_menu_interval_days" type="number" min={1} defaultValue={s.individual_menu_interval_days} /></Field>
              <Field label="Mínimo de personas para confirmar un grupo"><Input name="group_min_default" type="number" min={0} defaultValue={s.group_min_default} /></Field>
              <Field label="Cupo máximo por grupo"><Input name="group_max_default" type="number" min={1} defaultValue={s.group_max_default} /></Field>
              <Checkbox name="bot_enabled" label="Bot de retroalimentación en los muros" defaultChecked={s.bot_enabled} />
              <div className="flex items-center justify-between gap-2">
                <Submit icon={<Save />}>Guardar</Submit>
                <span className="text-[11.5px] text-muted">Actualizado {fechaCorta(s.updated_at)}</span>
              </div>
            </form>
          ) : <div className="text-[13px] text-muted">Falta la fila de ajustes (corre el seed).</div>}
        </Card>

        <Card className="self-start">
          <div className="mb-2 font-extrabold">Niveles</div>
          {[...(levels ?? []), null].map((l) => (
            <div key={l?.id ?? "new"} className="flex items-end gap-2 border-t border-line py-2 first:border-t-0">
              <form action={saveLevel} className="flex flex-1 items-end gap-2">
                {l && <input type="hidden" name="id" value={l.id} />}
                <Field label={l ? "Nivel" : "Nuevo nivel"} className="flex-1"><Input name="name" required defaultValue={l?.name ?? ""} /></Field>
                <Field label="Desde pts" className="w-24"><Input name="min_points" type="number" min={0} defaultValue={l?.min_points ?? ""} /></Field>
                <Submit small kind={l ? "soft" : "primary"} icon={l ? <Save /> : <Plus />} pendingText="…" aria-label="Guardar" />
              </form>
              {l && (
                <form action={deleteLevel}><input type="hidden" name="id" value={l.id} />
                  <ConfirmSubmit small kind="ghost" icon={<Trash2 />} pendingText="…" message={`¿Eliminar el nivel ${l.name}?`} aria-label="Eliminar" /></form>
              )}
            </div>
          ))}
        </Card>

        <Card className="self-start">
          <div className="mb-1 font-extrabold">Puntos por acción</div>
          <div className="mb-2 text-[12px] text-muted">Cómo se otorga cada uno está pendiente de definir (OQ D1).</div>
          {[...(rules ?? []), null].map((r) => (
            <form key={r?.id ?? "new"} action={savePointRule} className="flex flex-wrap items-end gap-2 border-t border-line py-2 first:border-t-0">
              {r && <input type="hidden" name="id" value={r.id} />}
              <Field label={r ? "Acción" : "Nueva acción"} className="min-w-40 flex-1"><Input name="label" required defaultValue={r?.label ?? ""} /></Field>
              <Field label="Pts" className="w-20"><Input name="points" type="number" defaultValue={r?.points ?? ""} /></Field>
              <input type="hidden" name="sort_order" value={r?.sort_order ?? (rules?.length ?? 0) + 1} />
              <Checkbox name="is_active" label="" defaultChecked={r?.is_active ?? true} title="Activa" />
              <Submit small kind={r ? "soft" : "primary"} icon={r ? <Save /> : <Plus />} pendingText="…" aria-label="Guardar" />
              {r && !r.is_active && <Badge>inactiva</Badge>}
            </form>
          ))}
        </Card>
      </div>
    </div>
  );
}
