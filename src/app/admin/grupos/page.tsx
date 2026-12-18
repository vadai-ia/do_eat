import Link from "next/link";
import { Plus } from "lucide-react";
import { adminDb } from "../_lib/server";
import { SectionTabs } from "../section-tabs";
import { createGroup } from "./actions";
import { GroupFields } from "./group-form";
import { Badge, Card, Empty, SectionTitle, TabLinks, Table } from "@/components/ui";
import { Submit } from "@/components/form-bits";
import { ModalActions, ModalButton } from "@/components/modal";
import { fechaCorta } from "@/lib/format";

export const metadata = { title: "Generaciones" };

export default async function GruposPage({ searchParams }: PageProps<"/admin/grupos">) {
  const { db } = await adminDb();
  const sp = await searchParams;
  const tab = sp.tab === "inactivos" ? "inactivos" : "activos";
  const [{ data: groups, error }, { data: settings }] = await Promise.all([
    db.from("groups").select("id, code, name, starts_on, modality, coach, capacity, min_to_confirm, enrollment_open, is_active, group_members(count)")
      .eq("is_active", tab === "activos").order("starts_on", { ascending: false, nullsFirst: false }),
    db.from("app_settings").select("group_min_default, group_max_default").single(),
  ]);
  if (error) throw new Error(error.message);
  const defaults = { min: settings?.group_min_default ?? 0, max: settings?.group_max_default ?? 0 };

  return (
    <div className="animate-in">
      <SectionTabs section="generaciones" value="grupos" />
      <SectionTitle
        title="Generaciones"
        sub="Cada generación (G-47, G-48…) tiene su muro, sus sesiones y sus integrantes."
        right={
          <ModalButton
            label="Nueva generación"
            icon={<Plus />}
            title="Nueva generación"
            wide
            defaultOpen={sp.nuevo === "1"}
            closeHref={tab === "inactivos" ? "/admin/grupos?tab=inactivos" : "/admin/grupos"}
          >
            <form action={createGroup} className="grid gap-3 sm:grid-cols-2">
              <GroupFields defaults={defaults} />
              <ModalActions>
                <Submit icon={<Plus />}>Crear generación</Submit>
              </ModalActions>
            </form>
          </ModalButton>
        }
      />

      <TabLinks value={tab} tabs={[
        { id: "activos", label: "Activos", href: "/admin/grupos" },
        { id: "inactivos", label: "Cerrados", href: "/admin/grupos?tab=inactivos" },
      ]} />

      <Card pad={false} className="mt-3">
        {(groups ?? []).length === 0 ? <Empty>No hay grupos aquí todavía.</Empty> : (
          <Table head={["Grupo", "Inicio", "Modalidad", "Personas", "Coach", "Inscripción"]}>
            {(groups ?? []).map((g) => {
              const n = (g.group_members as unknown as { count: number }[])[0]?.count ?? 0;
              const min = g.min_to_confirm ?? defaults.min;
              return (
                <tr key={g.id}>
                  <td><Link href={`/admin/grupos/${g.id}`} className="font-bold hover:text-sage-ink">{g.code ? `${g.code} · ` : ""}{g.name}</Link></td>
                  <td className="tnum">{fechaCorta(g.starts_on)}</td>
                  <td>{g.modality === "virtual" ? "Virtual" : "Presencial"}</td>
                  <td className="tnum">{n}{g.capacity ? ` / ${g.capacity}` : ""}</td>
                  <td>{g.coach ?? "—"}</td>
                  <td>{g.enrollment_open ? <Badge tone={n >= min ? "green" : "yellow"}>{n >= min ? "Abierta · confirmado" : `Abierta · faltan ${min - n}`}</Badge> : <Badge>Cerrada</Badge>}</td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}
