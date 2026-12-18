import { Clock, MapPin, MessageSquare, PlayCircle, Video } from "lucide-react";
import { clientDb, myGroupIds } from "../_lib/server";
import { Avatar, Badge, Card, CardTitle, DayBadge, Empty, SectionTitle, TabLinks } from "@/components/ui";
import { fechaCorta, fechaLarga, hora } from "@/lib/format";

export const metadata = { title: "Mi grupo" };

type Group = { id: string; code: string | null; name: string; coach: string | null; modality: string; starts_on: string | null; is_active: boolean };
type Session = { id: string; title: string; starts_at: string; modality: string; coach: string | null; location_or_url: string | null; recording_url: string | null };
type Post = { id: string; author_id: string; body: string | null; ate_text: string | null; day_type: "A" | "B" | null; created_at: string };

export default async function MiGrupo({ searchParams }: PageProps<"/grupo">) {
  const sp = await searchParams;
  const { db, user } = await clientDb();
  const ids = await myGroupIds(db, user.id);
  if (!ids.length) {
    return (
      <>
        <SectionTitle title="Mi grupo" />
        <Card><Empty>Todavía no estás en un grupo. Rudy y Vero te agregarán a tu generación.</Empty></Card>
      </>
    );
  }

  const { data: groupRows, error: gErr } = await db.from("groups").select("id, code, name, coach, modality, starts_on, is_active").in("id", ids).order("starts_on", { ascending: false });
  if (gErr) throw new Error(gErr.message);
  const groups = (groupRows ?? []) as Group[];
  const selected = groups.find((g) => g.id === sp.g) ?? groups.find((g) => g.is_active) ?? groups[0];
  if (!selected) return <Card><Empty>No encontramos tu grupo.</Empty></Card>;

  const now = new Date().toISOString();
  const [members, upcoming, past, posts] = await Promise.all([
    db.from("group_members").select("user_id").eq("group_id", selected.id),
    db.from("sessions").select("id, title, starts_at, modality, coach, location_or_url, recording_url").eq("group_id", selected.id).gte("starts_at", now).order("starts_at"),
    db.from("sessions").select("id, title, starts_at, modality, coach, location_or_url, recording_url").eq("group_id", selected.id).lt("starts_at", now).order("starts_at", { ascending: false }),
    db.from("posts").select("id, author_id, body, ate_text, day_type, created_at").eq("group_id", selected.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const err = [members, upcoming, past, posts].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const memberIds = (members.data ?? []).map((m: { user_id: string }) => m.user_id);
  const authorIds = [...new Set([...memberIds, ...((posts.data ?? []) as Post[]).map((p) => p.author_id)])];
  const { data: people } = authorIds.length
    ? await db.from("public_profiles").select("id, full_name").in("id", authorIds)
    : { data: [] };
  const nameOf = new Map(((people ?? []) as { id: string; full_name: string }[]).map((p) => [p.id, p.full_name]));

  return (
    <div className="space-y-3.5">
      <SectionTitle title={selected.name}
        sub={[selected.code, selected.coach && `Coach: ${selected.coach}`, selected.starts_on && `Inicio: ${fechaLarga(selected.starts_on)}`].filter(Boolean).join(" · ")} />
      {groups.length > 1 && (
        <TabLinks value={selected.id} tabs={groups.map((g) => ({ id: g.id, label: g.code ?? g.name, href: `/grupo?g=${g.id}` }))} />
      )}

      <div className="grid gap-3.5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3.5">
          <Card>
            <CardTitle>Muro del grupo</CardTitle>
            <p className="mb-2 text-[12.5px] text-muted">Aquí verás lo que comen tus compañeros, sus fotos y comentarios. Publicar llega en la siguiente fase.</p>
            {posts.data?.length ? (
              <ul className="space-y-2.5">
                {(posts.data as Post[]).map((p) => (
                  <li key={p.id} className="rounded-[12px] border border-line bg-bg p-3">
                    <div className="mb-1.5 flex items-center gap-2">
                      <Avatar name={nameOf.get(p.author_id) ?? "?"} size={28} />
                      <b className="text-[13px]">{nameOf.get(p.author_id) ?? "Integrante"}</b>
                      <span className="ml-auto text-[11.5px] text-muted">{fechaCorta(p.created_at)} · {hora(p.created_at)}</span>
                    </div>
                    {p.day_type && <div className="mb-1"><DayBadge day={p.day_type} /></div>}
                    {p.ate_text && <div className="text-[13.5px]"><span className="text-muted">Comí: </span>{p.ate_text}</div>}
                    {p.body && <p className="text-[13.5px]">{p.body}</p>}
                  </li>
                ))}
              </ul>
            ) : <Empty><MessageSquare className="mx-auto mb-1" size={18} />Aún no hay publicaciones.</Empty>}
          </Card>
        </div>

        <div className="space-y-3.5">
          <Card>
            <CardTitle>Próximas sesiones</CardTitle>
            {upcoming.data?.length ? <SessionList rows={upcoming.data as Session[]} /> : <Empty>Sin sesiones programadas.</Empty>}
          </Card>
          {!!past.data?.length && (
            <Card>
              <CardTitle>Sesiones pasadas</CardTitle>
              <SessionList rows={past.data as Session[]} past />
            </Card>
          )}
          <Card>
            <CardTitle>Integrantes <Badge tone="muted">{memberIds.length}</Badge></CardTitle>
            <ul className="space-y-2">
              {memberIds.map((id: string) => (
                <li key={id} className="flex items-center gap-2 text-[13.5px]">
                  <Avatar name={nameOf.get(id) ?? "?"} size={28} />
                  <span>{nameOf.get(id) ?? "Integrante"}</span>
                  {id === user.id && <Badge tone="sage">Tú</Badge>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SessionList({ rows, past }: { rows: Session[]; past?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((s) => {
        const isUrl = s.location_or_url?.startsWith("http");
        return (
          <li key={s.id} className="py-2.5 text-[13.5px]">
            <div className="font-semibold">{s.title}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span className="inline-flex items-center gap-1"><Clock size={12} /> {fechaCorta(s.starts_at)} · {hora(s.starts_at)}</span>
              {s.coach && <span>{s.coach}</span>}
            </div>
            {!past && s.location_or_url && (
              isUrl
                ? <a href={s.location_or_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-sage hover:text-sage-ink"><Video size={13} /> Entrar a la sesión</a>
                : <div className="mt-1 inline-flex items-center gap-1 text-xs text-muted"><MapPin size={13} /> {s.location_or_url}</div>
            )}
            {past && s.recording_url && (
              <a href={s.recording_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-sage hover:text-sage-ink"><PlayCircle size={13} /> Ver grabación</a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
