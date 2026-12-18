import Link from "next/link";
import { Bot, Check, ImageIcon, Plus, Save, Trash2, X } from "lucide-react";
import { adminDb } from "../_lib/server";
import { SectionTabs } from "../section-tabs";
import { deleteExample, saveExample, savePersona, saveRecipePrompt, setExampleStatus } from "./actions";
import { Avatar, Badge, Card, Checkbox, cx, Empty, Field, Input, KPI, SectionTitle, TabLinks, Textarea } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/form-bits";
import { AI_MODEL, aiConfigured } from "@/lib/ai/claude";
import { loadFoodData, personaSystemPrompt, recipeSystemPrompt, type FoodData } from "@/lib/ai/prompts";
import { fechaCorta, hora, todayISO } from "@/lib/format";

export const metadata = { title: "Ask Rudy · Ask Vero" };

const STATUS = { approved: { label: "Aprobado", tone: "green" }, pending: { label: "Por aprobar", tone: "yellow" }, rejected: { label: "Rechazado", tone: "red" } } as const;

type Db = Awaited<ReturnType<typeof adminDb>>["db"];
type Persona = { id: string; slug: string; display_name: string; base_prompt: string; is_active: boolean };

export default async function AgentesPage({ searchParams }: PageProps<"/admin/agentes">) {
  const { db } = await adminDb();
  const sp = await searchParams;
  const { data: personaRows } = await db.from("personas").select("*").order("slug");
  const personas = (personaRows ?? []) as Persona[];
  const tab = sp.p === "recetas" || sp.p === "conversaciones" ? sp.p : (personas.find((p) => p.slug === sp.p) ?? personas[0])?.slug ?? "recetas";
  const current = personas.find((p) => p.slug === tab);

  const [usage, settings, pending, recipePrompt] = await Promise.all([
    db.from("ai_usage_daily").select("count").eq("usage_date", todayISO()),
    db.from("app_settings").select("ai_daily_limit_default, bot_enabled").single(),
    db.from("persona_examples").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("ai_prompts").select("prompt").eq("key", "recipe").maybeSingle(),
  ]);
  const usedToday = (usage.data ?? []).reduce((a: number, r: { count: number }) => a + r.count, 0);
  const ready = aiConfigured();

  return (
    <div className="animate-in">
      <SectionTabs section="agente" value="agentes" />
      <SectionTitle
        title="Ask Rudy · Ask Vero"
        sub="Cada persona responde con su voz a partir de sus instrucciones y de los ejemplos que apruebes aquí. Solo los ejemplos aprobados llegan a la IA."
        right={<Badge tone={ready ? "green" : "yellow"}>{ready ? `Claude conectado · ${AI_MODEL}` : "IA sin conectar (falta ANTHROPIC_API_KEY)"}</Badge>}
      />
      <div className="mb-3.5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KPI label="Preguntas hoy" value={usedToday} tone="purple" icon={Bot} sub="chat + recetas, todos los clientes" />
        <KPI label="Límite diario por cliente" value={settings.data?.ai_daily_limit_default ?? "—"} tone="sage" href="/admin/ajustes" sub="se cambia en Ajustes o por cliente" />
        <KPI label="Ejemplos por aprobar" value={pending.count ?? 0} tone="yellow" />
        <KPI label="Bot del muro" value={settings.data?.bot_enabled ? "Activo" : "Apagado"} tone={settings.data?.bot_enabled ? "green" : "muted"} href="/admin/ajustes" />
      </div>

      <TabLinks value={tab} tabs={[
        ...personas.map((p) => ({ id: p.slug, label: `Ask ${p.display_name.split(" ")[0]}`, href: `/admin/agentes?p=${p.slug}` })),
        { id: "recetas", label: "Recetas IA", href: "/admin/agentes?p=recetas" },
        { id: "conversaciones", label: "Conversaciones", href: "/admin/agentes?p=conversaciones" },
      ]} />

      <div className="mt-3">
        {current ? <PersonaTab db={db} persona={current} />
          : tab === "recetas" ? <RecipeTab db={db} prompt={recipePrompt.data?.prompt ?? ""} />
          : tab === "conversaciones" ? <ChatsTab db={db} personas={personas} threadId={typeof sp.t === "string" ? sp.t : undefined} />
          : <Card><Empty>No hay personas configuradas (corre el seed).</Empty></Card>}
      </div>
    </div>
  );
}

