"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Home, Users2, Trophy, MessageCircleHeart, ChefHat, FileText, LineChart, MoreHorizontal } from "lucide-react";
import { cx, DoEatMark } from "@/components/ui";

// Client navigation (SPEC §5, confirmed 2026-12-07). `bar`: shown in the mobile bottom bar; the rest live under "Más".
export const SECTIONS = [
  { href: "/inicio", label: "Inicio", short: "Inicio", icon: Home, bar: true },
  { href: "/grupo", label: "Mi grupo", short: "Mi grupo", icon: Users2, bar: true },
  { href: "/comunidad", label: "Comunidad y retos", short: "Comunidad", icon: Trophy, bar: false },
  { href: "/ask", label: "Ask Rudy/Vero", short: "Ask", icon: MessageCircleHeart, bar: true },
  { href: "/recetas", label: "Recetas", short: "Recetas", icon: ChefHat, bar: true },
  { href: "/materiales", label: "Materiales", short: "Materiales", icon: FileText, bar: false },
  { href: "/progreso", label: "Mi progreso", short: "Progreso", icon: LineChart, bar: false },
] as const;

export const MORE = SECTIONS.filter((s) => !s.bar);
const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

function Sidebar({ path }: { path: string | null }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {SECTIONS.map(({ href, label, icon: Icon }) => {
        const on = path !== null && under(path, href);
        return (
          <Link key={href} href={href}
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

function BottomBar({ path }: { path: string | null }) {
  const items = [...SECTIONS.filter((s) => s.bar), { href: "/mas", short: "Más", icon: MoreHorizontal }];
  return (
    <nav className="print-hide fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {items.map(({ href, short, icon: Icon }) => {
        const on = path !== null && (href === "/mas"
          ? under(path, "/mas") || MORE.some((m) => under(path, m.href))
          : under(path, href));
        return (
          <Link key={href} href={href}
            className={cx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold", on ? "text-sage-ink" : "text-muted")}>
            <span className={cx("rounded-full px-3 py-0.5", on && "bg-panel2")}><Icon size={20} /></span>
            {short}
          </Link>
        );
      })}
    </nav>
  );
}

// The pathname is request data: the static shell renders the plain nav, the active state streams in.
function ActiveSidebar() { return <Sidebar path={usePathname()} />; }
function ActiveBottomBar() { return <BottomBar path={usePathname()} />; }

/** Mobile: top bar + bottom bar. Desktop: sidebar with the 7 sections. */
export function ClientChrome({ header, footer, children }: { header: ReactNode; footer: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-bg text-ink">
      <aside className="print-hide sticky top-0 hidden h-screen w-[236px] shrink-0 overflow-auto border-r border-line bg-panel lg:block">
        <div className="flex h-full flex-col px-3 py-4">
          <div className="px-2 pb-4"><DoEatMark scale={0.85} /></div>
          <Suspense fallback={<Sidebar path={null} />}><ActiveSidebar /></Suspense>
          <div className="mt-auto pt-4">{footer}</div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="print-hide sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-bg/95 px-4 py-2.5 backdrop-blur sm:px-5">
          <div className="lg:hidden"><DoEatMark scale={0.6} /></div>
          {header}
        </header>
        <main className="mx-auto max-w-[1100px] px-4 pb-28 pt-4 sm:px-5 lg:pb-16">{children}</main>
      </div>
      <Suspense fallback={<BottomBar path={null} />}><ActiveBottomBar /></Suspense>
    </div>
  );
}
