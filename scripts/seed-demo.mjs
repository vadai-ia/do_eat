// DEV ONLY: loads the placeholder people/groups/payments from the admin mock-up so the panel has data to show.
// Everything created here is fake and editable/deactivatable from the admin panel. Never run against production.
//
//   node --env-file=.env.local scripts/seed-demo.mjs admin@tu-correo.com "ContraseñaSegura123"
//
// Requires: migration + supabase/seed/*.sql already applied; SUPABASE_SECRET_KEY in .env.local.
import { createClient } from "@supabase/supabase-js";

const [adminEmail, adminPassword] = process.argv.slice(2);
if (!adminEmail || !adminPassword) {
  console.error('Uso: node --env-file=.env.local scripts/seed-demo.mjs <correo-admin> "<contraseña>"');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY");
const db = createClient(url, key, { auth: { persistSession: false } });

const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const at = (offset, hhmm) => new Date(`${day(offset)}T${hhmm}:00-06:00`).toISOString();

async function ensureUser(email, fullName, password) {
  const list = must(await db.auth.admin.listUsers({ perPage: 1000 }));
  const found = list.users.find((u) => u.email === email);
  if (found) return found.id;
  const created = must(await db.auth.admin.createUser({
    email, password: password ?? crypto.randomUUID(), email_confirm: true, user_metadata: { full_name: fullName },
  }));
  return created.user.id;
}

// 1) admin
const adminId = await ensureUser(adminEmail, "Rudy Oviedo (admin)", adminPassword);
must(await db.from("profiles").update({ role: "admin", full_name: "Rudy Oviedo" }).eq("id", adminId));

// 2) placeholder clients (names from the mock-up)
const people = [
  ["Ana Lucía Ferrer", 74.2, 71.8, 34.1, 31.9, 420],
  ["Carlos Ibarra", 96.5, 92.1, 29.4, 26.8, 515],
  ["Paola Treviño", 68.0, 66.3, 31.0, 29.7, 360],
  ["Luis Montaño", 88.3, 85.0, 27.2, 25.1, 390],
  ["Regina Salas", 63.4, 61.9, 30.2, 28.9, 455],
  ["Sofía Aguirre", 71.5, 69.2, 32.6, 30.8, 470],
];
const ids = [];
for (const [name, w0, w1, f0, f1, pts] of people) {
  const email = `demo.${name.split(" ")[0].normalize("NFD").replace(/[^\w]/g, "").toLowerCase()}@doeat.test`;
  const id = await ensureUser(email, name);
  ids.push(id);
  must(await db.from("profiles").update({
    full_name: name, plan_type: "GROUP", current_status: "Activo", start_date: day(-14), review_date: day(7), height_cm: 165,
  }).eq("id", id));
  must(await db.from("inbody_entries").delete().eq("user_id", id));
  must(await db.from("inbody_entries").insert([
    { user_id: id, measured_at: day(-14), weight_kg: w0, body_fat_pct: f0, created_by: adminId, interpretation: "Medición inicial (demo)." },
    { user_id: id, measured_at: day(-1), weight_kg: w1, body_fat_pct: f1, created_by: adminId, interpretation: "Vas muy bien (demo)." },
  ]));
  must(await db.from("points_ledger").delete().eq("user_id", id).eq("reason", "Demo"));
  must(await db.from("points_ledger").insert({ user_id: id, delta: pts, reason: "Demo", created_by: adminId }));
}

// 3) groups + members + sessions
const { data: settings } = await db.from("app_settings").select("group_min_default, group_max_default").single();
const groups = [
  { code: "G-47", name: "Generación 47 (demo)", modality: "virtual", coach: "Rudy", starts_on: day(-14), enrollment_open: false },
  { code: "G-48", name: "Generación 48 (demo)", modality: "virtual", coach: "Rudy", starts_on: day(5), enrollment_open: true },
  { code: "G-49", name: "Generación 49 (demo)", modality: "presencial", coach: "Vero", starts_on: day(12), enrollment_open: true },
];
const groupIds = {};
for (const g of groups) {
  const row = { ...g, capacity: settings?.group_max_default ?? null, min_to_confirm: settings?.group_min_default ?? null, created_by: adminId };
  const existing = must(await db.from("groups").select("id").eq("code", g.code).maybeSingle());
  groupIds[g.code] = existing ? existing.id : must(await db.from("groups").insert(row).select("id").single()).id;
}
for (const uid of ids) must(await db.from("group_members").upsert({ group_id: groupIds["G-47"], user_id: uid }));
must(await db.from("group_members").upsert({ group_id: groupIds["G-48"], user_id: ids[0] }));
must(await db.from("sessions").delete().in("group_id", Object.values(groupIds)));
must(await db.from("sessions").insert([
  { group_id: groupIds["G-47"], title: "Sesión 1 · Inicio", starts_at: at(-14, "19:00"), modality: "virtual", coach: "Rudy" },
  { group_id: groupIds["G-47"], title: "Sesión 2 · Ajustes (sem 3)", starts_at: at(7, "19:00"), modality: "virtual", coach: "Rudy" },
  { group_id: groupIds["G-48"], title: "Sesión 1 · Inicio", starts_at: at(5, "19:00"), modality: "virtual", coach: "Rudy" },
  { group_id: groupIds["G-49"], title: "Sesión 1 · Inicio", starts_at: at(12, "10:00"), modality: "presencial", coach: "Vero" },
]));

// 4) payments (amount taken from the editable plan, never hardcoded)
const plan = must(await db.from("plans").select("id, amount_mxn").eq("plan_type", "GROUP").order("sort_order").limit(1).single());
must(await db.from("payments").delete().in("user_id", ids));
must(await db.from("payments").insert(ids.map((uid, i) => ({
  user_id: uid, plan_id: plan.id, group_id: groupIds["G-47"], amount_mxn: plan.amount_mxn ?? 0,
  method: i % 3 === 0 ? "transfer" : "cash", status: i < 4 ? "paid" : "pending", access_until: day(30),
  reference: `DEMO-${i + 1}`, confirmed_by: i < 4 ? adminId : null, confirmed_at: i < 4 ? new Date().toISOString() : null,
}))));

console.log(`Listo. Admin: ${adminEmail} · ${ids.length} clientes demo (@doeat.test) · ${groups.length} grupos.`);