/* ───────────── Persona ───────────── */

async function PersonaTab({ db, persona }: { db: Db; persona: Persona }) {
  const [{ data: examples }, food] = await Promise.all([
    db.from("persona_examples").select("*").eq("persona_id", persona.id).order("sort_order").order("created_at"),
    loadFoodData(db),
  ]);
  // Signed URLs for screenshots (private bucket).
  const withImages = await Promise.all((examples ?? []).map(async (e) => {
    if (!e.image_path) return { ...e, imageUrl: null as string | null };
    const { data } = await db.storage.from("personas").createSignedUrl(e.image_path, 3600);
    return { ...e, imageUrl: data?.signedUrl ?? null };
  }));
  const approved = withImages.filter((e) => e.status === "approved");
  const first = persona.display_name.split(" ")[0];

  return (
    // key: the forms are uncontrolled (defaultValue); a new key per persona remounts them so switching
    // from Rudy to Vero shows Vero's values instead of keeping Rudy's.
    <div key={persona.id} className="grid gap-3.5 xl:grid-cols-[420px_minmax(0,1fr)]">
      <div className="space-y-3.5 self-start">
        <Card>
          <div className="mb-2 font-extrabold">Persona</div>
          <form action={savePersona} className="grid gap-2.5">
            <input type="hidden" name="id" value={persona.id} />
            <Field label="Nombre visible" hint="Así aparece en el chat del cliente.">
              <Input name="display_name" defaultValue={persona.display_name} required />
            </Field>
            <Field label="Instrucciones (prompt)" hint={`Cómo habla ${first}, qué responde y qué no. Las reglas del método y la lista de alimentos del día se agregan solas.`}>
              <Textarea name="base_prompt" defaultValue={persona.base_prompt} className="min-h-56" placeholder={`Ej.: Eres ${first}. Hablas directo y motivador, con frases cortas…`} />
            </Field>
            <Checkbox name="is_active" label="Disponible para los clientes" defaultChecked={persona.is_active} />
            <div><Submit icon={<Save />}>Guardar persona</Submit></div>
          </form>
        </Card>
        <PromptPreview title={`Prompt completo que recibe ${first}`} note={`Instrucciones + ${approved.length} ejemplo(s) aprobado(s) + reglas + lista del día. Se arma solo cada vez que un cliente pregunta.`}
          build={(day) => personaSystemPrompt(persona, approved, food, day)} />
      </div>

      <div className="space-y-3">
        <Card className="border-dashed">
          <div className="mb-1 font-extrabold">Nuevo ejemplo de conversación</div>
          <p className="mb-2 text-[12.5px] text-muted">
            Pega una conversación real de {first} con un cliente. La IA la usa para imitar su forma de responder. Solo entra cuando la apruebas.
          </p>
          <ExampleForm personaId={persona.id} first={first} />
        </Card>
        {withImages.length === 0 && <Card><Empty>Aún no hay ejemplos para {persona.display_name}.</Empty></Card>}
        {withImages.map((e) => (
          <Card key={e.id}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold">{e.title}</span>
              <span className="flex items-center gap-1.5">
                <Badge tone={STATUS[e.status as keyof typeof STATUS].tone}>{STATUS[e.status as keyof typeof STATUS].label}</Badge>
                {e.status !== "approved" && (
                  <form action={setExampleStatus}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="approved" />
                    <Submit small kind="ok" icon={<Check />} pendingText="…">Aprobar</Submit></form>
                )}
                {e.status !== "rejected" && (
                  <form action={setExampleStatus}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="rejected" />
                    <Submit small kind="ghost" icon={<X />} pendingText="…">Rechazar</Submit></form>
                )}
                <form action={deleteExample}><input type="hidden" name="id" value={e.id} />
                  <ConfirmSubmit small kind="danger" icon={<Trash2 />} pendingText="…" message="¿Eliminar este ejemplo?" aria-label="Eliminar" /></form>
              </span>
            </div>
            {e.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
              <a href={e.imageUrl} target="_blank" rel="noreferrer"><img src={e.imageUrl} alt={`Captura: ${e.title}`} className="mb-2 max-h-64 rounded-[10px] border border-line" /></a>
            )}
            {e.image_path && !e.content.trim() && (
              <p className="mb-2 text-[12.5px] text-yellow">Este ejemplo solo tiene captura: la IA no lee imágenes. Escribe la conversación en el texto para que cuente.</p>
            )}
            <ExampleForm key={`${e.id}-${e.updated_at}`} personaId={persona.id} first={first} example={e} />
          </Card>
        ))}
      </div>
    </div>
  );
}

