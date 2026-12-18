import { Lock, LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { Card, DoEatMark } from "@/components/ui";

export const metadata = { title: "Acceso no activo" };

// Shown when the user is inactive or has no paid access (has_access() = false). Payment flow: TASKS 3.3–3.5.
export default function SinAcceso() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-[420px] p-6 text-center">
        <div className="mb-4 flex justify-center"><DoEatMark /></div>
        <Lock className="mx-auto mb-2 text-yellow" />
        <h1 className="mb-1 font-display text-xl font-extrabold">Tu acceso no está activo</h1>
        <p className="mb-5 text-[13.5px] text-muted">Si ya hiciste tu pago, escríbele a Rudy o Vero para activarlo.</p>
        <form action={signOut}>
          <button className="inline-flex items-center gap-1.5 text-[13px] font-bold text-sage hover:text-sage-ink"><LogOut size={14} /> Cerrar sesión</button>
        </form>
      </Card>
    </main>
  );
}
