import type { ReactNode } from "react";
import { Card, DoEatMark } from "@/components/ui";

/** Shared frame for the sign-in, recovery and new-password screens. */
export function AuthCard({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(900px_500px_at_80%_-10%,#1c5a45_0%,#0b2a20_55%)] p-4">
      <Card className="w-full max-w-[420px] p-6 sm:p-7">
        <div className="mb-5 flex justify-center"><DoEatMark /></div>
        <h1 className="mb-1 text-center font-display text-2xl font-extrabold">{title}</h1>
        {sub && <p className="mb-5 text-center text-[13px] text-muted">{sub}</p>}
        {children}
      </Card>
    </main>
  );
}
