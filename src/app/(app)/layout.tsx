import { Suspense } from "react";
import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";
import { ClientChrome } from "./client-nav";
import { clientDb } from "./_lib/server";
import { isPreviewMode } from "@/lib/supabase/preview";
import { signOut } from "@/app/login/actions";
import { Avatar, Badge } from "@/components/ui";

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClientChrome
      header={<Suspense fallback={<div className="ml-auto h-8 w-8 animate-soft-pulse rounded-full bg-panel" />}><HeaderInfo /></Suspense>}
      footer={<Suspense fallback={null}><UserCard /></Suspense>}
    >
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </ClientChrome>
  );
}

async function HeaderInfo() {
  const { user } = await clientDb();
  return (
    <>
      {isPreviewMode() && <Badge tone="yellow">Vista previa · datos de ejemplo</Badge>}
      <div className="ml-auto flex items-center gap-2.5">
        {user.role === "admin" && (
          <Link href="/admin" className="inline-flex items-center gap-1 text-xs font-bold text-sage hover:text-sage-ink">
            <ShieldCheck size={14} /> Panel admin
          </Link>
        )}
        <span className="hidden text-[13px] font-semibold sm:inline">{user.fullName.split(" ")[0]}</span>
        <Link href="/mas" aria-label="Mi cuenta"><Avatar name={user.fullName || user.email || "?"} size={32} /></Link>
      </div>
    </>
  );
}

async function UserCard() {
  const { user } = await clientDb();
  return (
    <div className="rounded-[10px] bg-bg p-2.5 text-xs leading-relaxed text-muted">
      <b className="text-ink">{user.fullName || "Sin nombre"}</b>
      <div className="truncate">{user.email}</div>
      <form action={signOut} className="mt-2">
        <button className="inline-flex items-center gap-1.5 text-sage hover:text-sage-ink"><LogOut size={13} /> Cerrar sesión</button>
      </form>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-3">
      <div className="h-7 w-48 animate-soft-pulse rounded bg-panel" />
      <div className="h-32 animate-soft-pulse rounded-[14px] bg-panel" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-24 animate-soft-pulse rounded-[14px] bg-panel" />
        <div className="h-24 animate-soft-pulse rounded-[14px] bg-panel" />
      </div>
    </div>
  );
}
