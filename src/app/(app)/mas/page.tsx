import Link from "next/link";
import { BookOpen, ChevronRight, LogOut, ShieldCheck, ShoppingCart, Store } from "lucide-react";
import { clientDb } from "../_lib/server";
import { MORE } from "../client-nav";
import { signOut } from "@/app/login/actions";
import { Avatar, Badge, Card, SectionTitle } from "@/components/ui";

export const metadata = { title: "Más" };

export default async function Mas() {
  const { user } = await clientDb();
  return (
    <div className="mx-auto max-w-xl space-y-3.5">
      <SectionTitle title="Más" />
      <Card className="flex items-center gap-3">
        <Avatar name={user.fullName || user.email || "?"} size={44} />
        <div className="min-w-0 flex-1">
          <div className="font-extrabold">{user.fullName || "Sin nombre"}</div>
          <div className="truncate text-xs text-muted">{user.email}</div>
        </div>
        {user.planType && <Badge tone="sage">{user.planType === "GROUP" ? "Plan grupal" : "Plan individual"}</Badge>}
      </Card>

      <Card pad={false} className="divide-y divide-line">
        {MORE.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3.5 text-[14px] font-semibold hover:bg-panel2">
            <Icon size={19} className="text-sage" />
            <span className="flex-1">{label}</span>
            <ChevronRight size={17} className="text-muted" />
          </Link>
        ))}
        {[{ href: "/recetas/super", label: "Lista del súper", icon: ShoppingCart }, { href: "/mas/proveedores", label: "Proveedores", icon: Store }, { href: "/mas/guia", label: "Cómo usar DO EAT", icon: BookOpen }].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3.5 text-[14px] font-semibold hover:bg-panel2">
            <Icon size={19} className="text-sage" />
            <span className="flex-1">{label}</span>
            <ChevronRight size={17} className="text-muted" />
          </Link>
        ))}
        {user.role === "admin" && (
          <Link href="/admin" className="flex items-center gap-3 px-4 py-3.5 text-[14px] font-semibold hover:bg-panel2">
            <ShieldCheck size={19} className="text-sage" />
            <span className="flex-1">Panel admin</span>
            <ChevronRight size={17} className="text-muted" />
          </Link>
        )}
      </Card>

      <form action={signOut}>
        <button className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-line bg-panel px-4 py-3 text-[14px] font-bold text-red hover:bg-panel2">
          <LogOut size={17} /> Cerrar sesión
        </button>
      </form>
    </div>
  );
}
