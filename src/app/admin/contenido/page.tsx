import Link from "next/link";
import type { ReactNode } from "react";
import { Check, Plus, Pencil, Save, X, FileText, Link2 } from "lucide-react";
import { adminDb } from "../_lib/server";
import { createRecipe, reviewCompletion, saveChallenge, saveMaterial, saveReward, setRecipeStatus } from "./actions";
import { Badge, Card, CardTitle, Checkbox, DayBadge, Empty, Field, Input, SectionTitle, Select, TabLinks, Table, Textarea } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/form-bits";
import { CardHeader, ModalActions, ModalButton } from "@/components/modal";
import { fechaCorta } from "@/lib/format";

export const metadata = { title: "Contenido" };

const STATUS: Record<string, { label: string; tone: "green" | "yellow" | "red" | "muted" }> = {
  published: { label: "Publicada", tone: "green" }, pending_review: { label: "Por revisar", tone: "yellow" },
  draft: { label: "Borrador", tone: "muted" }, rejected: { label: "Rechazada", tone: "red" },
};
const SOURCE: Record<string, string> = { admin: "Admin", ai: "IA", community: "Comunidad" };

export default async function ContenidoPage({ searchParams }: PageProps<"/admin/contenido">) {
  const { db } = await adminDb();
  const sp = await searchParams;
  const tab = ["revision", "retos", "recompensas", "materiales"].includes(String(sp.tab)) ? String(sp.tab) : "recetas";

  const [pendingRecipes, pendingCompletions] = await Promise.all([
    db.from("recipes").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
    db.from("challenge_completions").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  return (
    <div className="animate-in">
      <SectionTitle
        title="Contenido"
        sub="Recetas, retos, recompensas y materiales. Todo se administra aquí sin programar."
        right={tab === "recetas" && (
          <ModalButton
            label="Nueva receta"
            icon={<Plus />}
            title="Nueva receta"
            description="Los ingredientes solo se eligen de la lista oficial del día. Al publicar se valida contra la lista y sus reglas."
            defaultOpen={sp.nuevo === "1"}
            closeHref="/admin/contenido"
          >
            <form action={createRecipe} className="grid gap-3">
              <Field label="Título"><Input name="title" required autoFocus /></Field>
              <Field label="Día">
                <Select name="day_type" defaultValue="A"><option value="A">Día A · Carbs (fruta) + proteína</option><option value="B">Día B · Grasa + proteína</option></Select>
              </Field>
              <Field label="Tipo">
                <Select name="kind" defaultValue=""><option value="">—</option><option value="salado">Salado</option><option value="dulce">Dulce</option></Select>
              </Field>
              <div className="rounded-[10px] border border-dashed border-line p-2.5 text-[12px] text-muted">
                Receta del día y generación con IA: llegan en la fase de IA (pendiente OQ F1).
              </div>
              <ModalActions>
                <Submit icon={<Plus />}>Crear y agregar ingredientes</Submit>
              </ModalActions>
            </form>
          </ModalButton>
        )}
      />
      <TabLinks value={tab} tabs={[
        { id: "recetas", label: "Recetas", href: "/admin/contenido" },
        { id: "revision", label: "Por revisar", href: "/admin/contenido?tab=revision", count: (pendingRecipes.count ?? 0) + (pendingCompletions.count ?? 0) },
        { id: "retos", label: "Retos", href: "/admin/contenido?tab=retos" },
        { id: "recompensas", label: "Recompensas", href: "/admin/contenido?tab=recompensas" },
        { id: "materiales", label: "Materiales", href: "/admin/contenido?tab=materiales" },
      ]} />
      <div className="mt-3">
        {tab === "recetas" && <Recetas db={db} />}
        {tab === "revision" && <Revision db={db} />}
        {tab === "retos" && <Retos db={db} />}
        {tab === "recompensas" && <Recompensas db={db} />}
        {tab === "materiales" && <Materiales db={db} />}
      </div>
    </div>
  );
}

type Db = Awaited<ReturnType<typeof adminDb>>["db"];

async function Recetas({ db }: { db: Db }) {
  const { data: recipes, error } = await db.from("recipes")
    .select("id, title, day_type, kind, source, status, featured_on, prep_minutes, recipe_ingredients(count), recipe_favorites(count)")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (
      <Card pad={false}>
        {(recipes ?? []).length === 0 ? <Empty>Aún no hay recetas.</Empty> : (
          <Table head={["Receta", "Día", "Tipo", "Origen", "Ingredientes", "♥", "Estado"]} minWidth={720}>
            {(recipes ?? []).map((r) => (
              <tr key={r.id}>
                <td><Link href={`/admin/contenido/recetas/${r.id}`} className="font-bold hover:text-sage-ink">{r.title}</Link>
                  {r.featured_on && <div className="text-xs text-sage">Receta del día · {fechaCorta(r.featured_on)}</div>}</td>
                <td><DayBadge day={r.day_type} /></td>
                <td>{r.kind === "dulce" ? "Dulce" : r.kind === "salado" ? "Salado" : "—"}</td>
                <td className="text-muted">{SOURCE[r.source]}</td>
                <td className="tnum">{(r.recipe_ingredients as unknown as { count: number }[])[0]?.count ?? 0}</td>
                <td className="tnum">{(r.recipe_favorites as unknown as { count: number }[])[0]?.count ?? 0}</td>
                <td><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
  );
}

async function Revision({ db }: { db: Db }) {
  const [{ data: recipes }, { data: completions }] = await Promise.all([
    db.from("recipes").select("id, title, day_type, created_at, profiles!recipes_author_id_fkey(full_name)").eq("status", "pending_review").order("created_at"),
    db.from("challenge_completions").select("id, progress, evidence_text, created_at, challenges(title, points, goal), profiles!challenge_completions_user_id_fkey(full_name)").eq("status", "pending").order("created_at"),
  ]);
  return (
    <div className="grid gap-3.5 lg:grid-cols-2">
      <Card>
        <CardTitle>Recetas de la comunidad</CardTitle>
        {(recipes ?? []).length === 0 && <Empty>Nada por revisar 🙌</Empty>}
        {(recipes ?? []).map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-[13px]">
            <span><Link href={`/admin/contenido/recetas/${r.id}`} className="font-bold hover:text-sage-ink">{r.title}</Link>
              <div className="text-xs text-muted">{(r.profiles as unknown as { full_name: string } | null)?.full_name ?? "—"} · {fechaCorta(r.created_at)}</div></span>
            <span className="flex items-center gap-1.5">
              <DayBadge day={r.day_type} />
              <form action={setRecipeStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="published" />
                <Submit small kind="ok" icon={<Check />} pendingText="…">Aprobar</Submit></form>
              <form action={setRecipeStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="rejected" />
                <ConfirmSubmit small kind="ghost" icon={<X />} pendingText="…" message="¿Rechazar esta receta?">Rechazar</ConfirmSubmit></form>
            </span>
          </div>
        ))}
      </Card>
      <Card>
        <CardTitle>Retos completados</CardTitle>
        {(completions ?? []).length === 0 && <Empty>Nada por revisar 🙌</Empty>}
        {(completions ?? []).map((c) => {
          const ch = c.challenges as unknown as { title: string; points: number; goal: number };
          return (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-[13px]">
              <span><b>{(c.profiles as unknown as { full_name: string } | null)?.full_name ?? "—"}</b> · {ch.title}
                <div className="text-xs text-muted">{c.progress}/{ch.goal}{c.evidence_text ? ` · ${c.evidence_text}` : ""}</div></span>
              <span className="flex items-center gap-1.5">
                <Badge tone="yellow">+{ch.points}</Badge>
                <form action={reviewCompletion}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value="approved" />
                  <Submit small kind="ok" icon={<Check />} pendingText="…">Aprobar</Submit></form>
                <form action={reviewCompletion}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value="rejected" />
                  <ConfirmSubmit small kind="ghost" icon={<X />} pendingText="…" message="¿Rechazar?">Rechazar</ConfirmSubmit></form>
              </span>
            </div>
          );
        })}
      </Card>
    </div>
  );
}

async function Retos({ db }: { db: Db }) {
  const { data } = await db.from("challenges").select("*").order("is_active", { ascending: false }).order("created_at", { ascending: false });
  const rows = (data ?? []) as ChallengeRow[];
  return (
    <>
      <Toolbar>
        <ModalButton label="Nuevo reto" icon={<Plus />} kind="soft" title="Nuevo reto"><ChallengeForm /></ModalButton>
      </Toolbar>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.length === 0 && <Card><Empty>Aún no hay retos.</Empty></Card>}
        {rows.map((c) => (
          <Card key={c.id}>
            <CardHeader title={c.title}>
              <Badge tone="yellow">+{c.points ?? 0}</Badge>
              <ModalButton label="Editar" icon={<Pencil />} kind="ghost" small title={`Editar reto · ${c.title}`}><ChallengeForm c={c} /></ModalButton>
            </CardHeader>
            {c.description && <div className="mb-2 text-[13px] text-muted">{c.description}</div>}
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
              <Badge tone={c.is_active ? "green" : "muted"}>{c.is_active ? "Activo" : "Inactivo"}</Badge>
              <span>Meta: {c.goal ?? 1} {c.goal === 1 ? "vez" : "veces"}</span>
              {(c.week_start || c.week_end) && <span className="tnum">{fechaCorta(c.week_start)} – {fechaCorta(c.week_end)}</span>}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

type ChallengeRow = { id: string; title: string; description: string | null; points: number | null; goal: number | null; week_start: string | null; week_end: string | null; is_active: boolean };

function ChallengeForm({ c }: { c?: ChallengeRow }) {
  return (
    <form action={saveChallenge} className="grid grid-cols-2 gap-3">
      {c && <input type="hidden" name="id" value={c.id} />}
      <Field label="Título" className="col-span-2"><Input name="title" required defaultValue={c?.title ?? ""} /></Field>
      <Field label="Descripción" className="col-span-2"><Input name="description" defaultValue={c?.description ?? ""} /></Field>
      <Field label="Puntos"><Input name="points" type="number" defaultValue={c?.points ?? ""} /></Field>
      <Field label="Meta (veces)"><Input name="goal" type="number" min={1} defaultValue={c?.goal ?? 1} /></Field>
      <Field label="Desde"><Input name="week_start" type="date" defaultValue={c?.week_start ?? ""} /></Field>
      <Field label="Hasta"><Input name="week_end" type="date" defaultValue={c?.week_end ?? ""} /></Field>
      <Checkbox name="is_active" label="Activo" defaultChecked={c?.is_active ?? true} />
      <ModalActions><Submit icon={c ? <Save /> : <Plus />}>{c ? "Guardar" : "Crear reto"}</Submit></ModalActions>
    </form>
  );
}

function Toolbar({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="text-[12.5px] text-muted">{note}</div>
      {children}
    </div>
  );
}

async function Recompensas({ db }: { db: Db }) {
  const [{ data }, { data: levels }] = await Promise.all([
    db.from("rewards").select("*").order("sort_order"),
    db.from("levels").select("id, name, min_points").order("min_points"),
  ]);
  const rows = (data ?? []) as RewardRow[];
  const lv = (levels ?? []) as LevelOption[];
  return (
    <>
      <Toolbar note={<>Los niveles y los puntos por acción se editan en <Link href="/admin/ajustes" className="text-sage">Ajustes</Link>. Cómo se ganan y canjean está pendiente (OQ D1–D3).</>}>
        <ModalButton label="Nueva recompensa" icon={<Plus />} kind="soft" title="Nueva recompensa"><RewardForm levels={lv} /></ModalButton>
      </Toolbar>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.length === 0 && <Card><Empty>Aún no hay recompensas.</Empty></Card>}
        {rows.map((r) => {
          const level = lv.find((l) => l.id === r.unlock_level_id);
          return (
            <Card key={r.id}>
              <CardHeader title={`${r.emoji ?? ""} ${r.title}`}>
                <ModalButton label="Editar" icon={<Pencil />} kind="ghost" small title={`Editar recompensa · ${r.title}`}><RewardForm r={r} levels={lv} /></ModalButton>
              </CardHeader>
              {r.description && <div className="mb-2 text-[13px] text-muted">{r.description}</div>}
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                <Badge tone={r.is_active ? "green" : "muted"}>{r.is_active ? "Activa" : "Inactiva"}</Badge>
                {level && <span>Nivel {level.name}</span>}
                {r.points_cost != null && <Badge tone="yellow">{r.points_cost} pts</Badge>}
                {r.stock != null && <span>{r.stock} disponibles</span>}
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

type LevelOption = { id: string; name: string; min_points: number };
type RewardRow = { id: string; title: string; emoji: string | null; description: string | null; unlock_level_id: string | null; points_cost: number | null; stock: number | null; sort_order: number | null; is_active: boolean };

function RewardForm({ r, levels }: { r?: RewardRow; levels: LevelOption[] }) {
  return (
    <form action={saveReward} className="grid grid-cols-2 gap-3">
      {r && <input type="hidden" name="id" value={r.id} />}
      <Field label="Título"><Input name="title" required defaultValue={r?.title ?? ""} /></Field>
      <Field label="Emoji"><Input name="emoji" defaultValue={r?.emoji ?? ""} /></Field>
      <Field label="Descripción" className="col-span-2"><Input name="description" defaultValue={r?.description ?? ""} /></Field>
      <Field label="Se desbloquea en nivel">
        <Select name="unlock_level_id" defaultValue={r?.unlock_level_id ?? ""}>
          <option value="">—</option>
          {levels.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.min_points}</option>)}
        </Select>
      </Field>
      <Field label="o cuesta (puntos)"><Input name="points_cost" type="number" defaultValue={r?.points_cost ?? ""} /></Field>
      <Field label="Existencias"><Input name="stock" type="number" defaultValue={r?.stock ?? ""} /></Field>
      <Field label="Orden"><Input name="sort_order" type="number" defaultValue={r?.sort_order ?? 0} /></Field>
      <Checkbox name="is_active" label="Activa" defaultChecked={r?.is_active ?? true} />
      <ModalActions><Submit icon={r ? <Save /> : <Plus />}>{r ? "Guardar" : "Crear recompensa"}</Submit></ModalActions>
    </form>
  );
}

async function Materiales({ db }: { db: Db }) {
  const [{ data }, { data: groups }] = await Promise.all([
    db.from("materials").select("*").order("created_at", { ascending: false }),
    db.from("groups").select("id, code, name").eq("is_active", true).order("starts_on", { ascending: false }),
  ]);
  const rows = (data ?? []) as MaterialRow[];
  const gs = (groups ?? []) as GroupOption[];
  const AUDIENCE: Record<string, string> = { all: "Todos", plan: "Un plan", group: "Un grupo" };
  return (
    <>
      <Toolbar>
        <ModalButton label="Nuevo material" icon={<Plus />} kind="soft" title="Nuevo material"><MaterialForm groups={gs} /></ModalButton>
      </Toolbar>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.length === 0 && <Card><Empty>Aún no hay materiales.</Empty></Card>}
        {rows.map((m) => {
          const g = gs.find((x) => x.id === m.group_id);
          return (
            <Card key={m.id}>
              <CardHeader title={<span className="flex items-center gap-2">{m.url ? <Link2 size={16} className="text-sage" /> : <FileText size={16} className="text-sage" />}{m.title}</span>}>
                <ModalButton label="Editar" icon={<Pencil />} kind="ghost" small title={`Editar material · ${m.title}`}><MaterialForm m={m} groups={gs} /></ModalButton>
              </CardHeader>
              {m.description && <div className="mb-2 text-[13px] text-muted">{m.description}</div>}
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                <Badge tone={m.is_published ? "green" : "muted"}>{m.is_published ? "Publicado" : "Oculto"}</Badge>
                {m.kind && <span>{m.kind}</span>}
                <span>· Para: {AUDIENCE[m.audience] ?? m.audience}{m.audience === "plan" && m.plan_type ? ` (${m.plan_type === "GROUP" ? "Grupo" : "Individual"})` : ""}{m.audience === "group" && g ? ` (${g.code ?? g.name})` : ""}</span>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

type GroupOption = { id: string; code: string | null; name: string };
type MaterialRow = {
  id: string; title: string; description: string | null; kind: string | null; audience: string; plan_type: string | null;
  group_id: string | null; file_path: string | null; url: string | null; is_published: boolean;
};

function MaterialForm({ m, groups }: { m?: MaterialRow; groups: GroupOption[] }) {
  return (
    <form action={saveMaterial} className="grid grid-cols-2 gap-3">
      {m && <input type="hidden" name="id" value={m.id} />}
      {m?.file_path && <input type="hidden" name="file_path" value={m.file_path} />}
      <Field label="Título" className="col-span-2"><Input name="title" required defaultValue={m?.title ?? ""} /></Field>
      <Field label="Descripción" className="col-span-2"><Textarea name="description" defaultValue={m?.description ?? ""} className="min-h-14" /></Field>
      <Field label="Tipo"><Input name="kind" defaultValue={m?.kind ?? "PDF"} /></Field>
      <Field label="Para">
        <Select name="audience" defaultValue={m?.audience ?? "all"}>
          <option value="all">Todos</option><option value="plan">Un plan</option><option value="group">Un grupo</option>
        </Select>
      </Field>
      <Field label="Plan (si aplica)">
        <Select name="plan_type" defaultValue={m?.plan_type ?? ""}><option value="">—</option><option value="GROUP">Grupo</option><option value="INDIVIDUAL">Individual</option></Select>
      </Field>
      <Field label="Grupo (si aplica)">
        <Select name="group_id" defaultValue={m?.group_id ?? ""}>
          <option value="">—</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.code ?? g.name}</option>)}
        </Select>
      </Field>
      <Field label={m?.file_path ? "Reemplazar archivo" : "Archivo"} className="col-span-2"
        hint={m?.file_path ? `Actual: ${m.file_path.split("/").pop()}` : "PDF, imagen o video"}>
        <Input name="file" type="file" className="py-1.5" />
      </Field>
      <Field label="o URL (video, Drive…)" className="col-span-2"><Input name="url" defaultValue={m?.url ?? ""} /></Field>
      <Checkbox name="is_published" label="Publicado" defaultChecked={m?.is_published ?? false} />
      <ModalActions><Submit icon={m ? <Save /> : <Plus />}>{m ? "Guardar" : "Crear material"}</Submit></ModalActions>
    </form>
  );
}
