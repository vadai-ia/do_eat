import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui";

export type GroupRow = {
  id?: string; code?: string | null; name?: string; description?: string | null; modality?: string; coach?: string | null;
  starts_on?: string | null; capacity?: number | null; min_to_confirm?: number | null; enrollment_open?: boolean; is_active?: boolean;
};

/** Shared fields for create/edit. Defaults for capacity/minimum come from app_settings (editable in Ajustes). */
export function GroupFields({ g, defaults }: { g?: GroupRow; defaults: { min: number; max: number } }) {
  return (
    <>
      <Field label="Clave" hint="Ej. G-48"><Input name="code" defaultValue={g?.code ?? ""} /></Field>
      <Field label="Nombre"><Input name="name" required defaultValue={g?.name ?? ""} placeholder="Generación 48 · Noviembre" /></Field>
      <Field label="Coach"><Input name="coach" defaultValue={g?.coach ?? ""} /></Field>
      <Field label="Inicio"><Input name="starts_on" type="date" defaultValue={g?.starts_on ?? ""} /></Field>
      <Field label="Modalidad">
        <Select name="modality" defaultValue={g?.modality ?? "virtual"}>
          <option value="virtual">Virtual</option>
          <option value="presencial">Presencial</option>
        </Select>
      </Field>
      <Field label="Cupo máximo"><Input name="capacity" type="number" min={1} defaultValue={g?.capacity ?? defaults.max} /></Field>
      <Field label="Mínimo para confirmar"><Input name="min_to_confirm" type="number" min={0} defaultValue={g?.min_to_confirm ?? defaults.min} /></Field>
      <Field label="Descripción" className="sm:col-span-2"><Textarea name="description" defaultValue={g?.description ?? ""} /></Field>
      <div className="flex flex-col gap-2 pt-5">
        <Checkbox name="enrollment_open" label="Inscripción abierta" defaultChecked={g?.enrollment_open ?? false} />
        <Checkbox name="is_active" label="Grupo activo" defaultChecked={g?.is_active ?? true} />
      </div>
    </>
  );
}
