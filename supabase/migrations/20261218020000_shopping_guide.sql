-- DO EAT · shopping list + in-app user guide. Safe to run more than once.
-- Decisions (2026-12-18): the shopping list is built from recipes the client picks (ingredients only, no
-- quantity sums, checkboxes); the guide lives in the app (Más → Cómo usar DO EAT), the admin edits it, and the
-- same text prints to PDF for Materiales. Guide text describes the app only: no new method rules.

-- ───────────────────────── 1. shopping list
create table if not exists shopping_recipes (
  user_id uuid not null references profiles(id),
  recipe_id uuid not null references recipes(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
create table if not exists shopping_checks (
  user_id uuid not null references profiles(id),
  food_id uuid not null references foods(id),
  checked_at timestamptz not null default now(),
  primary key (user_id, food_id)
);

do $$ declare t text; begin
  foreach t in array array['shopping_recipes', 'shopping_checks'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists admin_all on %I', t);
    execute format('create policy admin_all on %I for all using (is_admin()) with check (is_admin())', t);
    execute format('drop policy if exists own_rows on %I', t);
    execute format('create policy own_rows on %I for all using (user_id = auth.uid() and has_access()) with check (user_id = auth.uid() and has_access())', t);
    execute format('revoke all on %I from public, anon, authenticated', t);
    execute format('grant select, insert, delete on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;

-- ───────────────────────── 2. user guide
create table if not exists guide_sections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sort_order int not null default 0,
  title text not null,
  body text not null default '',   -- plain text; lines starting with "- " show as bullets
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table guide_sections enable row level security;
drop policy if exists admin_all on guide_sections;
create policy admin_all on guide_sections for all using (is_admin()) with check (is_admin());
drop policy if exists read_guide on guide_sections;
create policy read_guide on guide_sections for select using (is_published and has_access());
revoke all on guide_sections from public, anon, authenticated;
grant select, insert, update, delete on guide_sections to authenticated; -- RLS: clients read published only
grant all on guide_sections to service_role;

-- First draft (2026-12-18), to be reviewed by Rudy/Vero. Existing rows are never overwritten.
insert into guide_sections (slug, sort_order, title, body) values
('bienvenida', 10, 'Bienvenida a DO EAT',
'DO EAT es la app de tu método. Aquí ves qué día te toca, tu grupo, tus recetas, tu progreso y los materiales de Rudy y Vero.
Esta guía te explica cada pantalla para que llegues a tu primera sesión sabiendo usar la app.
- En el celular, las secciones principales están en la barra de abajo. Lo demás está en «Más».
- En la computadora, todas las secciones están en el menú de la izquierda.'),
('dias', 20, 'Día A y Día B',
'El método tiene dos tipos de día. Los carbohidratos y las grasas nunca se juntan.
- Día A: fruta (carbohidrato) con proteína magra, sin grasa.
- Día B: grasa con proteína, sin fruta.
Solo se usan los alimentos de la lista oficial. Todo lo que la app te sugiere (recetas, respuestas de Ask Rudy/Vero, lo que publicas en el muro) se revisa contra esa lista.'),
('inicio', 30, 'Inicio',
'Es tu resumen del día:
- La fecha y si hoy es Día A o Día B.
- Tus próximas sesiones.
- Tu peso y tu grasa corporal más recientes.
- Tus puntos de la comunidad.
- Las recetas y los retos de hoy.
- Las notificaciones de tu grupo.'),
('grupo', 40, 'Mi grupo',
'Es el espacio de tu generación.
- Publica en el muro: escribe cómo te fue, sube una foto y marca qué comiste. Primero eliges si fue Día A o Día B y luego marcas alimentos de la lista de ese día.
- Si lo que publicas no cumple con la lista de tu día, la app no lo publica y te dice por qué.
- Comenta las publicaciones de tus compañeros. Puedes borrar lo tuyo cuando quieras.
- Si ves algo fuera de lugar, usa «Reportar» y lo revisa el equipo DO EAT.
- En «Integrantes», el punto verde indica quién está en línea.
- Aquí también ves tus próximas sesiones con su liga o dirección, y las grabaciones de las pasadas.'),
('ask', 50, 'Ask Rudy / Vero',
'Es un chat con inteligencia artificial entrenada con el estilo de Rudy y de Vero. Puedes cambiar con quién hablas.
- Pregunta sobre tu día, tus comidas o el método.
- Hay un número de preguntas por día. La app te dice cuántas te quedan.
- Es una inteligencia artificial: no sustituye a Rudy y Vero ni da diagnósticos médicos.'),
('recetas', 60, 'Recetas',
'- Día A y Día B: recetas publicadas por el equipo, separadas por tipo de día.
- Favoritas: toca el corazón para guardar una receta.
- «Tengo estos ingredientes»: elige tu día, si quieres algo dulce o salado y lo que tienes en casa. La app te arma una receta solo con alimentos de la lista.
- Lista del súper: agrega recetas y la app junta sus ingredientes en una lista para marcar mientras compras.'),
('materiales', 70, 'Materiales',
'Guías y PDFs que Rudy y Vero comparten contigo. Ábrelos o descárgalos desde aquí.'),
('progreso', 80, 'Mi progreso',
'- Tus mediciones InBody se capturan en tus sesiones. Aquí ves cada medición con la interpretación de Rudy y Vero.
- También puedes registrar tu peso en casa cuando quieras. Aparece en la misma gráfica, con línea punteada, junto a tus mediciones InBody.
- Abajo está tu historial de puntos.'),
('comunidad', 90, 'Comunidad y retos',
'Aquí ves los retos de la semana, el ranking, las recompensas y las recetas de la comunidad.'),
('dudas', 100, '¿Dudas?',
'Escríbelas en el muro de tu grupo o pregúntalas en tu próxima sesión.')
on conflict (slug) do nothing;
