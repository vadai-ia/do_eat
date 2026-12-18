import Link from "next/link";
import { Check, Clock, Pencil, Plus, Save, Wallet, X, Zap } from "lucide-react";
import { adminDb } from "../_lib/server";
import { confirmPayment, createManualPayment, rejectPayment, savePlan } from "./actions";
import { Badge, Card, Checkbox, Empty, Field, Input, KPI, SectionTitle, Select, TabLinks, Table } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/form-bits";
import { CardHeader, ModalActions, ModalButton } from "@/components/modal";
import { fechaCorta, mxn, todayISO } from "@/lib/format";

export const metadata = { title: "Pagos" };

const METHOD: Record<string, string> = { card: "Tarjeta · Stripe", transfer: "Transferencia", cash: "Efectivo", subscription: "Suscripción · Stripe" };
const STATUS: Record<string, { label: string; tone: "green" | "yellow" | "red" | "muted" }> = {
  paid: { label: "Pagado", tone: "green" }, pending: { label: "Por confirmar", tone: "yellow" },
  failed: { label: "Rechazado", tone: "red" }, refunded: { label: "Reembolsado", tone: "muted" },
};

type PlanRow = { id: string; name: string; description: string | null; plan_type: string | null; amount_mxn: number | null; interval: string; stripe_price_id: string | null; is_active: boolean; sort_order: number };

