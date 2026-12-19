import { clientDb } from "../_lib/server";
import { deleteWeight } from "./actions";
import { DeleteWeight, WeightForm } from "./weight-form";
import { InbodyChart } from "@/components/inbody-chart";
import { Badge, Card, CardTitle, Empty, KPI, SectionTitle, Table } from "@/components/ui";
import { fechaCorta, fechaLarga, hora } from "@/lib/format";
import { Droplets, Dumbbell, Flame, Scale } from "lucide-react";

export const metadata = { title: "Mi progreso" };

type Entry = {
  id: string; measured_at: string; weight_kg: number | null; body_fat_pct: number | null;
  skeletal_muscle_kg: number | null; visceral_fat: number | null; body_water_pct: number | null; interpretation: string | null;
};

export default async function Progreso() {
  const { db, user } = await clientDb();
  const [entries, points, logs] = await Promise.all([
    db.from("inbody_entries").select("id, measured_at, weight_kg, body_fat_pct, skeletal_muscle_kg, visceral_fat, body_water_pct, interpretation")
      .eq("user_id", user.id).order("measured_at", { ascending: false }),
    db.from("points_ledger").select("id, delta, reason, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(15),
    db.from("weight_logs").select("id, logged_at, weight_kg").eq("user_id", user.id).order("logged_at", { ascending: false }).limit(200),
  ]);
  const err = [entries, points, logs].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const rows = (entries.data ?? []) as Entry[];
  const logRows = (logs.data ?? []) as { id: string; logged_at: string; weight_kg: number }[];
  const last = rows[0];

  // One weight series from both sources, oldest first. InBody dates are date-only (anchored at noon).
  type Point = { at: number; d: string; peso: number | null; casa: number | null; grasa: number | null };
  const series: Point[] = [
    ...rows.map((e) => ({ at: new Date(`${e.measured_at}T12:00:00`).getTime(), d: fechaCorta(e.measured_at), peso: e.weight_kg, casa: null, grasa: e.body_fat_pct })),
    ...logRows.map((l) => ({ at: new Date(l.logged_at).getTime(), d: fechaCorta(l.logged_at), peso: null, casa: Number(l.weight_kg), grasa: null })),
  ].sort((a, b) => a.at - b.at);
  const weights = series.filter((p) => (p.peso ?? p.casa) != null);
  const firstW = weights[0];
  const lastW = weights.at(-1);
  const kg = (p: Point | undefined) => (p ? p.peso ?? p.casa : null);
  const weightChange = weights.length > 1 ? Math.round((kg(lastW)! - kg(firstW)!) * 10) / 10 : null;
  const firstFat = rows.at(-1)?.body_fat_pct;
  const fatChange = rows.length > 1 && last?.body_fat_pct != null && firstFat != null ? Math.round((last.body_fat_pct - firstFat) * 10) / 10 : null;
  const signed = (n: number | null, unit: string) => (n === null ? "Desde tu primera medición" : `${n > 0 ? "+" : ""}${n} ${unit} desde el inicio`);

  return (
    <div className="space-y-3.5">
      <SectionTitle title="Mi progreso" sub={last ? `Última medición InBody: ${fechaLarga(last.measured_at)}` : "Tus mediciones InBody aparecerán aquí."} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KPI label="Peso" icon={Scale} value={lastW ? `${kg(lastW)} kg` : "—"}
          sub={lastW ? `${lastW.peso != null ? "InBody" : "En casa"} · ${signed(weightChange, "kg")}` : "Registra tu peso abajo"} />
        <KPI label="Grasa corporal" icon={Flame} tone="yellow" value={last?.body_fat_pct != null ? `${last.body_fat_pct} %` : "—"}
          sub={last ? signed(fatChange, "pts") : "Se mide con InBody"} />
        <KPI label="Músculo esquelético" icon={Dumbbell} tone="green" value={last?.skeletal_muscle_kg != null ? `${last.skeletal_muscle_kg} kg` : "—"} />
        <KPI label="Agua corporal" icon={Droplets} tone="blue" value={last?.body_water_pct != null ? `${last.body_water_pct} %` : "—"} />
      </div>

      {series.length > 1 && (
        <Card>
          <CardTitle>Evolución</CardTitle>
          <InbodyChart data={series.map(({ d, peso, casa, grasa }) => ({ d, peso, casa, grasa }))} />
        </Card>
      )}

      <Card>
        <CardTitle>Registrar mi peso</CardTitle>
        <p className="mb-2 text-[12.5px] text-muted">Pésate en casa cuando quieras; tu peso aparece en la gráfica junto con tus mediciones InBody.</p>
        <WeightForm />
        {logRows.length > 0 && (
          <ul className="mt-3 divide-y divide-line text-[13.5px]">
            {logRows.slice(0, 10).map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-1.5">
                <b className="tnum">{Number(l.weight_kg)} kg</b>
                <span className="text-muted">{fechaCorta(l.logged_at)} · {hora(l.logged_at)}</span>
                <form action={deleteWeight} className="ml-auto"><input type="hidden" name="id" value={l.id} /><DeleteWeight /></form>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle>Mediciones InBody e interpretación {rows.length > 0 && <Badge tone="muted">{rows.length}</Badge>}</CardTitle>
        {rows.length ? (
          <ul className="space-y-2.5">
            {rows.map((e) => (
              <li key={e.id} className="rounded-[12px] border border-line bg-bg p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <b className="text-[13.5px]">{fechaLarga(e.measured_at)}</b>
                  <span className="text-xs text-muted tnum">
                    {[e.weight_kg != null && `${e.weight_kg} kg`, e.body_fat_pct != null && `${e.body_fat_pct} % grasa`, e.visceral_fat != null && `visceral ${e.visceral_fat}`].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <p className="mt-1 text-[13.5px] text-muted">{e.interpretation ?? "Rudy y Vero agregarán su interpretación pronto."}</p>
              </li>
            ))}
          </ul>
        ) : <Empty>Aún no tienes mediciones InBody. Se capturan en tus sesiones.</Empty>}
      </Card>

      <Card>
        <CardTitle>Historial de puntos</CardTitle>
        {points.data?.length ? (
          <Table head={["Fecha", "Motivo", "Puntos"]} minWidth={360}>
            {(points.data as { id: string; delta: number; reason: string; created_at: string }[]).map((p) => (
              <tr key={p.id}>
                <td className="whitespace-nowrap text-muted">{fechaCorta(p.created_at)}</td>
                <td>{p.reason}</td>
                <td className={`text-right font-bold tnum ${p.delta < 0 ? "text-red" : "text-green"}`}>{p.delta > 0 ? "+" : ""}{p.delta}</td>
              </tr>
            ))}
          </Table>
        ) : <Empty>Todavía no tienes puntos.</Empty>}
      </Card>
    </div>
  );
}