function ExampleForm({ personaId, first, example }: { personaId: string; first: string; example?: { id: string; title: string; content: string; image_path: string | null; sort_order: number } }) {
  return (
    <form action={saveExample} className="grid gap-2.5 sm:grid-cols-[1fr_100px]">
      <input type="hidden" name="persona_id" value={personaId} />
      {example && <input type="hidden" name="id" value={example.id} />}
      {example?.image_path && <input type="hidden" name="image_path" value={example.image_path} />}
      <Field label="Título"><Input name="title" required defaultValue={example?.title ?? ""} placeholder="¿Puedo comer X hoy?" /></Field>
      <Field label="Orden"><Input name="sort_order" type="number" defaultValue={example?.sort_order ?? 0} /></Field>
      <Field label="Conversación" className="sm:col-span-2" hint={`Pega el diálogo tal cual (Cliente: … / ${first}: …).`}>
        <Textarea name="content" defaultValue={example?.content ?? ""} className="min-h-28" />
      </Field>
      <Field label={example?.image_path ? "Reemplazar captura" : "Captura de pantalla (opcional, solo referencia)"} className="sm:col-span-2">
        <span className="flex items-center gap-2"><ImageIcon size={16} className="text-muted" /><Input name="image" type="file" accept="image/*" className="py-1.5" /></span>
      </Field>
      <div className="sm:col-span-2"><Submit small kind={example ? "soft" : "primary"} icon={example ? <Save /> : <Plus />}>{example ? "Guardar (vuelve a revisión)" : "Agregar ejemplo"}</Submit></div>
    </form>
  );
}

/** Read-only view of the exact system prompt, per day. */
function PromptPreview({ title, note, build }: { title: string; note: string; build: (day: "A" | "B") => string }) {
  return (
    <Card>
      <div className="mb-1 font-extrabold">{title}</div>
      <p className="mb-2 text-[12.5px] text-muted">{note}</p>
      {(["A", "B"] as const).map((d) => (
        <details key={d} className="mb-1.5 rounded-[10px] border border-line">
          <summary className="cursor-pointer px-3 py-2 text-[13px] font-bold">Ver cuando el cliente está en Día {d}</summary>
          <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap border-t border-line px-3 py-2 text-[12px] leading-relaxed text-muted">{build(d)}</pre>
        </details>
      ))}
    </Card>
  );
}

/* ───────────── Recipe generator ───────────── */

async function RecipeTab({ db, prompt }: { db: Db; prompt: string }) {
  const food: FoodData = await loadFoodData(db);
  return (
    <div className="grid gap-3.5 xl:grid-cols-[420px_minmax(0,1fr)]">
      <Card className="self-start">
        <div className="mb-1 font-extrabold">Generador de recetas</div>
        <p className="mb-2 text-[12.5px] text-muted">
          Lo usan los clientes en Recetas → Crear con IA. Solo puede usar alimentos de la lista del día; los DON&apos;TS están prohibidos y cada receta se revisa automáticamente antes de mostrarse.
        </p>
        <form key={prompt} action={saveRecipePrompt} className="grid gap-2.5">
          <Field label="Instrucciones (prompt)" hint="Estilo de las recetas, porciones, nivel de dificultad… Las reglas del método y la lista se agregan solas.">
            <Textarea name="recipe_prompt" defaultValue={prompt} className="min-h-56" placeholder="Ej.: Recetas de máximo 20 minutos, porciones para una persona, con ingredientes fáciles de conseguir en México." />
          </Field>
          <div><Submit icon={<Save />}>Guardar instrucciones</Submit></div>
        </form>
      </Card>
      <PromptPreview title="Prompt completo del generador" note="Instrucciones + reglas + lista oficial del día con sus DON'TS." build={(day) => recipeSystemPrompt(prompt, food, day)} />
    </div>
  );
}

