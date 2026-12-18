import { clientDb } from "../_lib/server";
import { InbodyChart } from "@/components/inbody-chart";
import { Card, CardTitle, Empty, KPI, SectionTitle, Table } from "@/components/ui";
import { fechaCorta, fechaLarga } from "@/lib/format";
import { Droplets, Dumbbell, Flame, Scale } from "lucide-react";

export const metadata = { title: "Mi progreso" };

type Entry = {
  id: string; measured_at: string; weight_kg: number | null; body_fat_pct: number | null;
  skeletal_muscle_kg: number | null; visceral_fat: number | null; body_water_pct: number | null; interpretation: string | null;
};

export default async function Progreso() {
  const { db, user } = await clientDb();
  const [entries, points] = await Promise.all([
    db.from("inbody_entries").select("id, measured_at, weight_kg, body_fat_pct, skeletal_muscle_kg, visceral_fat, body_water_pct, interpretation")
      .eq("user_id", user.id).order("measured_at", { ascending: false }),
    db.from("points_ledger").select("id, delta, reason, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(15),
  ]);
  const err = [entries, points].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const rows = (entries.data ?? []) as Entry[];
  const last = rows[0];
  const first = rows.at(-1);
  const change = (k: "weight_kg" | "body_fat_pct") =>
    last?.[k] != null && first?.[k] != null && rows.length > 1 ? Math.round((last[k]! - first[k]!) * 10) / 10 : null;
  const signed = (n: number | null, unit: string) => (n === null ? "Desde tu primera medición" : `${n > 0 ? "+" : ""}${n} ${unit} desde el inicio`);
  const chart = [...rows].reverse().map((e) => ({ d: fechaCorta(e.measured_at), peso: e.weight_kg, grasa: e.body_fat_pct }));

  return (
    <div className="space-y-3.5">
      <SectionTitle title="Mi progreso" sub={last ? `Última medición InBody: ${fechaLarga(last.measured_at)}` : "Tus mediciones InBody aparecerán aquí."} />

      {last ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KPI label="Peso" icon={Scale} value={last.weight_kg != null ? `${last.weight_kg} kg` : "—"} sub={signed(change("weight_kg"), "kg")} />
            <KPI label="Grasa corporal" icon={Flame} tone="yellow" value={last.body_fat_pct != null ? `${last.body_fat_pct} %` : "—"} sub={signed(change("body_fat_pct"), "pts")} />
            <KPI label="Músculo esquelético" icon={Dumbbell} tone="green" value={last.skeletal_muscle_kg != null ? `${last.skeletal_muscle_kg} kg` : "—"} />
            <KPI label="Agua corporal" icon={Droplets} tone="blue" value={last.body_water_pct != null ? `${last.body_water_pct} %` : "—"} />
          </div>

          {rows.length > 1 && (
            <Card>
              <CardTitle>Evolución</CardTitle>
              <InbodyChart data={chart} />
            </Card>
          )}

          <Card>
            <CardTitle>Mediciones e interpretación</CardTitle>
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
          </Card>
        </>
      ) : <Card><Empty>Aún no tienes mediciones. Se capturan en tus sesiones.</Empty></Card>}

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
