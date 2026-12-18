"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Btn, Card } from "@/components/ui";

export default function ClientError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card className="mx-auto mt-10 max-w-lg border-red/40 text-center">
      <AlertTriangle className="mx-auto mb-2 text-red" />
      <div className="mb-1 font-display text-lg font-extrabold">No se pudo completar</div>
      <p className="mb-4 text-[13.5px] text-muted">{error.message || "Ocurrió un error inesperado."}</p>
      <Btn kind="soft" icon={RotateCcw} onClick={reset}>Volver a intentar</Btn>
    </Card>
  );
}
