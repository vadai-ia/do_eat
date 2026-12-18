import { APP_TIMEZONE } from "@/lib/env";

const tz = { timeZone: APP_TIMEZONE };

export const mxn = (n: number | string | null | undefined) =>
  n === null || n === undefined || n === ""
    ? "—"
    : new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(Number(n));

export const fechaCorta = (d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("es-MX", { ...tz, weekday: "short", day: "numeric", month: "short" }).format(toDate(d)) : "—";

export const fechaLarga = (d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("es-MX", { ...tz, day: "numeric", month: "long", year: "numeric" }).format(toDate(d)) : "—";

export const hora = (d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("es-MX", { ...tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(toDate(d)) : "—";

// Date-only strings (YYYY-MM-DD) are anchored at noon so they never shift a day across time zones.
function toDate(d: string | Date) {
  if (d instanceof Date) return d;
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00`) : new Date(d);
}

/** Today's date (YYYY-MM-DD) in the app time zone. */
export function todayISO() {
  return new Intl.DateTimeFormat("en-CA", { ...tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Convert a local "YYYY-MM-DDTHH:mm" (datetime-local input) in APP_TIMEZONE to an ISO instant. */
export function localInputToISO(value: string) {
  const asUTC = new Date(`${value}:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    ...tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(asUTC);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(asUTC.getTime() - (shown - asUTC.getTime())).toISOString();
}

/** ISO instant → "YYYY-MM-DDTHH:mm" in APP_TIMEZONE for datetime-local inputs. */
export function isoToLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    ...tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}

export const initials = (name: string | null | undefined) =>
  (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
