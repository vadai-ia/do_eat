import Link from "next/link";
import { ArrowLeft, AtSign, Globe, MapPin, MessageCircle, Tag } from "lucide-react";
import { clientDb } from "../../_lib/server";
import { Avatar, Badge, Card, Empty, SectionTitle, TabLinks, cx } from "@/components/ui";

export const metadata = { title: "Proveedores" };

type Provider = {
  id: string; kind: "cocina" | "ejercicio"; name: string; description: string | null; phone: string | null;
  website: string | null; instagram: string | null; city: string | null; discount_text: string | null; logo_path: string | null;
};
const KINDS = { cocina: "Cocina", ejercicio: "Ejercicio" } as const;

/** Kitchen and exercise providers recommended by DO EAT (admin-managed, read-only here). */
export default async function Proveedores({ searchParams }: PageProps<"/mas/proveedores">) {
  const sp = await searchParams;
  const kind = sp.tipo === "ejercicio" ? "ejercicio" : "cocina";
  const { db } = await clientDb();
  const { data, error } = await db.from("providers").select("id, kind, name, description, phone, website, instagram, city, discount_text, logo_path")
    .order("sort_order").order("name");
  if (error) throw new Error(error.message);
  const all = (data ?? []) as Provider[];
  const cities = [...new Set(all.filter((p) => p.kind === kind && p.city).map((p) => p.city!))].sort((a, b) => a.localeCompare(b, "es"));
  const city = typeof sp.ciudad === "string" && cities.includes(sp.ciudad) ? sp.ciudad : null;
  const rows = all.filter((p) => p.kind === kind && (!city || p.city === city));

  const logos = rows.filter((p) => p.logo_path);
  const signed = logos.length ? (await db.storage.from("providers").createSignedUrls(logos.map((p) => p.logo_path!), 3600)).data ?? [] : [];
  const logoOf = new Map(logos.map((p, i) => [p.id, signed[i]?.signedUrl ?? null]));
  const href = (k: string, c?: string | null) => `/mas/proveedores?tipo=${k}${c ? `&ciudad=${encodeURIComponent(c)}` : ""}`;
  const wa = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^(\d{10})$/, "52$1")}`;

  return (
    <div className="mx-auto max-w-2xl space-y-3.5">
      <Link href="/mas" className="inline-flex items-center gap-1 text-[13px] font-semibold text-sage hover:text-sage-ink"><ArrowLeft size={15} /> Más</Link>
      <SectionTitle title="Proveedores" sub="Cocina y ejercicio recomendados por DO EAT." />
      <TabLinks value={kind} tabs={(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => ({
        id: k, label: KINDS[k], href: href(k), count: all.filter((p) => p.kind === k).length,
      }))} />
      {cities.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {[null, ...cities].map((c) => (
            <Link key={c ?? "todas"} href={href(kind, c)}
              className={cx("rounded-full border px-2.5 py-1 text-[12.5px]", city === c ? "border-sage bg-panel2 text-ink" : "border-line text-muted hover:text-ink")}>
              {c ?? "Todas las ciudades"}
            </Link>
          ))}
        </div>
      )}

      {rows.length === 0 ? <Card><Empty>Aún no hay proveedores de {KINDS[kind].toLowerCase()}.</Empty></Card> : rows.map((p) => {
        const logo = logoOf.get(p.id);
        return (
          <Card key={p.id}>
            <div className="flex items-start gap-3">
              {logo
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from Supabase Storage
                ? <img src={logo} alt={`Logo de ${p.name}`} className="size-12 shrink-0 rounded-[10px] border border-line bg-bg object-cover" />
                : <Avatar name={p.name} size={48} />}
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-extrabold">{p.name}</h2>
                {p.city && <div className="inline-flex items-center gap-1 text-xs text-muted"><MapPin size={12} /> {p.city}</div>}
                {p.description && <p className="mt-1 whitespace-pre-line text-[13.5px] text-muted">{p.description}</p>}
                {p.discount_text && <div className="mt-2"><Badge tone="yellow"><Tag size={11} /> {p.discount_text}</Badge></div>}
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] font-bold">
                  {p.phone && <a href={wa(p.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sage hover:text-sage-ink"><MessageCircle size={14} /> WhatsApp</a>}
                  {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sage hover:text-sage-ink"><Globe size={14} /> Sitio web</a>}
                  {p.instagram && <a href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sage hover:text-sage-ink"><AtSign size={14} /> {p.instagram}</a>}
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