/* ───────────── Conversations (admin reads all, OPEN_QUESTIONS F5) ───────────── */

type Thread = { id: string; user_id: string; persona_id: string; created_at: string };
type Msg = { id: string; thread_id: string; role: "user" | "assistant"; content: string; rejected: boolean; validation: { day?: string; violations?: { message: string }[] } | null; created_at: string };

async function ChatsTab({ db, personas, threadId }: { db: Db; personas: Persona[]; threadId?: string }) {
  const { data: threadRows } = await db.from("chat_threads").select("id, user_id, persona_id, created_at").order("created_at", { ascending: false }).limit(100);
  const threads = (threadRows ?? []) as Thread[];
  if (!threads.length) return <Card><Empty>Todavía no hay conversaciones.</Empty></Card>;

  const ids = threads.map((t) => t.id);
  const [{ data: people }, { data: msgRows }] = await Promise.all([
    db.from("profiles").select("id, full_name").in("id", [...new Set(threads.map((t) => t.user_id))]),
    db.from("chat_messages").select("id, thread_id, role, content, rejected, validation, created_at").in("thread_id", ids).order("created_at", { ascending: false }).limit(2000),
  ]);
  const name = new Map(((people ?? []) as { id: string; full_name: string }[]).map((p) => [p.id, p.full_name]));
  const persona = new Map(personas.map((p) => [p.id, p.display_name.split(" ")[0]]));
  const msgs = (msgRows ?? []) as Msg[];
  const last = new Map<string, Msg>();
  for (const m of msgs) if (!last.has(m.thread_id)) last.set(m.thread_id, m);
  const sorted = [...threads].sort((a, b) => (last.get(b.id)?.created_at ?? b.created_at).localeCompare(last.get(a.id)?.created_at ?? a.created_at));
  const open = sorted.find((t) => t.id === threadId) ?? sorted[0];
  const conversation = msgs.filter((m) => m.thread_id === open.id).reverse();

  return (
    <div className="grid gap-3.5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Card pad={false} className="self-start overflow-hidden">
        {sorted.map((t) => (
          <Link key={t.id} href={`/admin/agentes?p=conversaciones&t=${t.id}`} scroll={false}
            className={cx("flex items-center gap-2.5 border-b border-line px-3 py-2.5 last:border-0", t.id === open.id ? "bg-panel2" : "hover:bg-panel2/60")}>
            <Avatar name={name.get(t.user_id) ?? "?"} size={30} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-extrabold">{name.get(t.user_id) ?? "Cliente"} <span className="font-normal text-muted">· con {persona.get(t.persona_id)}</span></div>
              <div className="truncate text-xs text-muted">{last.get(t.id)?.content ?? "Sin mensajes"}</div>
            </div>
          </Link>
        ))}
      </Card>
      <Card>
        <div className="mb-3 font-extrabold">{name.get(open.user_id) ?? "Cliente"} con {persona.get(open.persona_id)}</div>
        <div className="flex flex-col gap-2.5">
          {conversation.map((m) => (
            <div key={m.id} className={cx("max-w-[85%] whitespace-pre-wrap rounded-[14px] px-3 py-2 text-[13.5px] leading-relaxed",
              m.role === "user" ? "self-end bg-panel2" : "self-start border border-line bg-bg", m.rejected && "border-red/60")}>
              <div className="mb-0.5 flex items-center gap-1.5 text-[11.5px] text-muted">
                {fechaCorta(m.created_at)} · {hora(m.created_at)}
                {m.validation?.day && <Badge tone={m.validation.day === "A" ? "yellow" : "green"}>Día {m.validation.day}</Badge>}
                {m.rejected && <Badge tone="red">Bloqueada</Badge>}
              </div>
              {m.content}
              {m.rejected && m.validation?.violations?.length ? (
                <div className="mt-1.5 text-[12px] text-red">No se mostró al cliente: {m.validation.violations.map((v) => v.message).join(" ")}</div>
              ) : null}
            </div>
          ))}
          {!conversation.length && <Empty>Sin mensajes.</Empty>}
        </div>
      </Card>
    </div>
  );
}