export default async function PagosPage({ searchParams }: PageProps<"/admin/pagos">) {
  const { db } = await adminDb();
  const sp = await searchParams;
  const tab = ["pending", "paid", "planes"].includes(String(sp.tab)) ? String(sp.tab) : "todos";
  const monthStart = `${todayISO().slice(0, 7)}-01`;

  let pq = db.from("payments")
    .select("id, amount_mxn, method, status, reference, created_at, access_until, profiles!payments_user_id_fkey(id, full_name, email), plans(name), groups(code, name)")
    .order("created_at", { ascending: false }).limit(100);
  if (tab === "pending" || tab === "paid") pq = pq.eq("status", tab);

  const [payments, monthPaid, pendingCount, activeSubs, plans, clients, groups] = await Promise.all([
    pq,
    db.from("payments").select("amount_mxn").eq("status", "paid").gte("created_at", monthStart),
    db.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("subscriptions").select("id", { count: "exact", head: true }).in("status", ["active", "trialing"]),
    db.from("plans").select("*").order("sort_order"),
    db.from("profiles").select("id, full_name, email").eq("role", "user").order("full_name"),
    db.from("groups").select("id, code, name").eq("is_active", true).order("starts_on", { ascending: false }),
  ]);
  if (payments.error) throw new Error(payments.error.message);
  const month = (monthPaid.data ?? []).reduce((a, p) => a + Number(p.amount_mxn), 0);

  return (
    <div className="animate-in">
      <SectionTitle
        title="Pagos y planes"
        sub="Tarjeta y suscripciones llegan solas desde Stripe. Transferencia y efectivo los registras y confirmas aquí."
        right={
          <ModalButton
            label="Registrar pago manual"
            icon={<Plus />}
            title="Registrar pago manual"
            description="Transferencia o efectivo. Si lo marcas como pagado, da acceso hasta la fecha indicada."
            wide
            defaultOpen={sp.nuevo === "1"}
            closeHref={tab === "todos" ? "/admin/pagos" : `/admin/pagos?tab=${tab}`}
          >
          <form action={createManualPayment} className="grid gap-3 sm:grid-cols-2">
            <Field label="Cliente">
              <Select name="user_id" required defaultValue="">
                <option value="" disabled>Elige…</option>
                {(clients.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.full_name || c.email}</option>)}
              </Select>
            </Field>
            <Field label="Plan">
              <Select name="plan_id" defaultValue="">
                <option value="">Sin plan</option>
                {(plans.data ?? []).filter((p) => p.is_active).map((p) => <option key={p.id} value={p.id}>{p.name}{p.amount_mxn != null ? ` · ${mxn(p.amount_mxn)}` : ""}</option>)}
              </Select>
            </Field>
            <Field label="Grupo">
              <Select name="group_id" defaultValue="">
                <option value="">—</option>
                {(groups.data ?? []).map((g) => <option key={g.id} value={g.id}>{g.code ?? g.name}</option>)}
              </Select>
            </Field>
            <Field label="Monto MXN" hint="Vacío = precio del plan"><Input name="amount_mxn" inputMode="decimal" /></Field>
            <Field label="Método">
              <Select name="method" defaultValue="transfer">
                <option value="transfer">Transferencia</option>
                <option value="cash">Efectivo</option>
              </Select>
            </Field>
            <Field label="Estatus">
              <Select name="status" defaultValue="pending">
                <option value="pending">Por confirmar</option>
                <option value="paid">Pagado</option>
              </Select>
            </Field>
            <Field label="Acceso hasta" hint="Da acceso a la plataforma hasta esta fecha"><Input name="access_until" type="date" /></Field>
            <Field label="Referencia"><Input name="reference" /></Field>
            <Field label="Nota" className="sm:col-span-2"><Input name="note" /></Field>
            <ModalActions>
              <Submit icon={<Plus />}>Registrar</Submit>
            </ModalActions>
          </form>
          </ModalButton>
        }
      />

      <div className="mb-3.5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KPI label="Cobrado este mes" value={mxn(month)} tone="green" icon={Wallet} />
        <KPI label="Por confirmar" value={pendingCount.count ?? 0} sub="transferencia o efectivo" tone="yellow" icon={Clock} href="/admin/pagos?tab=pending" />
        <KPI label="Suscripciones activas" value={activeSubs.count ?? 0} tone="purple" icon={Zap} />
        <KPI label="Planes activos" value={(plans.data ?? []).filter((p) => p.is_active).length} tone="sage" href="/admin/pagos?tab=planes" />
      </div>

      <TabLinks value={tab} tabs={[
        { id: "todos", label: "Todos", href: "/admin/pagos" },
        { id: "pending", label: "Por confirmar", href: "/admin/pagos?tab=pending", count: pendingCount.count ?? 0 },
        { id: "paid", label: "Pagados", href: "/admin/pagos?tab=paid" },
        { id: "planes", label: "Planes y precios", href: "/admin/pagos?tab=planes" },
      ]} />

      {tab === "planes" ? (
        <>
          <div className="mt-3 flex justify-end">
            <ModalButton label="Nuevo plan" icon={<Plus />} kind="soft" title="Nuevo plan">
              <PlanForm />
            </ModalButton>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {((plans.data ?? []) as PlanRow[]).map((p) => (
              <Card key={p.id}>
                <CardHeader title={p.name}>
                  <Badge tone={p.is_active ? "green" : "muted"}>{p.is_active ? "Activo" : "Inactivo"}</Badge>
                  <ModalButton label="Editar" icon={<Pencil />} kind="ghost" small title={`Editar plan · ${p.name}`}>
                    <PlanForm p={p} />
                  </ModalButton>
                </CardHeader>
                {p.description && <div className="mb-2 text-[13px] text-muted">{p.description}</div>}
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px]">
                  <b className="tnum text-[18px]">{p.amount_mxn != null ? mxn(p.amount_mxn) : "Sin precio"}</b>
                  <span className="text-muted">{p.interval === "month" ? "al mes" : "pago único"}</span>
                  {p.plan_type && <Badge tone="sage">{p.plan_type === "GROUP" ? "Grupo" : "Individual"}</Badge>}
                </div>
                <div className="mt-2 text-xs text-muted">Stripe: {p.stripe_price_id || "sin price ID"}</div>
              </Card>
            ))}
            {(plans.data ?? []).length === 0 && <Card><Empty>Aún no hay planes.</Empty></Card>}
          </div>
        </>
      ) : (
        <Card pad={false} className="mt-3">
          {(payments.data ?? []).length === 0 ? <Empty>No hay pagos aquí.</Empty> : (
            <Table head={["Persona", "Plan / grupo", "Monto", "Método", "Fecha", "Estatus", ""]} minWidth={820}>
              {(payments.data ?? []).map((p) => {
                const who = p.profiles as unknown as { id: string; full_name: string; email: string | null } | null;
                const plan = p.plans as unknown as { name: string } | null;
                const g = p.groups as unknown as { code: string | null; name: string } | null;
                const manual = p.method === "transfer" || p.method === "cash";
                return (
                  <tr key={p.id}>
                    <td><Link href={`/admin/clientes/${who?.id}`} className="font-bold hover:text-sage-ink">{who?.full_name || who?.email || "—"}</Link></td>
                    <td>{plan?.name ?? "—"}{g ? <span className="text-muted"> · {g.code ?? g.name}</span> : null}</td>
                    <td className="tnum font-bold">{mxn(p.amount_mxn)}</td>
                    <td className="text-[12.5px]">{METHOD[p.method]}{p.reference ? <div className="text-muted">{p.reference}</div> : null}</td>
                    <td className="tnum text-muted">{fechaCorta(p.created_at)}</td>
                    <td><Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge></td>
                    <td>
                      {manual && p.status === "pending" && (
                        <div className="flex justify-end gap-1.5">
                          <form action={confirmPayment}>
                            <input type="hidden" name="id" value={p.id} />
                            <input type="hidden" name="access_until" value={p.access_until ?? ""} />
                            <Submit small kind="ok" icon={<Check />} pendingText="…">Confirmar</Submit>
                          </form>
                          <form action={rejectPayment}>
                            <input type="hidden" name="id" value={p.id} />
                            <ConfirmSubmit small kind="ghost" icon={<X />} pendingText="…" message="¿Marcar este pago como rechazado?">Rechazar</ConfirmSubmit>
                          </form>
                        </div>
                      )}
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

function PlanForm({ p }: { p?: PlanRow }) {
  return (
    <form action={savePlan} className="grid grid-cols-2 gap-3">
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Nombre" className="col-span-2"><Input name="name" required defaultValue={p?.name ?? ""} /></Field>
      <Field label="Descripción" className="col-span-2"><Input name="description" defaultValue={p?.description ?? ""} /></Field>
      <Field label="Tipo">
        <Select name="plan_type" defaultValue={p?.plan_type ?? ""}>
          <option value="">—</option><option value="GROUP">Grupo</option><option value="INDIVIDUAL">Individual</option>
        </Select>
      </Field>
      <Field label="Cobro">
        <Select name="interval" defaultValue={p?.interval ?? "one_time"}>
          <option value="one_time">Pago único</option><option value="month">Mensual</option>
        </Select>
      </Field>
      <Field label="Precio MXN"><Input name="amount_mxn" inputMode="decimal" defaultValue={p?.amount_mxn ?? ""} /></Field>
      <Field label="Orden"><Input name="sort_order" type="number" defaultValue={p?.sort_order ?? 0} /></Field>
      <Field label="Stripe price ID" className="col-span-2"><Input name="stripe_price_id" defaultValue={p?.stripe_price_id ?? ""} placeholder="price_…" /></Field>
      <Checkbox name="is_active" label="Activo" defaultChecked={p?.is_active ?? true} />
      <ModalActions>
        <Submit icon={p ? <Save /> : <Plus />}>{p ? "Guardar" : "Crear plan"}</Submit>
      </ModalActions>
    </form>
  );
}
