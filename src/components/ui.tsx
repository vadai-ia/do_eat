import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type Tone = "sage" | "green" | "yellow" | "red" | "blue" | "purple" | "orange" | "muted" | "ink";

// Static class maps so Tailwind can see every class.
const TEXT: Record<Tone, string> = {
  sage: "text-sage", green: "text-green", yellow: "text-yellow", red: "text-red", blue: "text-blue",
  purple: "text-purple", orange: "text-orange", muted: "text-muted", ink: "text-ink",
};
const BADGE: Record<Tone, string> = {
  sage: "bg-sage/15 text-sage border-sage/35", green: "bg-green/15 text-green border-green/35",
  yellow: "bg-yellow/15 text-yellow border-yellow/35", red: "bg-red/15 text-red border-red/35",
  blue: "bg-blue/15 text-blue border-blue/35", purple: "bg-purple/15 text-purple border-purple/35",
  orange: "bg-orange/15 text-orange border-orange/35", muted: "bg-muted/15 text-muted border-muted/35",
  ink: "bg-ink/10 text-ink border-ink/30",
};

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className, pad = true, ...rest }: ComponentProps<"div"> & { pad?: boolean }) {
  return (
    <div className={cx("rounded-[14px] border border-line bg-panel", pad && "p-4 sm:p-[18px]", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardTitle({ children, href, linkLabel }: { children: ReactNode; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2 font-extrabold">
      <span>{children}</span>
      {href && (
        <Link href={href} className="text-xs font-semibold text-sage hover:text-sage-ink">
          {linkLabel ?? "Ver todo"} →
        </Link>
      )}
    </div>
  );
}

export function Badge({ children, tone = "muted", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11.5px] font-bold", BADGE[tone], className)}>
      {children}
    </span>
  );
}

export type BtnKind ="primary" | "ghost" | "soft" | "ok" | "danger";
const BTN: Record<BtnKind, string> = {
  primary: "bg-sage text-bg border-sage hover:bg-sage-ink",
  ghost: "bg-transparent text-ink border-line hover:bg-panel2",
  soft: "bg-panel2 text-ink border-line hover:border-sage/50",
  ok: "bg-green/15 text-green border-green/40 hover:bg-green/25",
  danger: "bg-red/15 text-red border-red/40 hover:bg-red/25",
};
export function btnClass(kind: BtnKind = "primary", small = false) {
  return cx(
    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] border font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
    small ? "px-2.5 py-1.5 text-[12.5px]" : "px-3.5 py-2 text-[13.5px]",
    BTN[kind],
  );
}
export function Btn({ kind = "primary", small, icon: Icon, children, className, ...rest }: ComponentProps<"button"> & { kind?: BtnKind; small?: boolean; icon?: LucideIcon }) {
  return (
    <button className={cx(btnClass(kind, small), className)} {...rest}>
      {Icon && <Icon size={small ? 14 : 16} />}
      {children}
    </button>
  );
}
export function BtnLink({ kind = "primary", small, icon: Icon, children, className, ...rest }: ComponentProps<typeof Link> & { kind?: BtnKind; small?: boolean; icon?: LucideIcon }) {
  return (
    <Link className={cx(btnClass(kind, small), className)} {...rest}>
      {Icon && <Icon size={small ? 14 : 16} />}
      {children}
    </Link>
  );
}

export function KPI({ label, value, sub, tone = "sage", icon: Icon, href }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone; icon?: LucideIcon; href?: string }) {
  const body = (
    <Card className={cx("h-full", href && "transition-colors hover:border-sage/50")}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-[12.5px] font-semibold text-muted">{label}</div>
        {Icon && <Icon size={16} className={TEXT[tone]} />}
      </div>
      <div className={cx("tnum mt-1.5 text-[28px] font-extrabold leading-tight", TEXT[tone])}>{value}</div>
      {sub && <div className="mt-1 text-xs leading-snug text-muted">{sub}</div>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function SectionTitle({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[21px] font-extrabold text-ink">{title}</h1>
        {sub && <div className="mt-0.5 text-[13px] text-muted">{sub}</div>}
      </div>
      {right && <div className="flex flex-wrap gap-2">{right}</div>}
    </div>
  );
}

export function TabLinks({ tabs, value }: { tabs: { id: string; label: string; href: string; count?: number }[]; value: string }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl bg-bg p-1">
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <Link key={t.id} href={t.href} scroll={false}
            className={cx("inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[13px] font-bold", on ? "bg-panel2 text-sage-ink" : "text-muted hover:text-sage-ink")}>
            {t.label}
            {t.count != null && (
              <span className={cx("rounded-[10px] px-1.5 text-[11px]", on ? "bg-sage text-bg" : "bg-line text-muted")}>{t.count}</span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

/** Responsive table: scrolls horizontally on small screens. */
export function Table({ head, children, minWidth = 640 }: { head: ReactNode[]; children: ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px]" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-line text-left text-[11.5px] font-bold uppercase tracking-wide text-muted">
            {head.map((h, i) => <th key={i} className="px-3 py-1.5 font-bold">{h}</th>)}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:hover]:bg-panel2 [&_td]:px-3 [&_td]:py-2.5">{children}</tbody>
      </table>
    </div>
  );
}

export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const ini = (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-panel2 font-extrabold text-sage-ink"
      style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {ini || "?"}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-3 py-6 text-center text-[13px] text-muted">{children}</div>;
}

/* ───────── form fields ───────── */
export const inputClass = "w-full rounded-[10px] border border-line bg-bg px-3 py-2 text-[13.5px] text-ink outline-none placeholder:text-muted/70 focus:border-sage/60";

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <div className="mb-1 text-[11.5px] font-bold uppercase tracking-wide text-muted">{label}</div>
      {children}
      {hint && <div className="mt-1 text-[11.5px] text-muted">{hint}</div>}
    </label>
  );
}
export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={cx(inputClass, props.className)} />;
}
export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={cx(inputClass, props.className)} />;
}
export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea {...props} className={cx(inputClass, "min-h-20", props.className)} />;
}
export function Checkbox({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[13.5px]">
      <input type="checkbox" {...props} className="size-4 accent-[#bfc3a6]" />
      {label}
    </label>
  );
}

