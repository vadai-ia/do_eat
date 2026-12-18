import Link from "next/link";
import { cx } from "@/components/ui";

// Sub-sections of a sidebar item (the sidebar has 7 items; some pages live inside one of them).
const SECTIONS = {
  generaciones: [
    { id: "grupos", label: "Generaciones", href: "/admin/grupos" },
    { id: "clientes", label: "Clientes", href: "/admin/clientes" },
  ],
  agente: [
    { id: "agentes", label: "Ask Rudy · Ask Vero", href: "/admin/agentes" },
    { id: "alimentos", label: "Lista de alimentos", href: "/admin/alimentos" },
  ],
} as const;

type Section = keyof typeof SECTIONS;

/** Segmented switch shown above the page title, e.g. Generaciones | Clientes. */
export function SectionTabs<S extends Section>({ section, value }: { section: S; value: (typeof SECTIONS)[S][number]["id"] }) {
  return (
    <nav className="mb-3 inline-flex rounded-[10px] border border-line bg-panel p-0.5 text-[13px]">
      {SECTIONS[section].map((t) => (
        <Link key={t.id} href={t.href} aria-current={t.id === value ? "page" : undefined}
          className={cx("rounded-lg px-3 py-1.5 font-bold", t.id === value ? "bg-panel2 text-sage-ink" : "text-muted hover:text-sage-ink")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
