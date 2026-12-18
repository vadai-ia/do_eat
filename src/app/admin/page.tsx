import Link from "next/link";
import { Wallet, Users, Users2, CalendarClock, Bot, ClipboardCheck, Plus } from "lucide-react";
import { adminDb } from "./_lib/server";
import { IncomeChart, LineSeries } from "./charts";
import { Badge, BtnLink, Card, CardTitle, Empty, KPI, SectionTitle } from "@/components/ui";
import { fechaCorta, fechaLarga, hora, mxn, todayISO } from "@/lib/format";

export const metadata = { title: "Panel" };

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export default async function AdminDashboard() {
  const { db } = await adminDb();
  const today = todayISO();
  const [y, m] = today.split("-").map(Number);
  const sixMonthsAgo = new Date(Date.UTC(y, m - 6, 1)).toISOString().slice(0, 10);
  const weekAgo = new Date(Date.parse(`${today}T12:00:00Z`) - 6 * 86400000).toISOString().slice(0, 10);

  const [paid, pending, clients, groups, openGroups, aiWeek, recipesPending, completionsPending, examplesPending, sessions, inbody, settings] =
    await Promise.all([
      db.from("payments").select("amount_mxn, created_at").eq("status", "paid").gte("created_at", sixMonthsAgo),
      db.from("payments").select("id, amount_mxn, method, created_at, profiles!payments_user_id_fkey(full_name), groups(code, name)")
        .eq("status", "pending").order("created_at", { ascending: false }).limit(5),
      db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "user").eq("is_active", true),
      db.from("groups").select("id", { count: "exact", head: true }).eq("is_active", true),
      db.from("groups").select("id, code, name, capacity, min_to_confirm, starts_on, group_members(count)").eq("enrollment_open", true).order("starts_on"),
      db.from("ai_usage_daily").select("usage_date, count").gte("usage_date", weekAgo),
      db.from("recipes").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
      db.from("challenge_completions").select("id", { count: "exact", head: true }).eq("status", "pending"),
      db.from("persona_examples").select("id", { count: "exact", head: true }).eq("status", "pending"),
      db.from("sessions").select("id, title, starts_at, modality, coach, groups(code, name, capacity, group_members(count))")
        .gte("starts_at", new Date().toISOString()).order("starts_at").limit(5),
      db.from("inbody_entries").select("id, measured_at, weight_kg, body_fat_pct, profiles!inbody_entries_user_id_fkey(id, full_name)")
        .order("measured_at", { ascending: false }).limit(5),
      db.from("app_settings").select("group_min_default").single(),
    ]);

  const firstError = [paid, pending, clients, groups, openGroups, aiWeek, recipesPending, completionsPending, examplesPending, sessions, inbody]
    .find((r) => r.error)?.error;
  if (firstError) throw new Error(firstError.message);

  // income per month (last 6)
  const byMonth = new Map<string, number>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    byMonth.set(d.toISOString().slice(0, 7), 0);
  }
  for (const p of paid.data ?? []) {
    const k = String(p.created_at).slice(0, 7);
    if (byMonth.has(k)) byMonth.set(k, (byMonth.get(k) ?? 0) + Number(p.amount_mxn));
  }
  const incomeData = [...byMonth].map(([k, v]) => ({ m: MONTHS[Number(k.slice(5, 7)) - 1], v }));
  const thisMonth = byMonth.get(today.slice(0, 7)) ?? 0;
  const prevMonth = incomeData.at(-2)?.v ?? 0;
  const delta = prevMonth > 0 ? Math.round(((thisMonth - prevMonth) / prevMonth) * 100) : null;

  // AI questions per day (last 7)
  const aiByDay = new Map<string, number>();
  for (let i = 6; i >= 0; i--) aiByDay.set(new Date(Date.parse(`${today}T12:00:00Z`) - i * 86400000).toISOString().slice(0, 10), 0);
  for (const r of aiWeek.data ?? []) aiByDay.set(r.usage_date, (aiByDay.get(r.usage_date) ?? 0) + r.count);
  const aiData = [...aiByDay].map(([d, v]) => ({ d: fechaCorta(d).split(" ")[0], v }));
  const aiToday = aiByDay.get(today) ?? 0;

  const minDefault = settings.data?.group_min_default ?? 0;
  const open = (openGroups.data ?? []).map((g) => {
    const members = (g.group_members as unknown as { count: number }[])[0]?.count ?? 0;
    const min = g.min_to_confirm ?? minDefault;
    return { ...g, members, min };
  });
  const reviewTotal = (recipesPending.count ?? 0) + (completionsPending.count ?? 0) + (examplesPending.count ?? 0);

  return (
    <div className="animate-in">
      <SectionTitle
        title="Panel DO eat"
        sub={`${fechaLarga(today)} · lo que necesitas ver en 10 segundos`}
        right={<>
          <BtnLink href="/admin/agenda?nuevo=1" kind="soft" icon={Plus}>Nueva sesión</BtnLink>
          <BtnLink href="/admin/agentes" icon={Bot}>Entrenar a Rudy y Vero</BtnLink>
        </>}
      />

      <div className="mb-3.5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KPI label="Ingresos del mes" value={mxn(thisMonth)} tone="green" icon={Wallet} href="/admin/pagos"
          sub={`${delta === null ? "sin mes anterior" : `${delta >= 0 ? "+" : ""}${delta} % vs mes anterior`} · ${pending.data?.length ?? 0} por confirmar`} />
        <KPI label="Clientes activos" value={clients.count ?? 0} tone="sage" icon={Users} href="/admin/clientes" />
        <KPI label="Grupos activos" value={groups.count ?? 0} tone="ink" icon={Users2} href="/admin/grupos" />
        <KPI label="Grupos por llenar" value={open.length} tone="yellow" icon={CalendarClock} href="/admin/grupos"
          sub={open.length ? open.map((g) => `${g.code ?? g.name} ${g.members}/${g.capacity ?? "–"}`).join(" · ") : "ninguno abierto"} />
        <KPI label="Preguntas a la IA hoy" value={aiToday} tone="purple" icon={Bot} sub={`${[...aiByDay.values()].reduce((a, b) => a + b, 0)} en 7 días`} />
        <KPI label="Por revisar" value={reviewTotal} tone="blue" icon={ClipboardCheck} href="/admin/contenido"
          sub={`${recipesPending.count ?? 0} recetas · ${completionsPending.count ?? 0} retos · ${examplesPending.count ?? 0} ejemplos IA`} />
      </div>

      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardTitle href="/admin/agenda" linkLabel="Agenda">Próximas sesiones</CardTitle>
          {(sessions.data ?? []).length === 0 && <Empty>No hay sesiones programadas.</Empty>}
          {(sessions.data ?? []).map((s, i) => {
            const g = s.groups as unknown as { code: string | null; name: string; capacity: number | null; group_members: { count: number }[] } | null;
            return (
              <div key={s.id} className={`grid grid-cols-[84px_1fr] items-center gap-2.5 py-2 text-[13px] ${i ? "border-t border-line" : ""}`}>
                <span className="tnum text-muted">{fechaCorta(s.starts_at)}<br />{hora(s.starts_at)}</span>
                <span><b>{g?.code ?? g?.name ?? "Sin grupo"}</b> · {s.title}
                  <div className="text-xs text-muted">{s.modality === "virtual" ? "Virtual" : "Presencial"}{s.coach ? ` · ${s.coach}` : ""}{g ? ` · ${g.group_members[0]?.count ?? 0}${g.capacity ? `/${g.capacity}` : ""}` : ""}</div>
                </span>
              </div>
            );
          })}
        </Card>

        <Card>
          <CardTitle href="/admin/pagos?tab=pending" linkLabel="Todos">Pagos por confirmar</CardTitle>
          {(pending.data ?? []).length === 0 && <Empty>Todo confirmado 🙌</Empty>}
          {(pending.data ?? []).map((p, i) => {
            const who = p.profiles as unknown as { full_name: string } | null;
            const g = p.groups as unknown as { code: string | null; name: string } | null;
            return (
              <div key={p.id} className={`flex items-center justify-between gap-2 py-2 text-[13px] ${i ? "border-t border-line" : ""}`}>
                <span><b>{who?.full_name || "—"}</b><div className="text-xs text-muted">{g?.code ?? g?.name ?? "—"} · {METHOD[p.method as keyof typeof METHOD]} · {fechaCorta(p.created_at)}</div></span>
                <span className="tnum font-bold">{mxn(p.amount_mxn)}</span>
              </div>
            );
          })}
          <div className="mt-2 text-xs text-muted">Tarjeta se confirma sola con Stripe. Transferencia y efectivo los confirmas tú desde Pagos.</div>
        </Card>

        <Card>
          <CardTitle>Ingresos por mes</CardTitle>
          <IncomeChart data={incomeData} />
        </Card>

        <Card>
          <CardTitle>Preguntas a Ask Rudy · Ask Vero por día</CardTitle>
          <LineSeries data={aiData} name="Preguntas" />
        </Card>

        <Card>
          <CardTitle href="/admin/clientes" linkLabel="Clientes">Últimas mediciones InBody</CardTitle>
          {(inbody.data ?? []).length === 0 && <Empty>Aún no hay mediciones.</Empty>}
          {(inbody.data ?? []).map((r, i) => {
            const who = r.profiles as unknown as { id: string; full_name: string } | null;
            return (
              <Link key={r.id} href={`/admin/clientes/${who?.id}`} className={`grid grid-cols-[1.4fr_1fr_1fr] py-2 text-[13px] hover:text-sage-ink ${i ? "border-t border-line" : ""}`}>
                <b>{who?.full_name || "—"}</b>
                <span className="tnum text-green">{r.weight_kg ?? "—"} kg · {r.body_fat_pct ?? "—"} %</span>
                <span className="text-muted">{fechaCorta(r.measured_at)}</span>
              </Link>
            );
          })}
        </Card>

        <Card>
          <CardTitle>Grupos con inscripción abierta</CardTitle>
          {open.length === 0 && <Empty>No hay grupos con inscripción abierta.</Empty>}
          {open.map((g, i) => {
            const ok = g.members >= g.min;
            return (
              <Link key={g.id} href={`/admin/grupos/${g.id}`} className={`block py-2 text-[13px] ${i ? "border-t border-line" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span><b>{g.code ?? g.name}</b> · {fechaCorta(g.starts_on)}</span>
                  <Badge tone={ok ? "green" : "yellow"}>{ok ? "Confirmado" : `faltan ${g.min - g.members}`}</Badge>
                </div>
                {g.capacity ? (
                  <div className="mt-2 flex gap-1">
                    {Array.from({ length: g.capacity }).map((_, j) => (
                      <div key={j} className={`h-2 flex-1 rounded ${j < g.members ? "bg-sage" : j < g.min ? "bg-line" : "border border-dashed border-line"}`} />
                    ))}
                  </div>
                ) : null}
              </Link>
            );
          })}
        </Card>
      </div>
    </div>
  );
}

const METHOD = { card: "Tarjeta · Stripe", transfer: "Transferencia", cash: "Efectivo", subscription: "Suscripción · Stripe" };