/* ───────── brand ───────── */
export function DoEatMark({ scale = 1, withLabel }: { scale?: number; withLabel?: boolean }) {
  return (
    <div className="inline-flex items-center leading-none text-sage" style={{ gap: 8 * scale }}>
      <span style={{ fontSize: 34 * scale, fontWeight: 300, marginTop: -4 * scale }}>[</span>
      <div className="text-center">
        <div style={{ fontWeight: 800, fontSize: 19 * scale, letterSpacing: "0.06em" }}>DO</div>
        <div className="font-display italic" style={{ fontSize: 19 * scale, marginTop: -2 * scale }}>eat.</div>
      </div>
      <span style={{ fontSize: 34 * scale, fontWeight: 300, marginTop: -4 * scale }}>]</span>
      {withLabel && <span className="ml-1.5 font-semibold tracking-[0.18em] text-muted" style={{ fontSize: 11 * scale }}>ADMIN</span>}
    </div>
  );
}

/* ───────── day types (rules from SPEC §3, colors from the mock-up) ───────── */
export const DAY: Record<"A" | "B", { name: string; short: string; tone: Tone }> = {
  A: { name: "Día A", short: "Carbs (fruta) + proteína", tone: "yellow" },
  B: { name: "Día B", short: "Grasa + proteína", tone: "green" },
};
export function DayBadge({ day }: { day: "A" | "B" }) {
  return <Badge tone={DAY[day].tone}>{DAY[day].name} · {DAY[day].short}</Badge>;
}
