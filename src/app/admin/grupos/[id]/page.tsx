import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart3, ChevronLeft, Lock, Pencil, Plus, Save, Trash2, Unlock, UserMinus, UserPlus } from "lucide-react";
import { adminDb } from "../../_lib/server";
import { addMember, createPoll, deletePoll, removeMember, setPollClosed, updateGroup } from "../actions";
import { GroupFields } from "../group-form";
import { Avatar, Badge, BtnLink, Card, CardTitle, Empty, Field, Input, SectionTitle, Select, Table, Textarea } from "@/components/ui";
import { PollResults, pollData, pollOpen } from "@/components/poll-results";
import { Submit, ConfirmSubmit } from "@/components/form-bits";
import { CardHeader, ModalActions, ModalButton } from "@/components/modal";
import { fechaCorta, hora } from "@/lib/format";

export default async function GrupoPage({ params }: PageProps<"/admin/grupos/[id]">) {
  const { id } = await params;
  const { db } = await adminDb();
  const [{ data: g }, { data: members }, { data: clients }, { data: sessions }, { data: settings }, { data: polls }] = await Promise.all([
    db.from("groups").select("*").eq("id", id).maybeSingle(),
    db.from("group_members").select("user_id, joined_at, profiles!group_members_user_id_fkey(id, full_name, email, plan_type, is_active)").eq("group_id", id),
    db.from("profiles").select("id, full_name, email").eq("role", "user").eq("is_active", true).order("full_name"),
    db.from("sessions").select("id, title, starts_at, modality").eq("group_id", id).order("starts_at"),
    db.from("app_settings").select("group_min_default, group_max_default").single(),
    db.from("polls").select("id, question, closes_at, is_closed, created_at").eq("group_id", id).order("created_at", { ascending: false }),
  ]);
  if (!g) notFound();
  const pollIds = (polls ?? []).map((p) => p.id);
  const [{ data: pOpts }, { data: pVotes }] = pollIds.length
    ? await Promise.all([
        db.from("poll_options").select("id, poll_id, label").in("poll_id", pollIds).order("sort_order"),
        db.from("poll_votes").select("poll_id, option_id, user_id").in("poll_id", pollIds),
      ])
    : [{ data: [] }, { data: [] }];
  const { optionsOf, counts } = pollData(pOpts ?? [], pVotes ?? []);

  const memberIds = (members ?? []).map((m) => m.user_id);
  const { data: inbody } = memberIds.length
    ? await db.from("inbody_entries").select("user_id, measured_at, weight_kg, body_fat_pct").in("user_id", memberIds).order("measured_at")
    : { data: [] as { user_id: string; measured_at: string; weight_kg: number | null; body_fat_pct: number | null }[] };
  const { data: points } = memberIds.length
    ? await db.from("points_ledger").select("user_id, delta").in("user_id", memberIds)
    : { data: [] as { user_id: string; delta: number }[] };

  const firstLast = (uid: string) => {
    const rows = (inbody ?? []).filter((r) => r.user_id === uid);
    return { first: rows[0], last: rows.at(-1) };
  };
  const pts = (uid: string) => (points ?? []).filter((p) => p.user_id === uid).reduce((a, p) => a + p.delta, 0);
  const available = (clients ?? []).filter((c) => !memberIds.includes(c.id));
  const defaults = { min: settings?.group_min_default ?? 0, max: settings?.group_max_default ?? 0 };

  return (
    <div className="animate-in">
      <BtnLink href="/admin/grupos" kind="ghost" small icon={ChevronLeft} className="mb-3">Generaciones</BtnLink>
      <SectionTitle
        title={`${g.code ? `${g.code} · ` : ""}${g.name}`}
        sub={`${g.modality === "virtual" ? "Virtual" : "Presencial"}${g.coach ? ` · coach ${g.coach}` : ""} · inicio ${fechaCorta(g.starts_on)} · ${memberIds.length}${g.capacity ? ` de ${g.capacity}` : ""} personas`}
        right={<>{g.enrollment_open ? <Badge tone="green">Inscripción abierta</Badge> : <Badge>Inscripción cerrada</Badge>}{!g.is_active && <Badge tone="red">Inactivo</Badge>}</>}
      />

      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-3.5">
          <Card pad={false}>
            <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-2">
              <span className="font-extrabold">Integrantes</span>
              <ModalButton label="Agregar integrante" icon={<UserPlus />} kind="soft" small title="Agregar integrante" description={`${g.code ? `${g.code} · ` : ""}${g.name}`}>
                {available.length === 0 ? (
                  <Empty>Todos los clientes activos ya están en esta generación.</Empty>
                ) : (
                  <form action={addMember} className="grid gap-3">
                    <input type="hidden" name="group_id" value={g.id} />
                    <Field label="Cliente">
                      <Select name="user_id" required defaultValue="">
                        <option value="" disabled>Elige…</option>
                        {available.map((c) => <option key={c.id} value={c.id}>{c.full_name || c.email}</option>)}
                      </Select>
                    </Field>
                    <ModalActions><Submit icon={<UserPlus />} pendingText="Agregando…">Agregar</Submit></ModalActions>
                  </form>
                )}
              </ModalButton>
            </div>
            {(members ?? []).length === 0 ? <Empty>Esta generación aún no tiene integrantes.</Empty> : (
              <Table head={["Integrante", "Plan", "Puntos", "Grasa", "Peso", ""]} minWidth={620}>
                {(members ?? []).map((m) => {
                  const p = m.profiles as unknown as { id: string; full_name: string; email: string | null; plan_type: string | null; is_active: boolean };
                  const { first, last } = firstLast(m.user_id);
                  return (
                    <tr key={m.user_id}>
                      <td>
                        <Link href={`/admin/clientes/${p.id}`} className="flex items-center gap-2.5 font-semibold hover:text-sage-ink">
                          <Avatar name={p.full_name || p.email || "?"} size={28} />{p.full_name || p.email}
                          {!p.is_active && <Badge tone="red">inactivo</Badge>}
                        </Link>
                      </td>
                      <td>{p.plan_type ? <Badge tone="sage">{p.plan_type === "GROUP" ? "Grupo" : "Individual"}</Badge> : "—"}</td>
                      <td className="tnum text-yellow">{pts(m.user_id)}</td>
                      <td className="tnum text-green">{first?.body_fat_pct != null ? `${first.body_fat_pct} → ${last?.body_fat_pct} %` : "—"}</td>
                      <td className="tnum text-green">{first?.weight_kg != null ? `${first.weight_kg} → ${last?.weight_kg} kg` : "—"}</td>
                      <td>
                        <form action={removeMember} className="flex justify-end">
                          <input type="hidden" name="group_id" value={g.id} />
                          <input type="hidden" name="user_id" value={m.user_id} />
                          <ConfirmSubmit small kind="ghost" icon={<UserMinus />} pendingText="…" message={`¿Quitar a ${p.full_name || p.email} de la generación? Sus datos se conservan.`}>Quitar</ConfirmSubmit>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </Card>

          <Card>
            <CardHeader title={<span className="inline-flex items-center gap-1.5"><BarChart3 size={16} /> Encuestas</span>}>
              <ModalButton label="Nueva encuesta" icon={<Plus />} kind="soft" small title="Nueva encuesta"
                description="Los integrantes votan una opción. Ganar una encuesta no agrega nada a la lista oficial de alimentos: tú decides después.">
                <form action={createPoll} className="grid gap-3">
                  <input type="hidden" name="group_id" value={g.id} />
                  <Field label="Pregunta"><Input name="question" maxLength={200} required placeholder="¿Qué receta subimos la próxima semana?" /></Field>
                  <Field label="Opciones" hint="Una por línea, de 2 a 10."><Textarea name="options" rows={5} required /></Field>
                  <Field label="Cierra (opcional)" hint="Vacío = abierta hasta que la cierres."><Input name="closes_at" type="datetime-local" /></Field>
                  <ModalActions><Submit icon={<Plus />} pendingText="Creando…">Crear y avisar al grupo</Submit></ModalActions>
                </form>
              </ModalButton>
            </CardHeader>
            {(polls ?? []).length === 0 && <Empty>Sin encuestas.</Empty>}
            <div className="space-y-4">
              {(polls ?? []).map((p) => {
                const open = pollOpen(p);
                return (
                  <div key={p.id} className="border-t border-line pt-3">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <b className="text-[13.5px]">{p.question}</b>
                      {open ? <Badge tone="green">Abierta</Badge> : <Badge>Cerrada</Badge>}
                      <span className="text-xs text-muted">{fechaCorta(p.created_at)}{p.closes_at ? ` · cierra ${fechaCorta(p.closes_at)} ${hora(p.closes_at)}` : ""}</span>
                      <span className="ml-auto flex gap-1.5">
                        <form action={setPollClosed}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="closed" value={open ? "1" : "0"} />
                          <Submit small kind="ghost" icon={open ? <Lock /> : <Unlock />} pendingText="…">{open ? "Cerrar" : "Reabrir"}</Submit></form>
                        <form action={deletePoll}><input type="hidden" name="id" value={p.id} />
                          <ConfirmSubmit small kind="ghost" icon={<Trash2 />} pendingText="…" message="¿Borrar esta encuesta y sus votos?">Borrar</ConfirmSubmit></form>
                      </span>
                    </div>
                    <PollResults options={optionsOf.get(p.id) ?? []} counts={counts} />
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardTitle href={`/admin/agenda?nuevo=1`} linkLabel="Nueva sesión">Sesiones de la generación</CardTitle>
            {(sessions ?? []).length === 0 && <Empty>Sin sesiones.</Empty>}
            {(sessions ?? []).map((s, i) => (
              <div key={s.id} className={`flex justify-between gap-2 py-2 text-[13px] ${i ? "border-t border-line" : ""}`}>
                <span><b>{s.title}</b> <span className="text-muted">· {s.modality === "virtual" ? "Virtual" : "Presencial"}</span></span>
                <span className="tnum text-muted">{fechaCorta(s.starts_at)} {hora(s.starts_at)}</span>
              </div>
            ))}
          </Card>
        </div>

        <Card className="self-start">
          <CardHeader title="Datos de la generación">
            <ModalButton label="Editar generación" icon={<Pencil />} kind="ghost" small wide title="Editar generación">
              <form action={updateGroup} className="grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={g.id} />
                <GroupFields g={g} defaults={defaults} />
                <ModalActions><Submit icon={<Save />}>Guardar</Submit></ModalActions>
              </form>
            </ModalButton>
          </CardHeader>
          {g.description && <div className="mb-3 whitespace-pre-line text-[13px] text-muted">{g.description}</div>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
            {[
              ["Clave", g.code],
              ["Coach", g.coach],
              ["Inicio", g.starts_on ? fechaCorta(g.starts_on) : null],
              ["Modalidad", g.modality === "virtual" ? "Virtual" : "Presencial"],
              ["Cupo máximo", g.capacity != null ? String(g.capacity) : null],
              ["Mínimo para confirmar", g.min_to_confirm != null ? String(g.min_to_confirm) : null],
              ["Inscripción", g.enrollment_open ? "Abierta" : "Cerrada"],
              ["Estado", g.is_active ? "Activo" : "Inactivo"],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-semibold">{v || <span className="font-normal text-muted">—</span>}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
