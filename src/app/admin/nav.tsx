"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import {
  LayoutDashboard, CalendarClock, Users2, MessageCircle, Wallet, UtensilsCrossed, Bot, Settings, Menu, X,
} from "lucide-react";
import { cx, DoEatMark } from "@/components/ui";

// `also`: other sections that live inside this item (sub-tabs), so the item stays highlighted there.
export const NAV = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard, also: [] },
  { href: "/admin/agenda", label: "Agenda y cupos", icon: CalendarClock, also: [] },
  { href: "/admin/grupos", label: "Generaciones", icon: Users2, also: ["/admin/clientes"] },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle, also: [] },
  { href: "/admin/pagos", label: "Pagos", icon: Wallet, also: [] },
  { href: "/admin/contenido", label: "Contenido", icon: UtensilsCrossed, also: [] },
  { href: "/admin/agentes", label: "Agente de IA", icon: Bot, also: ["/admin/alimentos"] },
] as const;

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

function NavList({ path, onNavigate }: { path: string | null; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon, also }) => {
        const on = path !== null && (href === "/admin" ? path === "/admin" : [href, ...also].some((h) => under(path, h)));
        return (
          <Link key={href} href={href} onClick={onNavigate}
            className={cx(
              "flex items-center gap-2.5 rounded-lg border-l-[3px] px-2.5 py-2 text-[13.5px]",
              on ? "border-sage bg-panel2 font-extrabold text-sage-ink" : "border-transparent font-semibold text-muted hover:text-sage-ink",
            )}>
            <Icon size={17} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Gear link to Ajustes, shown next to the user card. */
export function SettingsLink() {
  return (
    <Suspense fallback={<SettingsLinkInner on={false} />}>
      <ActiveSettingsLink />
    </Suspense>
  );
}
function ActiveSettingsLink() {
  const path = usePathname();
  return <SettingsLinkInner on={path !== null && under(path, "/admin/ajustes")} />;
}
function SettingsLinkInner({ on }: { on: boolean }) {
  return (
    <Link href="/admin/ajustes" title="Ajustes" aria-label="Ajustes"
      className={cx("rounded-lg p-1.5 hover:bg-panel2 hover:text-sage-ink", on ? "bg-panel2 text-sage-ink" : "text-muted")}>
      <Settings size={16} />
    </Link>
  );
}

function ActiveNav({ onNavigate }: { onNavigate?: () => void }) {
  return <NavList path={usePathname()} onNavigate={onNavigate} />;
}

// The pathname is request data: the static shell renders the plain list, the active state streams in.
function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavList path={null} onNavigate={onNavigate} />}>
      <ActiveNav onNavigate={onNavigate} />
    </Suspense>
  );
}

/** Desktop sidebar + mobile drawer. `footer` is rendered by the server (user card, sign out). */
export function AdminChrome({ footer, header, children }: { footer: ReactNode; header: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const sidebar = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col px-3 py-4">
      <div className="px-2 pb-4"><DoEatMark scale={0.85} withLabel /></div>
      <NavLinks onNavigate={onNavigate} />
      <div className="mt-auto pt-4">{footer}</div>
    </div>
  );
  return (
    <div className="flex min-h-screen bg-bg text-ink">
      <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 overflow-auto border-r border-line bg-panel lg:block">
        {sidebar()}
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-[260px] overflow-auto border-r border-line bg-panel animate-in" onClick={(e) => e.stopPropagation()}>
            <button aria-label="Cerrar menú" onClick={() => setOpen(false)} className="absolute left-[220px] top-4 text-muted"><X size={20} /></button>
            {sidebar(() => setOpen(false))}
          </aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-line bg-bg/95 px-4 py-2.5 backdrop-blur sm:px-5">
          <button aria-label="Abrir menú" onClick={() => setOpen(true)} className="text-muted lg:hidden"><Menu size={22} /></button>
          {header}
        </header>
        <main className="max-w-[1360px] px-4 pb-16 pt-4 sm:px-5">{children}</main>
      </div>
    </div>
  );
}
