import Link from "next/link";
import { DoEatMark } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <DoEatMark />
      <h1 className="font-display text-2xl font-extrabold">No encontramos esta página</h1>
      <Link href="/" className="text-sage hover:text-sage-ink">Ir al inicio →</Link>
    </main>
  );
}
