"use client";

import { Download } from "lucide-react";
import { Btn } from "@/components/ui";

/** Opens the browser's print dialog; "Guardar como PDF" there gives the PDF for Materiales. */
export function PrintButton() {
  return <Btn small kind="ghost" icon={Download} onClick={() => window.print()} className="print-hide">Descargar PDF</Btn>;
}
