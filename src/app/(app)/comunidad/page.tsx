import Link from "next/link";
import { CheckCircle2, ChefHat, Clock, Gift, Lock, Medal, Trophy } from "lucide-react";
import { clientDb, levelFor } from "../_lib/server";
import { Avatar, Badge, Card, CardTitle, Empty, SectionTitle } from "@/components/ui";
import { fechaCorta, todayISO } from "@/lib/format";

export const metadata = { title: "Comunidad y retos" };

type Challenge = { id: string; title: string; description: string | null; points: number; goal: number; week_end: string | null };
type Completion = { challenge_id: string; progress: number; status: "pending" | "approved" | "rejected" };
type Level = { id: string; name: string; min_points: number };
type Reward = { id: string; title: string; description: string | null; emoji: string | null; unlock_level_id: string | null };

export default async function Comunidad() {
  const { db, user } = await clientDb();
  const today = todayISO();

  const [challenges, completions, points, levels, board, rewards, recipes] = await Promise.all([
    db.from("challenges").select("id, title, description, points, goal, week_end").eq("is_active", true).lte("week_start", today).gte("week_end", today),
    db.from("challenge_completions").select("challenge_id, progress, status").eq("user_id", user.id),
    db.from("points_ledger").select("delta").eq("user_id", user.id),
    db.from("levels").select("id, name, min_points").order("min_points"),
    db.from("leaderboard").select("user_id, full_name, points").order("points", { ascending: false }).limit(10),
    db.from("rewards").select("id, title, description, emoji, unlock_level_id").eq("is_active", true).order("sort_order"),
    db.from("recipes").select("id, title, day_type").eq("status", "published").eq("source", "community").order("created_at", { ascending: false }).limit(6),
  ]);
  const err = [challenges, completions, points, levels, board, rewards, recipes].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const total = (points.data ?? []).reduce((s: number, r: { delta: number }) => s + r.delta, 0);
  const lv = (levels.data ?? []) as Level[];
  const { current, next } = levelFor(total, lv);
  const done = new Map(((completions.data ?? []) as Completion[]).map((c) => [c.challenge_id, c]));
  const levelMin = new Map(lv.map((l) => [l.id, l]));
  const pct = next ? Math.min(100, Math.round(((total - (current?.min_points ?? 0)) / (next.min_points - (current?.min_points ?? 0))) * 100)) : 100;

  return (
    <div className="space-y-3.5">
      <SectionTitle title="Comunidad y retos" sub="Suma puntos, sube de nivel y desbloquea recompensas." />

      <Card className="border-sage/40">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-[11.5px] font-bold uppercase tracking-wide text-muted">Tus puntos</div>
            <div className="font-display text-3xl font-extrabold tnum">{total}</div>
          </div>
          {current && <Badge tone="sage"><Medal size={12} /> {current.name}</Badge>}
        </div>
        {next && (
          <>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full bg-sage" style={{ width: `${pct}%` }} /></div>
            <div className="mt-1 text-xs text-muted">Te faltan {next.min_points - total} pts para {next.name}</div>
          </>
        )}
      </Card>

      <div className="grid gap-3.5 lg:grid-cols-2">
        <Card>
          <CardTitle>Retos de la semana</CardTitle>
          {challenges.data?.length ? (
            <ul className="divide-y divide-line">
              {(challenges.data as Challenge[]).map((c) => {
                const mine = done.get(c.id);
                return (
                  <li key={c.id} className="flex items-start gap-2.5 py-2.5 text-[13.5px]">
                    <Trophy size={16} className="mt-0.5 shrink-0 text-muted" />
                    <div className="flex-1">
                      <div className="font-semibold">{c.title}</div>
                      {c.description && <div className="text-xs text-muted">{c.description}</div>}
                      {c.week_end && <div className="mt-0.5 text-[11.5px] text-muted">Termina {fechaCorta(c.week_end)}</div>}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge tone="green">+{c.points} pts</Badge>
                      {mine?.status === "approved" && <Badge tone="green"><CheckCircle2 size={11} /> Logrado</Badge>}
                      {mine?.status === "pending" && <Badge tone="yellow"><Clock size={11} /> En revisión</Badge>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <Empty>No hay retos activos esta semana.</Empty>}
        </Card>

        <Card>
          <CardTitle>Ranking</CardTitle>
          {board.data?.length ? (
            <ol className="space-y-1.5">
              {(board.data as { user_id: string; full_name: string; points: number }[]).map((r, i) => (
                <li key={r.user_id} className={`flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-[13.5px] ${r.user_id === user.id ? "bg-panel2" : ""}`}>
                  <span className="w-5 text-center font-extrabold text-muted tnum">{i + 1}</span>
                  <Avatar name={r.full_name} size={26} />
                  <span className="flex-1 truncate">{r.full_name}{r.user_id === user.id && " (tú)"}</span>
                  <b className="tnum">{r.points}</b>
                </li>
              ))}
            </ol>
          ) : <Empty>El ranking aparece cuando haya puntos.</Empty>}
        </Card>

        <Card>
          <CardTitle>Recompensas</CardTitle>
          {rewards.data?.length ? (
            <ul className="divide-y divide-line">
              {(rewards.data as Reward[]).map((r) => {
                const need = r.unlock_level_id ? levelMin.get(r.unlock_level_id) : undefined;
                const unlocked = !need || total >= need.min_points;
                return (
                  <li key={r.id} className="flex items-center gap-2.5 py-2.5 text-[13.5px]">
                    <span className="w-6 text-center text-lg">{r.emoji ?? <Gift size={16} />}</span>
                    <div className="flex-1">
                      <div className="font-semibold">{r.title}</div>
                      {need && <div className="text-xs text-muted">Nivel {need.name}</div>}
                    </div>
                    {unlocked ? <Badge tone="green">Desbloqueada</Badge> : <Badge tone="muted"><Lock size={11} /> Bloqueada</Badge>}
                  </li>
                );
              })}
            </ul>
          ) : <Empty>Sin recompensas por ahora.</Empty>}
        </Card>

        <Card>
          <CardTitle href="/recetas" linkLabel="Todas las recetas">Recetas de la comunidad</CardTitle>
          {recipes.data?.length ? (
            <ul className="divide-y divide-line">
              {(recipes.data as { id: string; title: string; day_type: "A" | "B" }[]).map((r) => (
                <li key={r.id}>
                  <Link href={`/recetas/${r.id}`} className="flex items-center gap-2 py-2.5 text-[13.5px] hover:text-sage-ink">
                    <ChefHat size={16} className="shrink-0 text-muted" />
                    <span className="flex-1 font-semibold">{r.title}</span>
                    <Badge tone={r.day_type === "A" ? "yellow" : "green"}>Día {r.day_type}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty>Aún no hay recetas aprobadas de la comunidad.</Empty>}
        </Card>
      </div>
    </div>
  );
}
