import { Download, ExternalLink, FileText, PlayCircle } from "lucide-react";
import { clientDb } from "../_lib/server";
import { Badge, Card, Empty, SectionTitle } from "@/components/ui";

export const metadata = { title: "Materiales" };

type Material = { id: string; title: string; description: string | null; kind: string; file_path: string | null; url: string | null };

export default async function Materiales() {
  const { db } = await clientDb();
  // RLS already limits to published materials for everyone, the user's plan, or their groups.
  const { data, error } = await db.from("materials").select("id, title, description, kind, file_path, url").eq("is_published", true).order("created_at");
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Material[];

  // Private bucket: short-lived signed links, created at render.
  const links = await Promise.all(rows.map(async (m) => {
    if (m.url) return m.url;
    if (!m.file_path) return null;
    const { data: s } = await db.storage.from("materials").createSignedUrl(m.file_path, 60 * 60);
    return s?.signedUrl ?? null;
  }));

  return (
    <div className="space-y-3.5">
      <SectionTitle title="Materiales" sub="Guías y recursos de Rudy y Vero." />
      {rows.length ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {rows.map((m, i) => {
            const isVideo = m.kind.toLowerCase().includes("video");
            const Icon = isVideo ? PlayCircle : FileText;
            const href = links[i];
            return (
              <Card key={m.id} pad={false} className="flex items-start gap-3 p-3.5">
                <span className="rounded-[10px] bg-panel2 p-2 text-sage-ink"><Icon size={20} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5"><b className="text-[14px]">{m.title}</b><Badge tone="muted">{m.kind}</Badge></div>
                  {m.description && <div className="text-xs text-muted">{m.description}</div>}
                  {href ? (
                    <a href={href} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-sage hover:text-sage-ink">
                      {m.url ? <><ExternalLink size={13} /> Abrir</> : <><Download size={13} /> Descargar</>}
                    </a>
                  ) : <div className="mt-1.5 text-xs text-muted">Archivo no disponible.</div>}
                </div>
              </Card>
            );
          })}
        </div>
      ) : <Card><Empty>Todavía no hay materiales publicados.</Empty></Card>}
    </div>
  );
}
