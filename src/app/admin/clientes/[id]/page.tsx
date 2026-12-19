import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil, Save, Scale, Trash2, Power, Plus } from "lucide-react";
import { adminDb } from "../../_lib/server";
import { addInbody, adjustPoints, deleteInbody, setActive, updateInterpretation, updateProfile } from "../actions";
import { Avatar, Badge, BtnLink, Card, Empty, Field, Input, KPI, SectionTitle, Select, Table, Textarea } from "@/components/ui";
import { Submit, ConfirmSubmit } from "@/components/form-bits";
import { CardHeader, ModalActions, ModalButton } from "@/components/modal";
import { InbodyChart } from "@/components/inbody-chart";
import { fechaCorta, mxn, todayISO } from "@/lib/format";

const STATUS_LABEL: Record<string, string> = { active: "Activa", trialing: "Prueba", past_due: "Pago vencido", canceled: "Cancelada", unpaid: "Sin pagar", incomplete: "Incompleta", incomplete_expired: "Expirada", paused: "Pausada" };

function age(birth: string | null) {
  if (!birth) return null;
  const [y, m, d] = birth.split("-").map(Number);
  const [ty, tm, td] = todayISO().split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

export default async function ClientePage({ params }: PageProps<"/admin/clientes/[id]">) {
  const { id } = await params;
  const { db, user } = await adminDb();
  const [{ data: p }, { data: inbody }, { data: groups }, { data: payments }, { data: subs }, { data: points }, { data: settings }, { data: weights }] = await Promise.all([
    db.from("profiles").select("*").eq("id", id).maybeSingle(),
    db.from("inbody_entries").select("*").eq("user_id", id).order("measured_at", { ascending: false }),
    db.from("group_members").select("groups(id, code, name)").eq("user_id", id),
    db.from("payments").select("id, amount_mxn, method, status, created_at, plans(name)").eq("user_id", id).order("created_at", { ascending: false }).limit(10),
    db.from("subscriptions").select("id, status, current_period_end, cancel_at_period_end, plans(name)").eq("user_id", id),
    db.from("points_ledger").select("id, delta, reason, created_at").eq("user_id", id).order("created_at", { ascending: false }),
    db.from("app_settings").select("ai_daily_limit_default").single(),
    db.from("weight_logs").select("logged_at, weight_kg").eq("user_id", id).order("logged_at").limit(200),
  ]);
  if (!p) notFound();

  const totalPoints = (points ?? []).reduce((a, r) => a + r.delta, 0);
  const latest = inbody?.[0];
  const first = inbody?.at(-1);
  const years = age(p.birth_date);
  // InBody + weight the client logged at home, oldest first (InBody dates are date-only: anchored at noon).
  const chartData = [
    ...(inbody ?? []).map((r) => ({ at: new Date(`${r.measured_at}T12:00:00`).getTime(), d: fechaCorta(r.measured_at), peso: r.weight_kg, grasa: r.body_fat_pct, casa: null })),
    ...(weights ?? []).map((w) => ({ at: new Date(w.logged_at).getTime(), d: fechaCorta(w.logged_at), peso: null, grasa: null, casa: Number(w.weight_kg) })),
  ].sort((a, b) => a.at - b.at).map(({ d, peso, grasa, casa }) => ({ d, peso, grasa, casa }));

  return (
    <div className="animate-in">
      <BtnLink href="/admin/clientes" kind="ghost" small icon={ChevronLeft} className="mb-3">Clientes</BtnLink>
      <SectionTitle
        title={<span className="flex items-center gap-3"><Avatar name={p.full_name || p.email || "?"} size={40} />{p.full_name || "Sin nombre"}</span>}
        sub={`${p.email ?? ""}${years !== null ? ` · ${years} años` : ""}${p.height_cm ? ` · ${p.height_cm} cm` : ""}`}
        right={<>
          {p.is_active ? <Badge tone="green">Activo</Badge> : <Badge tone="red">Inactivo{p.deactivated_at ? ` desde ${fechaCorta(p.deactivated_at)}` : ""}</Badge>}
          {p.role === "admin" && <Badge tone="purple">Admin</Badge>}
          {p.id !== user.id && (
            <form action={setActive}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="active" value={p.is_active ? "false" : "true"} />
              <ConfirmSubmit small kind={p.is_active ? "danger" : "ok"} icon={<Power />} pendingText="…"
                message={p.is_active ? "Al desactivarlo pierde el acceso de inmediato. Sus datos se conservan. ¿Continuar?" : "¿Reactivar el acceso?"}>
                {p.is_active ? "Desactivar" : "Reactivar"}
              </ConfirmSubmit>
            </form>
          )}
        </>}
      />

      <div className="mb-3.5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KPI label="Peso" value={latest?.weight_kg != null ? `${latest.weight_kg} kg` : "—"} tone="green" icon={Scale}
          sub={first && latest && first.id !== latest.id && first.weight_kg != null && latest.weight_kg != null ? `${(latest.weight_kg - first.weight_kg).toFixed(1)} kg desde ${fechaCorta(first.measured_at)}` : "InBody"} />
        <KPI label="Grasa corporal" value={latest?.body_fat_pct != null ? `${latest.body_fat_pct} %` : "—"} tone="green"
          sub={first && latest && first.id !== latest.id && first.body_fat_pct != null && latest.body_fat_pct != null ? `${(latest.body_fat_pct - first.body_fat_pct).toFixed(1)} pts` : "InBody"} />
        <KPI label="Puntos" value={totalPoints} tone="yellow" />
        <KPI label="Grupos" value={(groups ?? []).length} tone="sage"
          sub={(groups ?? []).map((g) => { const x = g.groups as unknown as { code: string | null; name: string }; return x.code ?? x.name; }).join(", ") || "sin grupo"} />
      </div>

      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-3.5">
          <Card>
            <CardHeader title="Mediciones InBody">
              <ModalButton label="Capturar medición" icon={<Plus />} kind="soft" small title="Capturar medición InBody" description={p.full_name || p.email || undefined}>
                <form action={addInbody} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <input type="hidden" name="user_id" value={p.id} />
                  <Field label="Fecha"><Input name="measured_at" type="date" required defaultValue={todayISO()} /></Field>
                  <Field label="Peso kg"><Input name="weight_kg" inputMode="decimal" /></Field>
                  <Field label="Grasa %"><Input name="body_fat_pct" inputMode="decimal" /></Field>
                  <Field label="Músculo kg"><Input name="skeletal_muscle_kg" inputMode="decimal" /></Field>
                  <Field label="Visceral"><Input name="visceral_fat" inputMode="decimal" /></Field>
                  <Field label="Agua %"><Input name="body_water_pct" inputMode="decimal" /></Field>
                  <Field label="Interpretación (la ve el cliente)" className="col-span-2 sm:col-span-3"><Textarea name="interpretation" /></Field>
                  <ModalActions><Submit icon={<Plus />}>Capturar medición</Submit></ModalActions>
                </form>
              </ModalButton>
            </CardHeader>
            {chartData.length > 1 && <InbodyChart data={chartData} />}
            {(inbody ?? []).length === 0 ? <Empty>Sin mediciones todavía.</Empty> : (
              <div className="mt-3 space-y-2.5">
                {(inbody ?? []).map((r) => (
                  <div key={r.id} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <b className="tnum">{fechaCorta(r.measured_at)}</b>
                      <span className="tnum text-muted">
                        {r.weight_kg ?? "—"} kg · {r.body_fat_pct ?? "—"} % grasa · {r.skeletal_muscle_kg ?? "—"} kg músculo · visceral {r.visceral_fat ?? "—"} · agua {r.body_water_pct ?? "—"} %
                      </span>
                      <span className="flex items-center gap-1.5">
                        <ModalButton label="Interpretación" icon={<Pencil />} kind="ghost" small title={`Interpretación · ${fechaCorta(r.measured_at)}`} description="La ve el cliente junto a su medición.">
                          <form action={updateInterpretation} className="grid gap-3">
                            <input type="hidden" name="id" value={r.id} />
                            <Textarea name="interpretation" defaultValue={r.interpretation ?? ""} placeholder="Interpretación del admin" className="min-h-32" />
                            <ModalActions><Submit icon={<Save />}>Guardar</Submit></ModalActions>
                          </form>
                        </ModalButton>
                        <form action={deleteInbody}>
                          <input type="hidden" name="id" value={r.id} />
                          <ConfirmSubmit small kind="ghost" icon={<Trash2 />} pendingText="…" message="¿Borrar esta medición?">Borrar</ConfirmSubmit>
                        </form>
                      </span>
                    </div>
                    <div className="mt-2 whitespace-pre-line text-[13px] text-muted">
                      {r.interpretation || <span className="italic">Sin interpretación.</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card pad={false}>
            <div className="p-4 pb-2 font-extrabold">Pagos y suscripción</div>
            {(subs ?? []).map((s) => (
              <div key={s.id} className="flex flex-wrap justify-between gap-2 border-t border-line px-4 py-2 text-[13px]">
                <span>Suscripción · {(s.plans as unknown as { name: string } | null)?.name ?? "—"}</span>
                <span><Badge tone={s.status === "active" || s.status === "trialing" ? "green" : s.status === "past_due" ? "yellow" : "red"}>{STATUS_LABEL[s.status] ?? s.status}</Badge>
                  <span className="ml-2 text-muted">{s.cancel_at_period_end ? "cancela" : "renueva"} {fechaCorta(s.current_period_end)}</span></span>
              </div>
            ))}
            {(payments ?? []).length === 0 && (subs ?? []).length === 0 ? <Empty>Sin pagos registrados.</Empty> : (
              <Table head={["Fecha", "Plan", "Método", "Monto", "Estatus"]} minWidth={520}>
                {(payments ?? []).map((x) => (
                  <tr key={x.id}>
                    <td className="tnum">{fechaCorta(x.created_at)}</td>
                    <td>{(x.plans as unknown as { name: string } | null)?.name ?? "—"}</td>
                    <td>{({ card: "Tarjeta", transfer: "Transferencia", cash: "Efectivo", subscription: "Suscripción" } as Record<string, string>)[x.method]}</td>
                    <td className="tnum font-bold">{mxn(x.amount_mxn)}</td>
                    <td><Badge tone={x.status === "paid" ? "green" : x.status === "pending" ? "yellow" : "red"}>{({ paid: "Pagado", pending: "Por confirmar", failed: "Fallido", refunded: "Reembolsado" } as Record<string, string>)[x.status]}</Badge></td>
                  </tr>
                ))}
              </Table>
            )}
            <div className="px-4 py-2"><Link href="/admin/pagos" className="text-xs text-sage hover:text-sage-ink">Ir a Pagos →</Link></div>
          </Card>

          <Card>
            <CardHeader title="Puntos">
              <ModalButton label="Ajustar puntos" icon={<Plus />} kind="soft" small title="Ajustar puntos" description="Usa un número negativo para restar.">
                <form action={adjustPoints} className="grid grid-cols-[8rem_1fr] gap-3">
                  <input type="hidden" name="user_id" value={p.id} />
                  <Field label="Puntos (+/−)"><Input name="delta" type="number" required /></Field>
                  <Field label="Motivo"><Input name="reason" placeholder="Ajuste manual" /></Field>
                  <ModalActions><Submit icon={<Plus />}>Registrar</Submit></ModalActions>
                </form>
              </ModalButton>
            </CardHeader>
            {(points ?? []).length === 0 && <Empty>Sin movimientos de puntos.</Empty>}
            {(points ?? []).slice(0, 10).map((r) => (
              <div key={r.id} className="flex justify-between border-t border-line py-1.5 text-[13px]">
                <span>{r.reason} <span className="text-muted">· {fechaCorta(r.created_at)}</span></span>
                <b className={`tnum ${r.delta >= 0 ? "text-yellow" : "text-red"}`}>{r.delta > 0 ? "+" : ""}{r.delta}</b>
              </div>
            ))}
          </Card>
        </div>

        <Card className="self-start">
          <CardHeader title="Perfil del cliente">
            <ModalButton label="Editar perfil" icon={<Pencil />} kind="ghost" small wide title="Editar perfil" description={p.email ?? undefined}>
              <form action={updateProfile} className="grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={p.id} />
                <Field label="Nombre"><Input name="full_name" defaultValue={p.full_name} /></Field>
                <Field label="Teléfono"><Input name="phone" defaultValue={p.phone ?? ""} /></Field>
                <Field label="Estatura (cm)"><Input name="height_cm" inputMode="decimal" defaultValue={p.height_cm ?? ""} /></Field>
                <Field label="Fecha de nacimiento" hint="La edad se calcula sola (pendiente OQ B3)"><Input name="birth_date" type="date" defaultValue={p.birth_date ?? ""} /></Field>
                <Field label="Status actual"><Input name="current_status" defaultValue={p.current_status ?? ""} /></Field>
                <Field label="Plan">
                  <Select name="plan_type" defaultValue={p.plan_type ?? ""}>
                    <option value="">Sin definir</option>
                    <option value="GROUP">Grupo</option>
                    <option value="INDIVIDUAL">Individual</option>
                  </Select>
                </Field>
                <Field label="Fecha de arranque"><Input name="start_date" type="date" defaultValue={p.start_date ?? ""} /></Field>
                <Field label="Fecha de revisión"><Input name="review_date" type="date" defaultValue={p.review_date ?? ""} /></Field>
                <Field label="Límite diario de preguntas IA" hint={`Vacío = valor general (${settings?.ai_daily_limit_default ?? "—"})`}>
                  <Input name="ai_daily_limit" type="number" min={0} defaultValue={p.ai_daily_limit ?? ""} />
                </Field>
                <Field label="Acceso manual hasta" hint="Para pagos fuera de Stripe (pendiente OQ E4)"><Input name="manual_access_until" type="date" defaultValue={p.manual_access_until ?? ""} /></Field>
                <Field label="Rol">
                  <Select name="role" defaultValue={p.role}>
                    <option value="user">Cliente</option>
                    <option value="admin">Admin</option>
                  </Select>
                </Field>
                <ModalActions><Submit icon={<Save />}>Guardar perfil</Submit></ModalActions>
              </form>
            </ModalButton>
          </CardHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
            {[
              ["Teléfono", p.phone],
              ["Estatura", p.height_cm ? `${p.height_cm} cm` : null],
              ["Nacimiento", p.birth_date ? `${fechaCorta(p.birth_date)}${years !== null ? ` · ${years} años` : ""}` : null],
              ["Status actual", p.current_status],
              ["Plan", p.plan_type ? (p.plan_type === "GROUP" ? "Grupo" : "Individual") : null],
              ["Arranque", p.start_date ? fechaCorta(p.start_date) : null],
              ["Revisión", p.review_date ? fechaCorta(p.review_date) : null],
              ["Límite IA / día", p.ai_daily_limit != null ? String(p.ai_daily_limit) : `General (${settings?.ai_daily_limit_default ?? "—"})`],
              ["Acceso manual hasta", p.manual_access_until ? fechaCorta(p.manual_access_until) : null],
              ["Rol", p.role === "admin" ? "Admin" : "Cliente"],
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
