// Pure poll helpers (no imports: unit-tested with node --test).
export type PollOption = { id: string; label: string };

/** Groups poll options and vote counts by poll id. */
export function pollData(options: { id: string; poll_id: string; label: string }[], votes: { poll_id: string; option_id: string; user_id: string }[]) {
  const optionsOf = new Map<string, PollOption[]>();
  for (const o of options) optionsOf.set(o.poll_id, [...(optionsOf.get(o.poll_id) ?? []), { id: o.id, label: o.label }]);
  const counts = new Map<string, number>();
  for (const v of votes) counts.set(v.option_id, (counts.get(v.option_id) ?? 0) + 1);
  return { optionsOf, counts };
}

/** Open = not closed by the admin and not past its closing time. Request-time only (reads the clock). */
export function pollOpen(p: { is_closed: boolean; closes_at: string | null }, now: Date = new Date()) {
  return !p.is_closed && (!p.closes_at || new Date(p.closes_at).getTime() > now.getTime());
}
