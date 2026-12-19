import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { clientDb } from "../../_lib/server";
import { PrintButton } from "./print-button";
import { GuideBody } from "@/components/guide-body";
import { Card, DoEatMark, Empty, SectionTitle } from "@/components/ui";

export const metadata = { title: "Cómo usar DO EAT" };

type Section = { id: string; slug: string; title: string; body: string };

export default async function Guia() {
  const { db } = await clientDb();
  const { data, error } = await db.from("guide_sections").select("id, slug, title, body").eq("is_published", true).order("sort_order");
  if (error) throw new Error(error.message);
  const sections = (data ?? []) as Section[];

  return (
    <div className="mx-auto max-w-2xl space-y-3.5">
      <Link href="/mas" className="print-hide inline-flex items-center gap-1 text-[13px] font-semibold text-sage hover:text-sage-ink">
        <ArrowLeft size={15} /> Más
      </Link>
      <div className="hidden print:block"><DoEatMark withLabel /></div>
      <SectionTitle title="Cómo usar DO EAT" sub="Todo lo que necesitas saber antes de tu primera sesión." right={sections.length > 0 && <PrintButton />} />

      {sections.length === 0 ? <Card><Empty>La guía estará disponible pronto.</Empty></Card> : (
        <>
          <nav aria-label="Contenido" className="print-hide flex flex-wrap gap-1.5">
            {sections.map((s) => (
              <a key={s.id} href={`#${s.slug}`} className="rounded-full border border-line px-2.5 py-1 text-[12.5px] text-muted hover:border-sage/50 hover:text-ink">{s.title}</a>
            ))}
          </nav>
          {sections.map((s) => (
            <Card key={s.id} id={s.slug} className="scroll-mt-20 break-inside-avoid">
              <h2 className="mb-2 font-display text-[18px] font-extrabold">{s.title}</h2>
              <GuideBody text={s.body} />
            </Card>
          ))}
        </>
      )}
    </div>
  );
}
