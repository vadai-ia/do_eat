-- Editable defaults. Every value here is a PLACEHOLDER taken from the admin mock-up
-- and can be changed from the admin panel. Nothing in app code depends on these numbers.

insert into app_settings (id, ai_daily_limit_default, individual_menu_interval_days, bot_enabled, group_min_default, group_max_default)
values (true, 20, 14, true, 4, 8)
on conflict (id) do nothing;

insert into plans (name, description, plan_type, amount_mxn, interval, sort_order) values
  ('Programa 6 semanas · grupo', 'Placeholder: 3 sesiones, InBody, plataforma y comunidad', 'GROUP', 3900, 'one_time', 1),
  ('Plan individual', 'Placeholder: menú personalizado cada 2 semanas', 'INDIVIDUAL', null, 'one_time', 2),
  ('Mantenimiento', 'Placeholder: acceso a la plataforma', null, 690, 'month', 3);

insert into levels (name, min_points, sort_order) values
  ('Inicio', 0, 1), ('Constante', 300, 2), ('Disciplinado', 600, 3), ('Embajador DO EAT', 1000, 4);

insert into point_rules (code, label, points, sort_order) values
  ('meal_photo', 'Subir comida con foto', 10, 1),
  ('full_day', 'Día completo en plan', 15, 2),
  ('exercise', 'Ejercicio 30 min', 20, 3),
  ('ask_ai', 'Pregunta a Ask Rudy / Ask Vero', 2, 4),
  ('recipe_approved', 'Receta aprobada', 50, 5),
  ('referral_paid', 'Referido que paga', 100, 6);

insert into challenges (title, description, points, goal, is_active) values
  ('Reto 7 días limpios', '7 días seguidos sin salirte del plan', 150, 7, true),
  ('Sube tus 3 comidas hoy', 'Foto de desayuno, comida y cena', 30, 3, true),
  ('Movimiento 30 min', 'Camina, corre o entrena 30 min', 20, 1, true),
  ('Comparte una receta', 'Que la aprueben Rudy o Vero', 50, 1, true);

insert into rewards (title, description, emoji, unlock_level_id, sort_order)
select r.title, r.description, r.emoji, l.id, r.sort_order from (values
  ('10 % en tu Plan 2', 'Placeholder', '🎟️', 'Constante', 1),
  ('Sesión extra con Vero', 'Placeholder', '🎥', 'Disciplinado', 2),
  ('Tu historia en @doeat_mx', 'Placeholder', '📣', 'Embajador DO EAT', 3)
) as r(title, description, emoji, level, sort_order) join levels l on l.name = r.level;

insert into personas (slug, display_name, base_prompt) values
  ('rudy', 'Rudy Oviedo', ''),
  ('vero', 'Vero Campuzano', '')
on conflict (slug) do nothing;

-- Validation rules derived ONLY from the text of docs/FOOD_LIST.md (source column cites it).
insert into food_rules (day_type, kind, term, limit_text, message_es, source) values
  ('A', 'forbidden_term', 'salmon', null, 'El salmón solo va en Día B.', 'Día A · Proteína: "(No Salmón)"'),
  ('B', 'forbidden_term', 'mozzarella', null, 'El queso mozzarella no está permitido.', 'Día B · Observaciones: "(No mozzarella ni panela)"'),
  ('B', 'forbidden_term', 'panela', null, 'El queso panela no está permitido.', 'Día B · Observaciones: "(No mozzarella ni panela)"'),
  ('B', 'forbidden_term', 'carnitas', null, 'Carnitas no están permitidas.', 'Día B · Desayuno: "(No Carnitas, Ni Cochinita)"'),
  ('B', 'forbidden_term', 'cochinita', null, 'Cochinita no está permitida.', 'Día B · Desayuno: "(No Carnitas, Ni Cochinita)"'),
  ('B', 'quantity_limit', 'queso', '100gr', 'El queso va en porción de 100 gr.', 'Día B · Cena / Observaciones: "100gr de Queso"'),
  ('B', 'quantity_limit', 'limon', '2 al día', 'Máximo 2 limones al día.', 'Día B · DO: "2 Limones al día"'),
  ('B', 'forbidden_term', '__fruit_day_a__', null, 'En Día B no va fruta.', 'Día B · Observaciones: "Nada de Fruta."'),
  ('A', 'forbidden_term', '__fat__', null, 'En Día A se cocina sin grasa.', 'Día A · Observaciones: "Cocinar sin grasa."');
