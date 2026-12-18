import Link from "next/link";
import { Plus, Trash2, Video, MapPin, Pencil } from "lucide-react";
import { adminDb } from "../_lib/server";
import { saveSession, deleteSession } from "./actions";
import { Badge, Card, Empty, Field, Input, Select, SectionTitle, TabLinks, Table, Textarea } from "@/components/ui";
import { Submit, ConfirmSubmit } from "@/components/form-bits";
import { Modal, ModalActions, ModalButton } from "@/components/modal";
import { fechaCorta, hora, isoToLocalInput } from "@/lib/format";

export const metadata = { title: "Agenda y cupos" };

export default async function AgendaPage({ searchParams }: PageProps<"/admin/agenda">) {
  const { db } = await adminDb();
  const sp = await searchParams;
  const tab = sp.tab === "pasadas" ? "pasadas" : sp.tab === "cupos" ? "cupos" : "proximas";
  const editId = typeof sp.editar === "string" ? sp.editar : null;
  const listHref = tab === "proximas" ? "/admin/agenda" : `/admin/agenda?tab=${tab}`;
  const now = new Date().toISOString();

  const q = db.from("sessions").select("id, group_id, title, description, starts_at, ends_at, modality, coach, location_or_url, recording_url, groups(code, name)");
  const [{ data: sessions, error }, { data: groups }, { data: editing }] = await Promise.all([
    tab === "pasadas" ? q.lt("starts_at", now).order("starts_at", { ascending: false }).limit(50) : q.gte("starts_at", now).order("starts_at"),
    db.from("groups").select("id, code, name, coach, modality").eq("is_active", true).order("starts_on", { ascending: false }),
    editId ? db.from("sessions").select("*").eq("id", editId).single() : Promise.resolve({ data: null }),
  ]);
  if (error) throw new Error(error.message);

  return (
    <div className="animate-in">
      <SectionTitle
        title="Agenda y cupos"
        sub="Sesiones y lugares de cada generación. Los clientes ven las sesiones de sus generaciones en su inicio."
        right={
          <ModalButton label="Nueva sesión" icon={<Plus />} title="Nueva sesión" wide defaultOpen={sp.nuevo === "1"} closeHref={listHref}>
            <SessionForm groups={groups ?? []} />
          </ModalButton>
        }
      />

      {editing && (
        <Modal key={editing.id} title="Editar sesión" wide defaultOpen closeHref={listHref}>
          <SessionForm groups={groups ?? []} editing={editing} />
        </Modal>
      )}

      <TabLinks value={tab} tabs={[
        { id: "proximas", label: "Próximas", href: "/admin/agenda" },
        { id: "pasadas", label: "Pasadas", href: "/admin/agenda?tab=pasadas" },
        { id: "cupos", label: "Cupos", href: "/admin/agenda?tab=cupos" },
      ]} />

      {tab === "cupos" ? <Cupos db={db} /> : (
      <Card pad={false} className="mt-3">
        {(sessions ?? []).length === 0 ? <Empty>No hay sesiones {tab === "proximas" ? "próximas" : "pasadas"}.</Empty> : (
          <Table head={["Fecha", "Sesión", "Grupo", "Modalidad", "Coach", ""]}>
            {(sessions ?? []).map((s) => {
              const g = s.groups as unknown as { code: string | null; name: string } | null;
              return (
                <tr key={s.id}>
                  <td className="tnum whitespace-nowrap text-muted">{fechaCorta(s.starts_at)} · {hora(s.starts_at)}</td>
                  <td><b>{s.title}</b>{s.recording_url && <Badge tone="sage" className="ml-2">grabada</Badge>}</td>
                  <td>{g ? (g.code ?? g.name) : <span className="text-muted">General</span>}</td>
                  <td>
                    <span className="inline-flex items-center gap-1.5">
                      {s.modality === "virtual" ? <Video size={14} className="text-sage" /> : <MapPin size={14} className="text-sage" />}
                      {s.modality === "virtual" ? "Virtual" : "Presencial"}
                    </span>
                  </td>
                  <td>{s.coach ?? "—"}</td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <Link scroll={false} href={`${listHref}${tab === "pasadas" ? "&" : "?"}editar=${s.id}`} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-sage hover:text-sage-ink"><Pencil size={13} /> Editar</Link>
                      <form action={deleteSession}>
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmSubmit small kind="danger" icon={<Trash2 />} message={`¿Eliminar "${s.title}"?`} pendingText="…">Eliminar</ConfirmSubmit>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      )}
    </div>
  );
}

type Db = Awaited<ReturnType<typeof adminDb>>["db"];

/** Seats per active generation: members vs. capacity and minimum to confirm (both edited in Generaciones). */
async function Cupos({ db }: { db: Db }) {
  const { data, error } = await db.from("groups")
    .select("id, code, name, starts_on, modality, coach, capacity, min_to_confirm, enrollment_open, group_members(count)")
    .eq("is_active", true).order("starts_on", { nullsFirst: false });
  if (error) throw new Error(error.message);
  const rows = (data ?? []).map((g) => ({ ...g, members: (g.group_members as unknown as { count: number }[])[0]?.count ?? 0 }));
  return (
    <Card pad={false} className="mt-3">
      {rows.length === 0 ? <Empty>No hay generaciones activas.</Empty> : (
        <Table head={["Generación", "Inicio", "Modalidad", "Lugares", "Estado", "Inscripción"]} minWidth={720}>
          {rows.map((g) => {
            const cap = g.capacity ?? null;
            const min = g.min_to_confirm ?? 0;
            const full = cap !== null && g.members >= cap;
            const pct = cap ? Math.min(100, Math.round((g.members / cap) * 100)) : 0;
            return (
              <tr key={g.id}>
                <td><Link href={`/admin/grupos/${g.id}`} className="font-bold hover:text-sage-ink">{g.code ? `${g.code} · ` : ""}{g.name}</Link>
                  {g.coach && <div className="text-xs text-muted">coach {g.coach}</div>}</td>
                <td className="tnum whitespace-nowrap text-muted">{fechaCorta(g.starts_on)}</td>
                <td>{g.modality === "virtual" ? "Virtual" : "Presencial"}</td>
                <td className="min-w-40">
                  <div className="tnum text-[13px] font-bold">{g.members}{cap !== null ? ` de ${cap}` : ""}{cap !== null && !full ? <span className="font-normal text-muted"> · {cap - g.members} libres</span> : null}</div>
                  {cap !== null && (
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-panel2">
                      <div className={full ? "h-full bg-red" : g.members >= min ? "h-full bg-green" : "h-full bg-yellow"} style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </td>
                <td>
                  {full ? <Badge tone="red">Lleno</Badge>
                    : g.members >= min ? <Badge tone="green">Mínimo alcanzado</Badge>
                    : <Badge tone="yellow">Faltan {min - g.members} para el mínimo</Badge>}
                </td>
                <td>{g.enrollment_open ? <Badge tone="green">Abierta</Badge> : <Badge>Cerrada</Badge>}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </Card>
  );
}

type GroupOption = { id: string; code: string | null; name: string };
type SessionRow = {
  id: string; group_id: string | null; title: string; coach: string | null; starts_at: string; ends_at: string | null;
  modality: string; location_or_url: string | null; recording_url: string | null; description: string | null;
};

/** Create/edit form shown inside the "Nueva sesión" and "Editar sesión" modals. */
function SessionForm({ groups, editing }: { groups: GroupOption[]; editing?: SessionRow | null }) {
  return (
    <form action={saveSession} className="grid gap-3 sm:grid-cols-2">
      {editing && <input type="hidden" name="id" value={editing.id} />}
      <Field label="Título"><Input name="title" required autoFocus defaultValue={editing?.title ?? ""} placeholder="Sesión 1 · Inicio" /></Field>
      <Field label="Grupo">
        <Select name="group_id" defaultValue={editing?.group_id ?? ""}>
          <option value="">Sin grupo (general)</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.code ? `${g.code} · ` : ""}{g.name}</option>)}
        </Select>
      </Field>
      <Field label="Inicio"><Input name="starts_at" type="datetime-local" required defaultValue={isoToLocalInput(editing?.starts_at)} /></Field>
      <Field label="Fin (opcional)"><Input name="ends_at" type="datetime-local" defaultValue={isoToLocalInput(editing?.ends_at)} /></Field>
      <Field label="Coach"><Input name="coach" defaultValue={editing?.coach ?? ""} placeholder="Rudy / Vero" /></Field>
      <Field label="Modalidad">
        <Select name="modality" defaultValue={editing?.modality ?? "virtual"}>
          <option value="virtual">Virtual</option>
          <option value="presencial">Presencial</option>
        </Select>
      </Field>
      <Field label="Liga de Zoom o dirección" className="sm:col-span-2"><Input name="location_or_url" defaultValue={editing?.location_or_url ?? ""} /></Field>
      <Field label="Grabación (URL)" className="sm:col-span-2"><Input name="recording_url" defaultValue={editing?.recording_url ?? ""} /></Field>
      <Field label="Descripción" className="sm:col-span-2"><Textarea name="description" defaultValue={editing?.description ?? ""} /></Field>
      <ModalActions>
        <Submit icon={<Plus />}>{editing ? "Guardar cambios" : "Crear sesión"}</Submit>
      </ModalActions>
    </form>
  );
}
