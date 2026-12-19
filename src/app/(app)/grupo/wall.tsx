"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Camera, Flag, Send, Trash2, X } from "lucide-react";
import { addComment, createPost, reportPost, type WallState } from "./actions";
import { Avatar, Badge, Btn, Card, CardTitle, cx, inputClass } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

export type WallFood = { id: string; day_type: "A" | "B"; section: string; name: string };

const SECTION: Record<string, string> = {
  proteina: "Proteína", desayuno: "Desayuno", comida: "Comida", cena: "Cena", colaciones: "Colaciones",
  verduras: "Verduras", frutas: "Frutas", do: "Extras permitidos",
};

/** Shrinks a phone photo to max 1600 px JPEG before upload (keeps the request small). */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // unsupported format (e.g. HEIC on some browsers): the server checks the type
  }
}

// Controlled fields: React resets uncontrolled inputs after a form action.
export function Composer({ groupId, foods }: { groupId: string; foods: WallFood[] }) {
  const [state, action, pending] = useActionState<WallState, FormData>(createPost, {});
  const [day, setDay] = useState<"A" | "B" | "">("");
  const [picked, setPicked] = useState<string[]>([]);
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Clear the form after a successful post (state adjusted during render, not in an effect).
  const [seenOk, setSeenOk] = useState(state.ok);
  if (state.ok !== seenOk) {
    setSeenOk(state.ok);
    setDay(""); setPicked([]); setBody(""); setPhoto(null); setPreview(null);
  }
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const list = foods.filter((f) => f.day_type === day);
  const sections = [...new Set(list.map((f) => f.section))];
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  async function onPhoto(f: File | undefined) {
    if (!f) return;
    const small = await shrink(f);
    setPhoto(small);
    setPreview(URL.createObjectURL(small));
  }

  function submit(fd: FormData) {
    fd.delete("photo");
    if (photo) fd.set("photo", photo);
    action(fd);
  }

  return (
    <Card>
      <CardTitle>Publicar en el muro</CardTitle>
      <form action={submit} className="space-y-3">
        <input type="hidden" name="group_id" value={groupId} />
        <input type="hidden" name="day" value={day} />
        {picked.filter((id) => list.some((f) => f.id === id)).map((id) => <input key={id} type="hidden" name="food" value={id} />)}

        <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={2}
          placeholder="¿Cómo te fue hoy? Comparte tu comida, una duda o un logro…" className={inputClass} />

        <div>
          <div className="mb-1.5 text-[13px] font-extrabold">¿Qué comiste? <span className="font-normal text-muted">(opcional)</span></div>
          <div className="flex flex-wrap gap-2">
            {(["A", "B"] as const).map((d) => (
              <button key={d} type="button" onClick={() => setDay(day === d ? "" : d)} aria-pressed={day === d}
                className={cx("rounded-full border px-3 py-1 text-[13px] font-bold", day === d ? (d === "A" ? "border-yellow bg-yellow/15" : "border-green bg-green/15") : "border-line text-muted")}>
                Día {d}
              </button>
            ))}
          </div>
          {day && (
            <div className="mt-2 space-y-2">
              {sections.map((s) => (
                <div key={s}>
                  <div className="mb-1 text-[11.5px] uppercase tracking-wide text-muted">{SECTION[s] ?? s}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.filter((f) => f.section === s).map((f) => (
                      <button key={f.id} type="button" onClick={() => toggle(f.id)} aria-pressed={picked.includes(f.id)}
                        className={cx("rounded-full border px-2.5 py-0.5 text-[12.5px]", picked.includes(f.id) ? "border-sage bg-panel2 text-ink" : "border-line text-muted")}>
                        {f.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {preview && (
          <div className="relative w-fit">
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
            <img src={preview} alt="Foto a publicar" className="max-h-48 rounded-[12px] border border-line" />
            <button type="button" onClick={() => { setPhoto(null); setPreview(null); }} aria-label="Quitar foto"
              className="absolute right-1.5 top-1.5 rounded-full bg-bg/85 p-1 text-ink"><X size={14} /></button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <input ref={fileRef} type="file" accept="image/*" className="hidden"
            onChange={(e) => { void onPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <Btn type="button" kind="ghost" small icon={Camera} onClick={() => fileRef.current?.click()}>{photo ? "Cambiar foto" : "Foto"}</Btn>
          <Btn type="submit" small icon={Send} disabled={pending}>{pending ? "Publicando…" : "Publicar"}</Btn>
          <span aria-live="polite" className={cx("text-[12.5px]", state.error ? "text-red" : "text-muted")}>
            {state.error ?? (state.ok ? "¡Publicado!" : "")}
          </span>
        </div>
      </form>
    </Card>
  );
}

export function CommentForm({ postId }: { postId: string }) {
  const [state, action, pending] = useActionState<WallState, FormData>(addComment, {});
  const [body, setBody] = useState("");
  const [seenOk, setSeenOk] = useState(state.ok);
  if (state.ok !== seenOk) { setSeenOk(state.ok); setBody(""); }
  return (
    <form action={action} className="mt-2">
      <input type="hidden" name="post_id" value={postId} />
      <div className="flex gap-2">
        <input name="body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="Escribe un comentario…"
          aria-label="Comentario" className={cx(inputClass, "py-1.5")} />
        <Btn type="submit" small kind="ghost" icon={Send} disabled={pending || !body.trim()} aria-label="Comentar" />
      </div>
      {state.error && <p className="mt-1 text-[12px] text-red">{state.error}</p>}
    </form>
  );
}

export function ReportButton({ postId }: { postId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<WallState, FormData>(reportPost, {});
  if (state.ok) return <span className="text-[11.5px] text-muted">Reportado. Gracias.</span>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-[11.5px] text-muted hover:text-red">
        <Flag size={12} /> Reportar
      </button>
    );
  }
  return (
    <form action={action} className="mt-2 flex w-full flex-wrap gap-2">
      <input type="hidden" name="post_id" value={postId} />
      <input name="reason" maxLength={300} placeholder="¿Por qué? (opcional)" aria-label="Motivo del reporte" className={cx(inputClass, "flex-1 py-1.5")} />
      <Btn type="submit" small kind="ghost" disabled={pending}>Enviar reporte</Btn>
      <Btn type="button" small kind="ghost" onClick={() => setOpen(false)}>Cancelar</Btn>
      {state.error && <p className="w-full text-[12px] text-red">{state.error}</p>}
    </form>
  );
}

/**
 * Realtime: reloads the wall when a post or comment changes (RLS decides what reaches this user) and
 * shows who is online with Presence. Renders the members card so the online dots live next to the names.
 */
export function LiveMembers({ groupId, me, members, live }: {
  groupId: string; me: { id: string; name: string }; members: { id: string; name: string }[]; live: boolean;
}) {
  const router = useRouter();
  const [online, setOnline] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!live) return;
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reload = () => { clearTimeout(timer); timer = setTimeout(() => router.refresh(), 400); };
    const channel = supabase.channel(`group:${groupId}`, { config: { presence: { key: me.id } } })
      .on("postgres_changes", { event: "*", schema: "public", table: "posts", filter: `group_id=eq.${groupId}` }, reload)
      .on("postgres_changes", { event: "*", schema: "public", table: "comments" }, reload)
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void channel.track({ name: me.name, at: new Date().toISOString() });
      });
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [groupId, me.id, me.name, live, router]);

  const sorted = [...members].sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)) || a.name.localeCompare(b.name, "es"));
  const count = members.filter((m) => online.has(m.id)).length;

  return (
    <Card>
      <CardTitle>Integrantes <Badge tone="muted">{members.length}</Badge>{live && count > 0 && <Badge tone="green">{count} en línea</Badge>}</CardTitle>
      <ul className="space-y-2">
        {sorted.map((m) => (
          <li key={m.id} className="flex items-center gap-2 text-[13.5px]">
            <span className="relative">
              <Avatar name={m.name} size={28} />
              {online.has(m.id) && <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-panel bg-green" aria-label="En línea" />}
            </span>
            <span>{m.name}</span>
            {m.id === me.id && <Badge tone="sage">Tú</Badge>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Small text "Borrar" button for a server-action form; asks first. */
export function DeleteText({ message }: { message: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}
      className="inline-flex items-center gap-1 text-[11.5px] text-muted hover:text-red disabled:opacity-50">
      <Trash2 size={12} /> {pending ? "Borrando…" : "Borrar"}
    </button>
  );
}

/** One option of an open poll; shows the pending state while the vote is saved. */
export function VoteButton({ label, chosen }: { label: string; chosen: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-pressed={chosen}
      className={cx("w-full rounded-[10px] border px-3 py-2 text-left text-[13.5px] font-semibold transition-colors disabled:opacity-60",
        chosen ? "border-sage bg-panel2 text-ink" : "border-line text-ink hover:border-sage/50")}>
      {pending ? "Votando…" : label}
    </button>
  );
}
