import Link from "next/link";
import { Search, UserPlus } from "lucide-react";
import { adminDb } from "../_lib/server";
import { SectionTabs } from "../section-tabs";
import { inviteClient } from "./actions";
import { Avatar, Badge, Card, Empty, Field, Input, SectionTitle, Select, TabLinks, Table, btnClass } from "@/components/ui";
import { Submit } from "@/components/form-bits";
import { ModalActions, ModalButton } from "@/components/modal";
import { fechaCorta } from "@/lib/format";

export const metadata = { title: "Clientes" };

export default async function ClientesPage({ searchParams }: PageProps<"/admin/clientes">) {
  const { db } = await adminDb();
  const sp = await searchParams;
  const tab = sp.tab === "inactivos" ? "inactivos" : sp.tab === "admins" ? "admins" : "activos";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  let query = db.from("profiles")
    .select("id, full_name, email, plan_type, current_status, start_date, review_date, is_active, role, group_members(groups(code, name))")
    .order("full_name");
  if (tab === "admins") query = query.eq("role", "admin");
  else query = query.eq("role", "user").eq("is_active", tab === "activos");
  if (q) query = query.or(`full_name.ilike.%${q.replace(/[%,()]/g, "")}%,email.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data: people, error } = await query;
  if (error) throw new Error(error.message);

  const href = (t: string) => `/admin/clientes?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="animate-in">
      <SectionTabs section="generaciones" value="clientes" />
      <SectionTitle
        title="Clientes"
        sub="Perfil, plan, InBody y acceso. Nunca se borran: se desactivan y sus datos se conservan."
        right={
          <ModalButton
            label="Invitar cliente"
            icon={<UserPlus />}
            title="Invitar cliente"
            description="Le llega un correo para crear su contraseña."
            defaultOpen={sp.nuevo === "1"}
            closeHref={href(tab)}
          >
            <form action={inviteClient} className="grid gap-3">
              <Field label="Nombre"><Input name="full_name" required autoFocus /></Field>
              <Field label="Correo"><Input name="email" type="email" required /></Field>
              <Field label="Plan">
                <Select name="plan_type" defaultValue="">
                  <option value="">Sin definir</option>
                  <option value="GROUP">Grupo</option>
                  <option value="INDIVIDUAL">Individual</option>
                </Select>
              </Field>
              <ModalActions>
                <Submit icon={<UserPlus />} pendingText="Enviando…">Enviar invitación</Submit>
              </ModalActions>
            </form>
          </ModalButton>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabLinks value={tab} tabs={[
          { id: "activos", label: "Activos", href: href("activos") },
          { id: "inactivos", label: "Inactivos", href: href("inactivos") },
          { id: "admins", label: "Admins", href: href("admins") },
        ]} />
        <form className="flex gap-2" action="/admin/clientes">
          <input type="hidden" name="tab" value={tab} />
          <div className="relative">
            <Search size={15} className="absolute left-2.5 top-2.5 text-muted" />
            <Input name="q" defaultValue={q} placeholder="Buscar por nombre o correo" className="w-64 pl-8" />
          </div>
          <button className={btnClass("soft")}>Buscar</button>
        </form>
      </div>

      <Card pad={false} className="mt-3">
        {(people ?? []).length === 0 ? <Empty>No hay resultados.</Empty> : (
          <Table head={["Nombre", "Plan", "Grupo", "Status actual", "Arranque", "Revisión"]}>
            {(people ?? []).map((p) => {
              const groups = (p.group_members as unknown as { groups: { code: string | null; name: string } | null }[])
                .map((m) => m.groups?.code ?? m.groups?.name).filter(Boolean);
              return (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/clientes/${p.id}`} className="flex items-center gap-2.5 hover:text-sage-ink">
                      <Avatar name={p.full_name || p.email || "?"} size={30} />
                      <span><b>{p.full_name || "Sin nombre"}</b><div className="text-xs text-muted">{p.email}</div></span>
                    </Link>
                  </td>
                  <td>{p.plan_type ? <Badge tone="sage">{p.plan_type === "GROUP" ? "Grupo" : "Individual"}</Badge> : "—"}</td>
                  <td>{groups.length ? groups.join(", ") : "—"}</td>
                  <td>{p.current_status ?? "—"}</td>
                  <td className="tnum">{fechaCorta(p.start_date)}</td>
                  <td className="tnum">{fechaCorta(p.review_date)}</td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}
