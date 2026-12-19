import { cx } from "@/components/ui";
import type { PollOption } from "@/lib/app/polls";

export { pollData, pollOpen, type PollOption } from "@/lib/app/polls";

/** Result bars for a poll. `mine` highlights the option the viewer voted for. */
export function PollResults({ options, counts, mine }: { options: PollOption[]; counts: Map<string, number>; mine?: string | null }) {
  const total = options.reduce((a, o) => a + (counts.get(o.id) ?? 0), 0);
  const top = Math.max(0, ...options.map((o) => counts.get(o.id) ?? 0));
  return (
    <ul className="space-y-1.5">
      {options.map((o) => {
        const n = counts.get(o.id) ?? 0;
        const pct = total ? Math.round((n / total) * 100) : 0;
        return (
          <li key={o.id} className="relative overflow-hidden rounded-[10px] border border-line px-3 py-1.5 text-[13.5px]">
            <span className={cx("absolute inset-y-0 left-0", n > 0 && n === top ? "bg-sage/25" : "bg-panel2")} style={{ width: `${pct}%` }} aria-hidden />
            <span className="relative flex items-center justify-between gap-2">
              <span className={cx(mine === o.id && "font-extrabold")}>{o.label}{mine === o.id && " · tu voto"}</span>
              <span className="tnum text-muted">{pct}% · {n}</span>
            </span>
          </li>
        );
      })}
      <li className="text-[11.5px] text-muted">{total} {total === 1 ? "voto" : "votos"}</li>
    </ul>
  );
}
