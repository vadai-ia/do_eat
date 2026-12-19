import { BarChart3, Bot, Clock, MapPin, MessageSquare, PlayCircle, Video } from "lucide-react";
import { clientDb, myGroupIds } from "../_lib/server";
import { deleteComment, deletePost, vote } from "./actions";
import { CommentForm, Composer, DeleteText, LiveMembers, ReportButton, VoteButton, type WallFood } from "./wall";
import { PollResults, pollData, pollOpen } from "@/components/poll-results";
import { Avatar, Card, CardTitle, DayBadge, Empty, SectionTitle, TabLinks } from "@/components/ui";
import { fechaCorta, fechaLarga, hora } from "@/lib/format";
import { isPreviewMode } from "@/lib/supabase/preview";

export const metadata = { title: "Mi grupo" };

type Group = { id: string; code: string | null; name: string; coach: string | null; modality: string; starts_on: string | null; is_active: boolean };
type Session = { id: string; title: string; starts_at: string; modality: string; coach: string | null; location_or_url: string | null; recording_url: string | null };
type Post = { id: string; author_id: string; body: string | null; ate_text: string | null; day_type: "A" | "B" | null; created_at: string };
type Comment = { id: string; post_id: string; author_id: string | null; is_bot: boolean; body: string; created_at: string };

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
  const [members, upcoming, past, posts, foods, polls] = await Promise.all([
    db.from("group_members").select("user_id").eq("group_id", selected.id),
    db.from("sessions").select("id, title, starts_at, modality, coach, location_or_url, recording_url").eq("group_id", selected.id).gte("starts_at", now).order("starts_at"),
    db.from("sessions").select("id, title, starts_at, modality, coach, location_or_url, recording_url").eq("group_id", selected.id).lt("starts_at", now).order("starts_at", { ascending: false }),
    db.from("posts").select("id, author_id, body, ate_text, day_type, created_at").eq("group_id", selected.id).is("deleted_at", null)
      .order("created_at", { ascending: false }).limit(30),
    db.from("foods").select("id, day_type, section, name").neq("section", "dont").order("sort_order"),
    db.from("polls").select("id, question, closes_at, is_closed, created_at").eq("group_id", selected.id).order("created_at", { ascending: false }).limit(10),
  ]);
  const err = [members, upcoming, past, posts, foods, polls].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const postRows = (posts.data ?? []) as Post[];
  const postIds = postRows.map((p) => p.id);
  const [comments, media] = postIds.length
    ? await Promise.all([
        db.from("comments").select("id, post_id, author_id, is_bot, body, created_at").in("post_id", postIds).is("deleted_at", null).order("created_at"),
        db.from("post_media").select("post_id, storage_path").in("post_id", postIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  const err2 = comments.error ?? media.error;
  if (err2) throw new Error(err2.message);
  const commentRows = (comments.data ?? []) as Comment[];
  const mediaRows = (media.data ?? []) as { post_id: string; storage_path: string }[];
  const signed = mediaRows.length
    ? (await db.storage.from("wall").createSignedUrls(mediaRows.map((m) => m.storage_path), 3600)).data ?? []
    : [];
  const photoOf = new Map(mediaRows.map((m, i) => [m.post_id, signed[i]?.signedUrl ?? null]));

  type Poll = { id: string; question: string; closes_at: string | null; is_closed: boolean; created_at: string };
  const pollRows = (polls.data ?? []) as Poll[];
  const pollIds = pollRows.map((p) => p.id);
  const [pOpts, pVotes] = pollIds.length
    ? await Promise.all([
        db.from("poll_options").select("id, poll_id, label").in("poll_id", pollIds).order("sort_order"),
        db.from("poll_votes").select("poll_id, option_id, user_id").in("poll_id", pollIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  const err3 = pOpts.error ?? pVotes.error;
  if (err3) throw new Error(err3.message);
  const votes = (pVotes.data ?? []) as { poll_id: string; option_id: string; user_id: string }[];
  const { optionsOf, counts } = pollData((pOpts.data ?? []) as { id: string; poll_id: string; label: string }[], votes);
  const myVote = new Map(votes.filter((v) => v.user_id === user.id).map((v) => [v.poll_id, v.option_id]));

  const memberIds = (members.data ?? []).map((m: { user_id: string }) => m.user_id);
  const authorIds = [...new Set([...memberIds, ...postRows.map((p) => p.author_id), ...commentRows.flatMap((c) => (c.author_id ? [c.author_id] : []))])];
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
          {pollRows.length > 0 && (
            <Card id="encuestas" className="scroll-mt-20">
              <CardTitle><span className="inline-flex items-center gap-1.5"><BarChart3 size={16} /> Encuestas</span></CardTitle>
              <div className="space-y-4">
                {pollRows.map((p) => {
                  const open = pollOpen(p);
                  const opts = optionsOf.get(p.id) ?? [];
                  const mine = myVote.get(p.id) ?? null;
                  return (
                    <div key={p.id}>
                      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
                        <b className="text-[14px]">{p.question}</b>
                        <span className="text-[11.5px] text-muted">{open ? (p.closes_at ? `Cierra ${fechaCorta(p.closes_at)} · ${hora(p.closes_at)}` : "Abierta") : "Cerrada"}</span>
                      </div>
                      {open && !mine ? (
                        <div className="grid gap-1.5">
                          {opts.map((o) => (
                            <form key={o.id} action={vote}>
                              <input type="hidden" name="poll_id" value={p.id} />
                              <input type="hidden" name="option_id" value={o.id} />
                              <VoteButton label={o.label} chosen={false} />
                            </form>
                          ))}
                        </div>
                      ) : (
                        <>
                          <PollResults options={opts} counts={counts} mine={mine} />
                          {open && (
                            <details className="mt-1.5 text-[12.5px]">
                              <summary className="cursor-pointer text-sage hover:text-sage-ink">Cambiar mi voto</summary>
                              <div className="mt-1.5 grid gap-1.5">
                                {opts.map((o) => (
                                  <form key={o.id} action={vote}>
                                    <input type="hidden" name="poll_id" value={p.id} />
                                    <input type="hidden" name="option_id" value={o.id} />
                                    <VoteButton label={o.label} chosen={o.id === mine} />
                                  </form>
                                ))}
                              </div>
                            </details>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
          {selected.is_active && <Composer groupId={selected.id} foods={(foods.data ?? []) as WallFood[]} />}
          <Card>
            <CardTitle>Muro del grupo</CardTitle>
            {postRows.length ? (
              <ul className="space-y-2.5">
                {postRows.map((p) => {
                  const photo = photoOf.get(p.id);
                  const mine = p.author_id === user.id;
                  return (
                    <li key={p.id} id={`post-${p.id}`} className="scroll-mt-20 rounded-[12px] border border-line bg-bg p-3">
                      <div className="mb-1.5 flex items-center gap-2">
                        <Avatar name={nameOf.get(p.author_id) ?? "?"} size={28} />
                        <b className="text-[13px]">{nameOf.get(p.author_id) ?? "Integrante"}</b>
                        {p.day_type && <DayBadge day={p.day_type} />}
                        <span className="ml-auto text-[11.5px] text-muted">{fechaCorta(p.created_at)} · {hora(p.created_at)}</span>
                      </div>
                      {p.body && <p className="whitespace-pre-line text-[13.5px]">{p.body}</p>}
                      {p.ate_text && <div className="mt-1 text-[13.5px]"><span className="text-muted">Comí: </span>{p.ate_text}</div>}
                      {photo && (
                        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from Supabase Storage
                        <img src={photo} alt={`Foto de ${nameOf.get(p.author_id) ?? "un integrante"}`} loading="lazy"
                          className="mt-2 max-h-96 w-full rounded-[10px] border border-line object-cover" />
                      )}
                      <div className="mt-1.5 flex items-center gap-3">
                        {mine ? (
                          <form action={deletePost}>
                            <input type="hidden" name="post_id" value={p.id} />
                            <DeleteText message="¿Borrar esta publicación?" />
                          </form>
                        ) : <ReportButton postId={p.id} />}
                      </div>

                      <div className="mt-2 border-t border-line pt-2">
                        {commentRows.filter((c) => c.post_id === p.id).map((c) => (
                          <div key={c.id} className="flex gap-2 py-1 text-[13px]">
                            {c.is_bot ? <span className="mt-0.5 text-sage"><Bot size={16} /></span> : <Avatar name={nameOf.get(c.author_id ?? "") ?? "?"} size={22} />}
                            <div className="min-w-0 flex-1">
                              <b className="mr-1.5">{c.is_bot ? "Retroalimentación DO EAT" : nameOf.get(c.author_id ?? "") ?? "Integrante"}</b>
                              <span className="whitespace-pre-line">{c.body}</span>
                              <div className="text-[11px] text-muted">
                                {fechaCorta(c.created_at)} · {hora(c.created_at)}
                                {c.author_id === user.id && (
                                  <form action={deleteComment} className="ml-2 inline">
                                    <input type="hidden" name="comment_id" value={c.id} />
                                    <DeleteText message="¿Borrar este comentario?" />
                                  </form>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                        <CommentForm postId={p.id} />
                      </div>
                    </li>
                  );
                })}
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
          <LiveMembers groupId={selected.id} live={!isPreviewMode()} me={{ id: user.id, name: user.fullName }}
            members={memberIds.map((id: string) => ({ id, name: nameOf.get(id) ?? "Integrante" }))} />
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
