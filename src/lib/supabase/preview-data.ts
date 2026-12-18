import "server-only";
import { parseFoodList } from "../../../scripts/food-list.mjs";

// DEV-ONLY sample data for preview mode. Names and amounts are the mock-up placeholders.
// Foods are the real FOOD_LIST.md; sample recipes use only allowed foods of their day.

export type Row = Record<string, unknown>;

const DAY = 86400000;
// The clock is read inside previewTables(): a module-level Date.now() runs during prerender and Next 16 rejects it.
let now = 0;
const d = (offset: number) => new Date(now + offset * DAY).toISOString().slice(0, 10);
const ts = (offset: number, hhmm = "10:00") => new Date(`${d(offset)}T${hhmm}:00-06:00`).toISOString();

let cache: Record<string, Row[]> | null = null;

export function previewTables(): Record<string, Row[]> {
  if (cache) return cache;
  now = Date.now();

  /* ── settings / config ── */
  const app_settings: Row[] = [{ id: true, ai_daily_limit_default: 20, individual_menu_interval_days: 14, bot_enabled: true, group_min_default: 4, group_max_default: 8, updated_at: ts(-3) }];
  const plans: Row[] = [
    { id: "plan-grupo", name: "Programa 6 semanas · grupo", description: "Placeholder: 3 sesiones, InBody, plataforma y comunidad", plan_type: "GROUP", amount_mxn: 3900, interval: "one_time", stripe_price_id: null, is_active: true, sort_order: 1 },
    { id: "plan-ind", name: "Plan individual", description: "Placeholder: menú personalizado cada 2 semanas", plan_type: "INDIVIDUAL", amount_mxn: null, interval: "one_time", stripe_price_id: null, is_active: true, sort_order: 2 },
    { id: "plan-mant", name: "Mantenimiento", description: "Placeholder: acceso a la plataforma", plan_type: null, amount_mxn: 690, interval: "month", stripe_price_id: null, is_active: true, sort_order: 3 },
  ];
  const levels: Row[] = [["Inicio", 0], ["Constante", 300], ["Disciplinado", 600], ["Embajador DO EAT", 1000]]
    .map(([name, min], i) => ({ id: `lvl-${i}`, name, min_points: min, sort_order: i + 1 }));
  const point_rules: Row[] = [["meal_photo", "Subir comida con foto", 10], ["full_day", "Día completo en plan", 15], ["exercise", "Ejercicio 30 min", 20], ["ask_ai", "Pregunta a Ask Rudy / Ask Vero", 2], ["recipe_approved", "Receta aprobada", 50], ["referral_paid", "Referido que paga", 100]]
    .map(([code, label, points], i) => ({ id: `pr-${i}`, code, label, points, is_active: true, sort_order: i + 1 }));

  /* ── people ── */
  type P = [id: string, name: string, w0: number, w1: number, f0: number, f1: number, pts: number, plan: string, active: boolean];
  const people: P[] = [
    ["u-ana", "Ana Lucía Ferrer", 74.2, 71.8, 34.1, 31.9, 420, "GROUP", true],
    ["u-carlos", "Carlos Ibarra", 96.5, 92.1, 29.4, 26.8, 515, "GROUP", true],
    ["u-paola", "Paola Treviño", 68.0, 66.3, 31.0, 29.7, 360, "GROUP", true],
    ["u-luis", "Luis Montaño", 88.3, 85.0, 27.2, 25.1, 390, "GROUP", true],
    ["u-regina", "Regina Salas", 63.4, 61.9, 30.2, 28.9, 455, "GROUP", true],
    ["u-sofia", "Sofía Aguirre", 71.5, 69.2, 32.6, 30.8, 470, "GROUP", true],
    ["u-monica", "Mónica Vidal", 70.1, 64.8, 33.0, 28.2, 498, "INDIVIDUAL", true],
    ["u-fernanda", "Fernanda Ruiz", 77.0, 77.0, 35.2, 35.2, 0, "GROUP", true],
    ["u-mariana", "Mariana Cortés", 69.4, 69.4, 32.1, 32.1, 0, "GROUP", true],
    ["u-diego", "Diego Lara", 90.2, 84.6, 28.8, 24.9, 441, "GROUP", false],
  ];
  const email = (n: string) => `${n.split(" ")[0].normalize("NFD").replace(/[^\w]/g, "").toLowerCase()}@ejemplo.mx`;
  const profiles: Row[] = [
    { id: "u-admin", full_name: "Rudy Oviedo", email: "rudy@ejemplo.mx", role: "admin", is_active: true, plan_type: null, timezone: "America/Mexico_City" },
    ...people.map(([id, name, , , , , , plan, active], i) => ({
      id, full_name: name, email: email(name), phone: `55 0000 00${10 + i}`, role: "user", is_active: active,
      deactivated_at: active ? null : ts(-20), plan_type: plan, current_status: active ? (i < 6 ? "Semana 2" : "Activo") : "Pausa",
      height_cm: 158 + i * 2, birth_date: `${1980 + i}-0${(i % 9) + 1}-15`, start_date: d(-14), review_date: d(7),
      ai_daily_limit: id === "u-monica" ? 40 : null, manual_access_until: null, avatar_path: null, timezone: "America/Mexico_City",
    })),
  ];
  const prof = (id: string) => profiles.find((p) => p.id === id) as Row;

  /* ── groups ── */
  const groupDefs: [string, string, string, string, number, number, number, boolean, boolean][] = [
    ["g-47", "G-47", "Generación 47 · Octubre", "Rudy", -14, 6, 4, false, true],
    ["g-48", "G-48", "Generación 48 · Noviembre", "Rudy", 5, 4, 4, true, true],
    ["g-49", "G-49", "Generación 49 · Noviembre", "Vero", 12, 6, 4, true, true],
    ["g-46", "G-46", "Generación 46 · Septiembre", "Vero", -28, 5, 4, false, true],
    ["g-44", "G-44", "Generación 44 · Septiembre", "Rudy", -45, 4, 4, false, false],
  ];
  const memberMap: Record<string, string[]> = {
    "g-47": ["u-ana", "u-carlos", "u-paola", "u-luis", "u-regina", "u-sofia"],
    "g-48": ["u-fernanda", "u-mariana", "u-ana"],
    "g-49": ["u-mariana"],
    "g-46": ["u-monica", "u-diego"],
    "g-44": ["u-diego"],
  };
  const groups: Row[] = groupDefs.map(([id, code, name, coach, start, capacity, min, open, active]) => ({
    id, code, name, description: null, modality: id === "g-49" ? "presencial" : "virtual", coach, starts_on: d(start),
    capacity, min_to_confirm: min, enrollment_open: open, is_active: active, group_members: [{ count: memberMap[id].length }],
  }));
  const grp = (id: string) => groups.find((g) => g.id === id) as Row;
  const group_members: Row[] = Object.entries(memberMap).flatMap(([gid, uids]) => uids.map((uid) => ({
    group_id: gid, user_id: uid, joined_at: ts(-15), profiles: prof(uid), groups: { id: gid, code: grp(gid).code, name: grp(gid).name },
  })));
  for (const p of profiles) p.group_members = group_members.filter((m) => m.user_id === p.id).map((m) => ({ groups: m.groups }));

  const sessions: Row[] = [
    ["s1", "g-47", "Sesión 1 · Inicio", -14, "19:00", "Rudy", "https://zoom.us/j/ejemplo", "https://ejemplo.mx/grabacion-s1"],
    ["s2", "g-48", "Sesión 1 · Inicio", 5, "19:00", "Rudy", "https://zoom.us/j/ejemplo", null],
    ["s3", "g-47", "Sesión 2 · Ajustes (sem 3)", 7, "19:00", "Rudy", "https://zoom.us/j/ejemplo", null],
    ["s4", "g-49", "Sesión 1 · Inicio", 12, "10:00", "Vero", "Consultorio DO eat", null],
    ["s5", "g-46", "Sesión 3 · Cierre (sem 6)", 2, "18:30", "Vero", "https://zoom.us/j/ejemplo", null],
    ["s6", "g-46", "Sesión 2 · Ajustes (sem 3)", -7, "18:30", "Vero", "https://zoom.us/j/ejemplo", "https://ejemplo.mx/grabacion-s6"],
  ].map(([id, gid, title, off, hh, coach, loc, rec]) => ({
    id, group_id: gid, title, description: null, starts_at: ts(off as number, hh as string), ends_at: null,
    modality: gid === "g-49" ? "presencial" : "virtual", coach, location_or_url: loc, recording_url: rec,
    groups: { code: grp(gid as string).code, name: grp(gid as string).name, capacity: grp(gid as string).capacity, group_members: grp(gid as string).group_members },
  }));

  /* ── payments ── */
  const planRef = (id: string) => ({ name: (plans.find((p) => p.id === id) as Row).name });
  const payments: Row[] = [];
  const monthlyCounts = [14, 17, 19, 22, 25, 16]; // placeholder volume per month (oldest → current)
  let n = 0;
  monthlyCounts.forEach((count, mi) => {
    for (let i = 0; i < count; i++) {
      const uid = people[(n++) % people.length][0];
      const daysAgo = (5 - mi) * 30 + (i % 25);
      payments.push({
        id: `pay-${n}`, user_id: uid, plan_id: "plan-grupo", group_id: "g-47", amount_mxn: 3900,
        method: ["card", "card", "transfer", "cash"][i % 4], status: "paid", reference: null,
        created_at: ts(-Math.min(daysAgo, 179)), access_until: d(30), profiles: prof(uid), plans: planRef("plan-grupo"), groups: { code: "G-47", name: grp("g-47").name },
      });
    }
  });
  payments.push(
    { id: "pay-p1", user_id: "u-mariana", plan_id: "plan-grupo", group_id: "g-48", amount_mxn: 3900, method: "transfer", status: "pending", reference: "DOEAT-G48-MAR", created_at: ts(0, "08:30"), access_until: d(45), profiles: prof("u-mariana"), plans: planRef("plan-grupo"), groups: { code: "G-48", name: grp("g-48").name } },
    { id: "pay-p2", user_id: "u-fernanda", plan_id: "plan-grupo", group_id: "g-48", amount_mxn: 3900, method: "cash", status: "pending", reference: null, created_at: ts(-1, "21:14"), access_until: d(45), profiles: prof("u-fernanda"), plans: planRef("plan-grupo"), groups: { code: "G-48", name: grp("g-48").name } },
    { id: "pay-m1", user_id: "u-monica", plan_id: "plan-mant", group_id: null, amount_mxn: 690, method: "subscription", status: "paid", reference: null, created_at: ts(-5), access_until: null, profiles: prof("u-monica"), plans: planRef("plan-mant"), groups: null },
  );
  payments.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const subscriptions: Row[] = [{ id: "sub-1", user_id: "u-monica", status: "active", current_period_end: ts(25), cancel_at_period_end: false, plans: planRef("plan-mant") }];

  /* ── progress & points ── */
  const inbody_entries: Row[] = people.flatMap(([uid, , w0, w1, f0, f1]) => {
    const mid = (a: number, b: number) => Math.round(((a + b) / 2) * 10) / 10;
    const rows = [
      { id: `ib-${uid}-0`, user_id: uid, measured_at: d(-14), weight_kg: w0, body_fat_pct: f0, skeletal_muscle_kg: 24.1, visceral_fat: 9, body_water_pct: 52, interpretation: "Medición inicial. Arrancamos con muy buena disposición." },
      { id: `ib-${uid}-1`, user_id: uid, measured_at: d(-7), weight_kg: mid(w0, w1), body_fat_pct: mid(f0, f1), skeletal_muscle_kg: 24.2, visceral_fat: 8, body_water_pct: 53, interpretation: null },
      { id: `ib-${uid}-2`, user_id: uid, measured_at: d(-1), weight_kg: w1, body_fat_pct: f1, skeletal_muscle_kg: 24.3, visceral_fat: 7, body_water_pct: 55, interpretation: w0 === w1 ? null : "Bajó grasa y conservó músculo. Vamos muy bien." },
    ];
    return (w0 === w1 ? rows.slice(0, 1) : rows).map((r) => ({ ...r, profiles: { id: uid, full_name: prof(uid).full_name } }));
  }).sort((a, b) => String(b.measured_at).localeCompare(String(a.measured_at)));
  const points_ledger: Row[] = people.filter((p) => p[6] > 0).flatMap(([uid, , , , , , pts], i) => [
    { id: `pt-${uid}-a`, user_id: uid, delta: pts - 150, reason: "Comidas subidas y días en plan", created_at: ts(-3) },
    { id: `pt-${uid}-b`, user_id: uid, delta: 150, reason: "Reto: Reto 7 días limpios", created_at: ts(-1 - (i % 3)) },
  ]);
  const ai_usage_daily: Row[] = [12, 22, 19, 31, 27, 18, 9].flatMap((total, i) => {
    const day = d(i - 6);
    return [{ user_id: "u-ana", usage_date: day, count: Math.ceil(total / 2) }, { user_id: "u-carlos", usage_date: day, count: Math.floor(total / 2) }];
  });

  /* ── foods (real list) ── */
  const parsed = parseFoodList() as { foods: Row[]; notes: Row[] };
  const foods: Row[] = parsed.foods.map((f, i) => ({ ...f, id: `f-${i}`, is_active: true }));
  const food_day_notes: Row[] = parsed.notes.map((nt, i) => ({ ...nt, id: `note-${i}` }));
  const food_rules: Row[] = [
    ["A", "forbidden_term", "salmon", null, "El salmón solo va en Día B.", 'Día A · Proteína: "(No Salmón)"'],
    ["B", "forbidden_term", "mozzarella", null, "El queso mozzarella no está permitido.", 'Día B · Observaciones: "(No mozzarella ni panela)"'],
    ["B", "forbidden_term", "panela", null, "El queso panela no está permitido.", 'Día B · Observaciones: "(No mozzarella ni panela)"'],
    ["B", "forbidden_term", "carnitas", null, "Carnitas no están permitidas.", 'Día B · Desayuno: "(No Carnitas, Ni Cochinita)"'],
    ["B", "forbidden_term", "cochinita", null, "Cochinita no está permitida.", 'Día B · Desayuno: "(No Carnitas, Ni Cochinita)"'],
    ["B", "quantity_limit", "queso", "100gr", "El queso va en porción de 100 gr.", 'Día B · Cena / Observaciones: "100gr de Queso"'],
    ["B", "quantity_limit", "limon", "2 al día", "Máximo 2 limones al día.", 'Día B · DO: "2 Limones al día"'],
    ["B", "forbidden_term", "__fruit_day_a__", null, "En Día B no va fruta.", 'Día B · Observaciones: "Nada de Fruta."'],
    ["A", "forbidden_term", "__fat__", null, "En Día A se cocina sin grasa.", 'Día A · Observaciones: "Cocinar sin grasa."'],
  ].map(([day_type, kind, term, limit_text, message_es, source], i) => ({ id: `rule-${i}`, day_type, kind, term, limit_text, message_es, source, is_active: true, created_at: ts(-30) }));
  const food = (day: string, name: string) => foods.find((f) => f.day_type === day && f.name === name) as Row;

  /* ── recipes (only allowed foods of their day) ── */
  type R = [id: string, title: string, day: "A" | "B", kind: string, mins: number, status: string, source: string, author: string, favs: number, featured: number | null, ings: [string, string][], steps: string[]];
  const recipeDefs: R[] = [
    ["r1", "Pechuga de pollo con nopales y piña asada", "A", "salado", 20, "published", "admin", "u-admin", 128, 0,
      [["Pechuga de Pollo", "150 g"], ["Nopales", "2 pzas"], ["Piña", "2 rebanadas"], ["Cilantro y Perejil", "al gusto"]],
      ["Asa la pechuga sin grasa con sal, pimienta y ajo.", "Asa los nopales y la piña en el mismo sartén.", "Sirve con cilantro picado."]],
    ["r2", "Salmón con espárragos y queso feta", "B", "salado", 22, "published", "admin", "u-admin", 211, null,
      [["Salmón", "160 g"], ["Espárragos", "1 manojo"], ["Feta", "100 g"]],
      ["Sella el salmón en mantequilla.", "Saltea los espárragos con sal y pimienta.", "Sirve con el queso feta desmoronado."]],
    ["r3", "Huevos con chorizo y espinacas", "B", "salado", 10, "published", "admin", "u-admin", 159, null,
      [["Huevos", "2 pzas"], ["Chorizo", "50 g"], ["Espinacas", "1 taza"]],
      ["Dora el chorizo.", "Agrega las espinacas y luego los huevos.", "Revuelve hasta cocinar."]],
    ["r4", "Atún con pepino, jícama y Tajín", "A", "salado", 8, "published", "admin", "u-admin", 96, null,
      [["Atún y Mariscos sin grasa (No Salmón)", "1 lata en agua"], ["Pepino", "1 pza"], ["Jícama", "½ pza"], ["Tajín", "al gusto"]],
      ["Escurre el atún.", "Corta pepino y jícama en cubos.", "Mezcla y espolvorea Tajín."]],
    ["r5", "Frutos rojos con gelatina Zero", "A", "dulce", 5, "published", "admin", "u-admin", 143, null,
      [["Frutos Rojos", "1 taza"], ["Gelatina Zero", "1 pza"], ["Splenda", "1 sobre"]],
      ["Prepara la gelatina Zero.", "Sirve con los frutos rojos encima."]],
    ["r6", "Carne de res con hongos y cebolla cruda", "B", "salado", 18, "pending_review", "community", "u-paola", 0, null,
      [["Carne de res", "180 g"], ["Hongos", "1 taza"], ["Cebolla cruda", "¼ pza"]],
      ["Asa la carne en aceite de canola.", "Saltea los hongos.", "Sirve con cebolla cruda picada."]],
    ["r7", "Tacos en hojas verdes con carne deshebrada y mango", "A", "salado", 15, "pending_review", "community", "u-carlos", 0, null,
      [["Carne deshebrada", "120 g"], ["Hojas verdes", "6 hojas"], ["Mango", "½ pza"]],
      ["Calienta la carne deshebrada sin grasa.", "Sirve en hojas verdes con mango picado."]],
    ["r8", "Ensalada de pepino y apio (borrador)", "B", "salado", 5, "draft", "admin", "u-admin", 0, null,
      [["Pepino", "1 pza"], ["Apio", "2 ramas"]], ["Corta y mezcla."]],
  ];
  const recipe_ingredients: Row[] = [];
  const recipes: Row[] = recipeDefs.map(([id, title, day, kind, mins, status, source, author, favs, featured, ings, steps], ri) => {
    ings.forEach(([name, qty], i) => {
      const f = food(day, name);
      if (f) recipe_ingredients.push({ id: `ri-${id}-${i}`, recipe_id: id, food_id: f.id, quantity_text: qty, sort_order: i, foods: { name: f.name, section: f.section } });
    });
    return {
      id, title, day_type: day, kind, description: null, prep_minutes: mins, steps, status, source, author_id: author,
      featured_on: featured === null ? null : d(featured), validation: status === "published" ? { ok: true } : null,
      created_at: ts(-ri - 1), updated_at: ts(-ri), profiles: { full_name: prof(author).full_name },
      recipe_ingredients: [{ count: ings.length }], recipe_favorites: [{ count: favs }],
    };
  });

  /* ── community ── */
  const challenges: Row[] = [
    ["ch1", "Reto 7 días limpios", "7 días seguidos sin salirte del plan", 150, 7],
    ["ch2", "Sube tus 3 comidas hoy", "Foto de desayuno, comida y cena", 30, 3],
    ["ch3", "Movimiento 30 min", "Camina, corre o entrena 30 min", 20, 1],
    ["ch4", "Comparte una receta", "Que la aprueben Rudy o Vero", 50, 1],
  ].map(([id, title, description, points, goal]) => ({ id, title, description, points, goal, week_start: d(-3), week_end: d(4), is_active: true, created_at: ts(-3) }));
  const ch = (id: string) => challenges.find((c) => c.id === id) as Row;
  const challenge_completions: Row[] = [
    { id: "cc1", challenge_id: "ch1", user_id: "u-regina", progress: 7, evidence_text: "7 de 7 días con fotos en el muro", status: "pending", created_at: ts(-1), challenges: { title: ch("ch1").title, points: ch("ch1").points, goal: ch("ch1").goal }, profiles: { full_name: prof("u-regina").full_name } },
    { id: "cc2", challenge_id: "ch3", user_id: "u-luis", progress: 1, evidence_text: "Caminata de 35 min", status: "pending", created_at: ts(0, "07:40"), challenges: { title: ch("ch3").title, points: ch("ch3").points, goal: ch("ch3").goal }, profiles: { full_name: prof("u-luis").full_name } },
  ];
  const rewards: Row[] = [
    ["rw1", "10 % en tu Plan 2", "🎟️", "lvl-1"], ["rw2", "Sesión extra con Vero", "🎥", "lvl-2"], ["rw3", "Tu historia en @doeat_mx", "📣", "lvl-3"],
  ].map(([id, title, emoji, lvl], i) => ({ id, title, description: "Placeholder", emoji, unlock_level_id: lvl, points_cost: null, stock: null, is_active: true, sort_order: i + 1 }));
  const materials: Row[] = [
    ["m1", "Guía del método DO eat", "Las reglas, por qué funciona y cómo combinar", "PDF", "all", true],
    ["m2", "Lista de alimentos · Día A", "Proteínas, verduras, frutas, DO y DON'TS", "PDF", "all", true],
    ["m3", "Lista de alimentos · Día B", "Desayuno, colaciones, comida, cena, DO y DON'TS", "PDF", "all", true],
    ["m4", "Sesión 1 · teoría del método", "Grabación de la primera reunión", "Video", "group", true],
    ["m5", "Plantilla de lista del súper", "Para imprimir o usar en el celular", "PDF", "all", false],
  ].map(([id, title, description, kind, audience, pub], i) => ({
    id, title, description, kind, audience, plan_type: null, group_id: audience === "group" ? "g-47" : null,
    file_path: kind === "PDF" ? `${id}/${String(title).replace(/\W+/g, "_")}.pdf` : null, url: kind === "Video" ? "https://ejemplo.mx/video" : null,
    is_published: pub, created_at: ts(-30 + i),
  }));

  /* ── personas ── */
  const personas: Row[] = [
    { id: "pe-rudy", slug: "rudy", display_name: "Rudy Oviedo", base_prompt: "(Ejemplo) Responde con la voz de Rudy: directo, motivador y breve. Solo usa la lista oficial del día.", is_active: true, avatar_path: null },
    { id: "pe-vero", slug: "vero", display_name: "Vero Campuzano", base_prompt: "(Ejemplo) Responde con la voz de Vero: cercana y práctica, con ideas de recetas. Solo usa la lista oficial del día.", is_active: true, avatar_path: null },
  ];
  const persona_examples: Row[] = [
    { id: "ex1", persona_id: "pe-rudy", title: "¿Puedo comer salmón hoy?", content: "Cliente: Hoy es Día A, ¿puedo comer salmón?\nRudy: Hoy no. El salmón va en Día B. Hoy ve por pechuga de pollo, pescado blanco o atún.", image_path: null, status: "approved", sort_order: 1, created_at: ts(-10) },
    { id: "ex2", persona_id: "pe-rudy", title: "Fruta en Día B", content: "Cliente: ¿Me puedo comer una manzana en Día B?\nRudy: En Día B no va fruta. Guárdala para tu Día A.", image_path: null, status: "approved", sort_order: 2, created_at: ts(-9) },
    { id: "ex3", persona_id: "pe-rudy", title: "Aguacate", content: "Cliente: ¿El aguacate entra?\nRudy: No, el aguacate está en los DON'TS de los dos días.", image_path: null, status: "pending", sort_order: 3, created_at: ts(-1) },
    { id: "ex4", persona_id: "pe-vero", title: "Cena de Día B", content: "Cliente: ¿Qué ceno hoy que es Día B?\nVero: 100 gr de queso Oaxaca con espinacas y hongos salteados en mantequilla.", image_path: null, status: "approved", sort_order: 1, created_at: ts(-8) },
  ];

  cache = {
    app_settings, plans, levels, point_rules, profiles, groups, group_members, sessions, payments, subscriptions,
    inbody_entries, points_ledger, ai_usage_daily, foods, food_day_notes, food_rules, recipes, recipe_ingredients,
    recipe_favorites: [], challenges, challenge_completions, rewards, materials, personas, persona_examples,
    stripe_events: [], day_logs: [], posts: [], comments: [], menus: [], notifications: [],
    chat_threads: [], chat_messages: [], ai_requests: [], ai_prompts: [{ key: "recipe", prompt: "" }],
    // views
    persona_public: personas.filter((p) => p.is_active).map((p) => ({ id: p.id, slug: p.slug, display_name: p.display_name, avatar_path: null })),
    public_profiles: profiles.map((p) => ({ id: p.id, full_name: p.full_name, avatar_path: null, is_active: p.is_active })),
    leaderboard: people.filter((p) => p[8]).map(([user_id, full_name, , , , , points]) => ({ user_id, full_name, avatar_path: null, points })),
  };
  return cache;
}
