import Link from "next/link";
import { Bell, CalendarClock, ChefHat, Flame, Scale, Trophy, Video } from "lucide-react";
import { clientDb, levelFor, myGroupIds } from "../_lib/server";
import { Badge, Card, CardTitle, DayBadge, Empty, KPI, SectionTitle } from "@/components/ui";
import { fechaCorta, fechaLarga, hora, todayISO } from "@/lib/format";

export const metadata = { title: "Inicio" };

type Session = { id: string; title: string; starts_at: string; modality: string; location_or_url: string | null; groups: { code: string | null; name: string } | null };

export default async function Inicio() {
  const { db, user } = await clientDb();
  const today = todayISO();
  const groupIds = await myGroupIds(db, user.id);

  const [log, inbody, points, levels, recipes, notifs, challenges, sessions] = await Promise.all([
    db.from("day_logs").select("day_type, is_repeat").eq("user_id", user.id).eq("date", today).maybeSingle(),
    db.from("inbody_entries").select("measured_at, weight_kg, body_fat_pct").eq("user_id", user.id).order("measured_at", { ascending: false }).limit(2),
    db.from("points_ledger").select("delta").eq("user_id", user.id),
    db.from("levels").select("id, name, min_points").order("min_points"),
    db.from("recipes").select("id, title, day_type, kind, prep_minutes").eq("status", "published").eq("featured_on", today).limit(4),
    db.from("notifications").select("id, title, body, link, created_at, read_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
    db.from("challenges").select("id, title, points, week_end").eq("is_active", true).lte("week_start", today).gte("week_end", today).limit(4),
    groupIds.length
      ? db.from("sessions").select("id, title, starts_at, modality, location_or_url, groups(code, name)")
        .in("group_id", groupIds).gte("starts_at", new Date().toISOString()).order("starts_at").limit(3)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const err = [log, inbody, points, levels, recipes, notifs, challenges, sessions].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const day = (log.data as { day_type: "A" | "B"; is_repeat: boolean } | null) ?? null;
  const [last, prev] = (inbody.data ?? []) as { measured_at: string; weight_kg: number | null; body_fat_pct: number | null }[];
  const total = (points.data ?? []).reduce((s: number, r: { delta: number }) => s + r.delta, 0);
  const { current: level } = levelFor(total, levels.data ?? []);
  const diff = (a?: number | null, b?: number | null) => (a != null && b != null ? Math.round((a - b) * 10) / 10 : null);
  const dW = diff(last?.weight_kg, prev?.weight_kg);
  const dF = diff(last?.body_fat_pct, prev?.body_fat_pct);
  const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;

  return (
    <div className="space-y-3.5">
      <SectionTitle title={`Hola, ${user.fullName.split(" ")[0] || "bienvenida"}`} sub={fechaLarga(today)} />

      <Card className="border-sage/40">
        <div className="text-[11.5px] font-bold uppercase tracking-wide text-muted">Hoy</div>
        {day ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <DayBadge day={day.day_type} />
            {day.is_repeat && <Badge tone="muted">Día repetido</Badge>}
          </div>
        ) : (
          <p className="mt-1 text-[13.5px] text-muted">Tu tipo de día (A o B) aparecerá aquí.</p>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KPI label="Peso" icon={Scale} value={last?.weight_kg != null ? `${last.weight_kg} kg` : "—"}
          sub={dW !== null ? `${signed(dW)} kg vs. anterior` : last ? `InBody ${fechaCorta(last.measured_at)}` : "Sin mediciones"} href="/progreso" />
        <KPI label="Grasa corporal" icon={Flame} tone="yellow" value={last?.body_fat_pct != null ? `${last.body_fat_pct} %` : "—"}
          sub={dF !== null ? `${signed(dF)} pts vs. anterior` : "Último InBody"} href="/progreso" />
        <KPI label="Puntos" icon={Trophy} tone="green" value={total} sub={level ? `Nivel: ${level.name}` : undefined} href="/comunidad" />
        <KPI label="Próxima sesión" icon={CalendarClock} tone="blue"
          value={sessions.data?.[0] ? fechaCorta((sessions.data[0] as unknown as Session).starts_at) : "—"}
          sub={sessions.data?.[0] ? hora((sessions.data[0] as unknown as Session).starts_at) : "Sin sesiones próximas"} href="/grupo" />
      </div>

      <div className="grid gap-3.5 lg:grid-cols-2">
        <Card>
          <CardTitle href="/recetas" linkLabel="Ver recetas">Recetas de hoy</CardTitle>
          {recipes.data?.length ? (
            <ul className="divide-y divide-line">
              {recipes.data.map((r: { id: string; title: string; day_type: "A" | "B"; prep_minutes: number | null }) => (
                <li key={r.id}>
                  <Link href={`/recetas/${r.id}`} className="flex items-center gap-2 py-2.5 hover:text-sage-ink">
                    <ChefHat size={16} className="shrink-0 text-muted" />
                    <span className="flex-1 text-[13.5px] font-semibold">{r.title}</span>
                    <Badge tone={r.day_type === "A" ? "yellow" : "green"}>Día {r.day_type}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty>Hoy no hay recetas destacadas. Busca en Recetas.</Empty>}
        </Card>

        <Card>
          <CardTitle href="/comunidad" linkLabel="Ver retos">Retos de la semana</CardTitle>
          {challenges.data?.length ? (
            <ul className="divide-y divide-line">
              {challenges.data.map((c: { id: string; title: string; points: number; week_end: string | null }) => (
                <li key={c.id} className="flex items-center gap-2 py-2.5 text-[13.5px]">
                  <Trophy size={16} className="shrink-0 text-muted" />
                  <span className="flex-1 font-semibold">{c.title}</span>
                  <Badge tone="green">+{c.points} pts</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty>No hay retos activos esta semana.</Empty>}
        </Card>

        <Card>
          <CardTitle href="/grupo" linkLabel="Mi grupo">Próximas sesiones</CardTitle>
          {sessions.data?.length ? (
            <ul className="divide-y divide-line">
              {(sessions.data as unknown as Session[]).map((s) => (
                <li key={s.id} className="flex items-start gap-2 py-2.5 text-[13.5px]">
                  <Video size={16} className="mt-0.5 shrink-0 text-muted" />
                  <div className="flex-1">
                    <div className="font-semibold">{s.title}</div>
                    <div className="text-xs text-muted">{fechaCorta(s.starts_at)} · {hora(s.starts_at)} · {s.groups?.code ?? s.groups?.name}</div>
                  </div>
                  <Badge tone={s.modality === "presencial" ? "orange" : "blue"}>{s.modality === "presencial" ? "Presencial" : "Virtual"}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty>No tienes sesiones próximas.</Empty>}
        </Card>

        <Card>
          <CardTitle>Avisos</CardTitle>
          {notifs.data?.length ? (
            <ul className="divide-y divide-line">
              {notifs.data.map((n: { id: string; title: string; body: string | null; link: string | null; created_at: string; read_at: string | null }) => {
                const body = (
                  <div className="flex items-start gap-2 py-2.5 text-[13.5px]">
                    <Bell size={16} className={n.read_at ? "mt-0.5 shrink-0 text-muted" : "mt-0.5 shrink-0 text-sage"} />
                    <div className="flex-1">
                      <div className="font-semibold">{n.title}</div>
                      {n.body && <div className="text-xs text-muted">{n.body}</div>}
                    </div>
                    <span className="text-[11.5px] text-muted">{fechaCorta(n.created_at)}</span>
                  </div>
                );
                return <li key={n.id}>{n.link?.startsWith("/") ? <Link href={n.link}>{body}</Link> : body}</li>;
              })}
            </ul>
          ) : <Empty>Sin avisos nuevos.</Empty>}
        </Card>
      </div>
    </div>
  );
}
