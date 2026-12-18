import { Suspense } from "react";
import { connection } from "next/server";
import { LogOut } from "lucide-react";
import { AdminChrome, SettingsLink } from "./nav";
import { getCurrentUser } from "@/lib/auth";
import { isPreviewMode } from "@/lib/supabase/preview";
import { fechaLarga } from "@/lib/format";
import { signOut } from "@/app/login/actions";
import { Avatar, Badge } from "@/components/ui";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminChrome
      header={
        <Suspense fallback={<div className="h-5 w-40 animate-soft-pulse rounded bg-panel" />}>
          <HeaderInfo />
        </Suspense>
      }
      footer={
        <Suspense fallback={null}>
          <UserCard />
        </Suspense>
      }
    >
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </AdminChrome>
  );
}

async function HeaderInfo() {
  await connection();
  const user = await getCurrentUser();
  return (
    <>
      <div className="text-[13px] text-muted">{fechaLarga(new Date())}</div>
      {isPreviewMode() && <Badge tone="yellow">Vista previa · datos de ejemplo (configura Supabase para guardar)</Badge>}
      <div className="ml-auto flex items-center gap-2.5">
        <Badge tone="sage">Admin</Badge>
        {user && <Avatar name={user.fullName || user.email || "?"} size={34} />}
      </div>
    </>
  );
}

async function UserCard() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="rounded-[10px] bg-bg p-2.5 text-xs leading-relaxed text-muted">
      <div className="flex items-start justify-between gap-2">
        <b className="text-ink">{user.fullName || "Sin nombre"}</b>
        <SettingsLink />
      </div>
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
      <div className="h-7 w-56 animate-soft-pulse rounded bg-panel" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 animate-soft-pulse rounded-[14px] bg-panel" />)}
      </div>
    </div>
  );
}
