import { MessageCircle, ShieldAlert } from "lucide-react";
import { adminDb } from "../_lib/server";
import { Badge, Card, CardTitle, SectionTitle } from "@/components/ui";

export const metadata = { title: "WhatsApp" };

// Placeholder: the WhatsApp module (official number + agent via Whaapy) is confirmed in the menu,
// but its rules are still open (docs/OPEN_QUESTIONS.md, section N). Nothing here talks to WhatsApp yet.
export default async function WhatsAppPage() {
  await adminDb(); // admin only

  return (
    <div className="animate-in">
      <SectionTitle
        title="WhatsApp"
        sub="Número oficial de DO EAT, separado del personal de Rudy, con un agente que atiende a los leads."
        right={<Badge tone="yellow">Pendiente de configurar</Badge>}
      />

      <div className="grid gap-3.5 lg:grid-cols-2">
        <Card>
          <CardTitle>Qué va a hacer este módulo</CardTitle>
          <ul className="list-disc space-y-1.5 pl-5 text-[13.5px] text-muted">
            <li>Bandeja compartida: Rudy y Vero ven las conversaciones y pueden tomar cualquiera.</li>
            <li>Agente que responde a leads de Instagram y pauta: qué es el método, precio, fechas y liga de inscripción.</li>
            <li>Recordatorios de sesión y rescate de quien no pagó.</li>
            <li>Nunca da información médica: esos casos pasan a Vero.</li>
          </ul>
          <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-yellow/40 p-2.5 text-[12.5px] text-muted">
            <ShieldAlert size={15} className="mt-0.5 shrink-0 text-yellow" />
            WhatsApp no permite agentes de IA dentro de grupos. La comunidad vive en la plataforma; este número es para captación y conversaciones 1 a 1.
          </div>
        </Card>

        <Card>
          <CardTitle>Para conectarlo se necesita</CardTitle>
          <ul className="space-y-2 text-[13.5px]">
            {[
              "Un número nuevo, exclusivo para DO EAT",
              "Acceso a la cuenta de Meta Business de DO EAT",
              "Cuenta de Whaapy y su API key",
              "Respuestas aprobadas: precio, fechas, qué decir y cuándo pasar con Rudy o Vero",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <MessageCircle size={15} className="mt-0.5 shrink-0 text-sage" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
