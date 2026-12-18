import Link from "next/link";
import { Sparkles } from "lucide-react";
import { clientDb } from "../_lib/server";
import { ChatForm } from "./chat-form";
import { Avatar, Badge, Card, cx, Empty, SectionTitle } from "@/components/ui";
import { aiConfigured } from "@/lib/ai/claude";
import { todayISO } from "@/lib/format";

export const metadata = { title: "Ask Rudy/Vero" };

type Persona = { id: string; slug: string; display_name: string };
type Msg = { id: string; role: "user" | "assistant"; content: string; rejected: boolean; created_at: string };

export default async function Ask({ searchParams }: PageProps<"/ask">) {
  const sp = await searchParams;
  const { db, user } = await clientDb();
  const today = todayISO();

  const [personas, profile, settings, usage, dayLog] = await Promise.all([
    db.from("persona_public").select("id, slug, display_name").order("slug", { ascending: false }),
    db.from("profiles").select("ai_daily_limit").eq("id", user.id).single(),
    db.from("app_settings").select("ai_daily_limit_default").single(),
    db.from("ai_usage_daily").select("count").eq("user_id", user.id).eq("usage_date", today).maybeSingle(),
    db.from("day_logs").select("day_type").eq("user_id", user.id).eq("date", today).maybeSingle(),
  ]);
  const err = [personas, settings].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const list = (personas.data ?? []) as Persona[];
  const selected = list.find((p) => p.slug === sp.p) ?? list[0];
  const limit = profile.data?.ai_daily_limit ?? settings.data?.ai_daily_limit_default ?? 0;
  const left = Math.max(0, limit - (usage.data?.count ?? 0));

  // The client's own conversation with this persona (RLS: own threads/messages only).
  let messages: Msg[] = [];
  if (selected) {
    const { data: thread } = await db.from("chat_threads").select("id").eq("user_id", user.id).eq("persona_id", selected.id).order("created_at").limit(1).maybeSingle();
    if (thread) {
      const { data } = await db.from("chat_messages").select("id, role, content, rejected, created_at").eq("thread_id", thread.id).order("created_at", { ascending: false }).limit(60);
      messages = ((data ?? []) as Msg[]).reverse();
    }
  }

  const ready = aiConfigured();
  const first = selected?.display_name.split(" ")[0] ?? "";

  return (
    <div className="space-y-3.5">
      <SectionTitle title="Ask Rudy/Vero" sub="Pregunta lo que quieras sobre tu día, tus comidas y el método."
        right={<Badge tone="muted">{left} de {limit} preguntas hoy</Badge>} />

      {list.length ? (
        <div className="grid grid-cols-2 gap-2.5">
          {list.map((p) => {
            const on = p.id === selected?.id;
            return (
              <Link key={p.id} href={`/ask?p=${p.slug}`} scroll={false}
                className={cx("flex items-center gap-2.5 rounded-[14px] border p-3", on ? "border-sage bg-panel2" : "border-line bg-panel hover:border-sage/50")}>
                <Avatar name={p.display_name} size={38} />
                <div>
                  <div className="text-[14px] font-extrabold">{p.display_name}</div>
                  <div className="text-xs text-muted">{on ? "Conversando" : "Cambiar"}</div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : <Card><Empty>Todavía no hay asistentes activos.</Empty></Card>}

      {selected && (
        <Card className="flex min-h-[50vh] flex-col">
          {messages.length ? (
            <div className="flex flex-1 flex-col gap-2.5">
              {messages.map((m) => (
                <div key={m.id} className={cx("max-w-[85%] whitespace-pre-wrap rounded-[14px] px-3 py-2 text-[13.5px] leading-relaxed",
                  m.role === "user" ? "self-end bg-panel2" : "self-start border border-line bg-bg")}>
                  {m.role === "assistant" && <div className="mb-0.5 text-[11.5px] font-extrabold text-sage">{first}</div>}
                  {m.role === "assistant" && m.rejected
                    ? <span className="text-muted">No pude darte una respuesta que cumpla con tu lista de alimentos. Intenta preguntarlo de otra forma.</span>
                    : m.content}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
              <Sparkles className="text-sage" />
              <div className="font-display text-lg font-extrabold">Pregúntale a {first}</div>
              <p className="max-w-sm text-[13px] text-muted">
                Las respuestas solo usan los alimentos de la lista oficial de tu día. Responde una inteligencia artificial entrenada con el estilo de {first}.
              </p>
            </div>
          )}
          <ChatForm key={selected.id} persona={selected.slug} defaultDay={(dayLog.data?.day_type as "A" | "B" | undefined) ?? null}
            disabled={!ready || left === 0}
            disabledText={!ready ? "El chat se activa cuando conectemos la inteligencia artificial." : "Ya usaste tus preguntas de hoy. Mañana se renuevan."} />
        </Card>
      )}
    </div>
  );
}
