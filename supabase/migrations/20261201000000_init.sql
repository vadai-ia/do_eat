-- DO EAT · initial schema
-- RLS is enabled on every table. Users only see their own data and their groups' data. Admin sees all.
-- Business values (prices, points, levels, minimums…) live in tables as editable data, never in code.

create extension if not exists pgcrypto;

-- ───────────────────────── enums
create type user_role as enum ('admin', 'user');
create type plan_type as enum ('GROUP', 'INDIVIDUAL');
create type day_type as enum ('A', 'B');
create type food_section as enum ('proteina', 'verduras', 'frutas', 'desayuno', 'colaciones', 'comida', 'cena', 'do', 'dont');
create type subscription_status as enum ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused');
create type recipe_source as enum ('admin', 'ai', 'community');
create type recipe_kind as enum ('dulce', 'salado');
create type content_status as enum ('draft', 'pending_review', 'published', 'rejected');
create type review_status as enum ('pending', 'approved', 'rejected');
create type modality as enum ('virtual', 'presencial');
create type payment_method as enum ('card', 'transfer', 'cash', 'subscription');
create type payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type billing_interval as enum ('one_time', 'month');
create type material_audience as enum ('all', 'plan', 'group');
create type ai_feature as enum ('persona_chat', 'recipe_request', 'menu_request', 'wall_bot', 'individual_menu');

-- ───────────────────────── helpers
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────────────────────── identity
create table profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  role user_role not null default 'user',
  full_name text not null default '',
  email text,
  phone text,
  height_cm numeric(5,1),
  birth_date date,
  current_status text,
  plan_type plan_type,
  start_date date,
  review_date date,
  is_active boolean not null default true,
  deactivated_at timestamptz,
  ai_daily_limit int check (ai_daily_limit is null or ai_daily_limit >= 0),
  manual_access_until date,
  avatar_path text,
  timezone text not null default 'America/Mexico_City',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on profiles for each row execute function set_updated_at();

-- Single-row settings. All values are editable defaults from the admin panel.
create table app_settings (
  id boolean primary key default true check (id),
  ai_daily_limit_default int not null default 20,
  individual_menu_interval_days int not null default 14,
  bot_enabled boolean not null default true,
  group_min_default int not null default 4,
  group_max_default int not null default 8,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);
create trigger app_settings_updated before update on app_settings for each row execute function set_updated_at();

-- ───────────────────────── payments config
create table plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  plan_type plan_type,
  amount_mxn numeric(10,2),
  interval billing_interval not null default 'one_time',
  stripe_price_id text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger plans_updated before update on plans for each row execute function set_updated_at();

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  plan_id uuid references plans(id),
  stripe_customer_id text,
  stripe_subscription_id text unique,
  status subscription_status not null,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on subscriptions(user_id);
create trigger subscriptions_updated before update on subscriptions for each row execute function set_updated_at();

create table stripe_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

-- ───────────────────────── access functions
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and is_active);
$$;



-- ───────────────────────── groups & sessions
create table groups (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  name text not null,
  description text,
  modality modality not null default 'virtual',
  coach text,
  starts_on date,
  capacity int,
  min_to_confirm int,
  enrollment_open boolean not null default false,
  is_active boolean not null default true,
  cover_path text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger groups_updated before update on groups for each row execute function set_updated_at();

create table group_members (
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references profiles(id),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index on group_members(user_id);

create or replace function is_group_member(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = gid and user_id = auth.uid());
$$;

create or replace function shares_group_with(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from group_members a join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = uid
  );
$$;

create table sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references groups(id) on delete cascade,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  modality modality not null default 'virtual',
  location_or_url text,
  coach text,
  recording_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on sessions(starts_at);
create trigger sessions_updated before update on sessions for each row execute function set_updated_at();

-- Payments (Stripe card/subscription synced by webhook; transfer/cash confirmed by admin — see OPEN_QUESTIONS E4)
create table payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  plan_id uuid references plans(id),
  group_id uuid references groups(id),
  amount_mxn numeric(10,2) not null,
  method payment_method not null,
  status payment_status not null default 'pending',
  access_until date,
  reference text,
  stripe_payment_intent_id text unique,
  stripe_invoice_id text unique,
  confirmed_by uuid references profiles(id),
  confirmed_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);
create index on payments(user_id);
create index on payments(created_at);

create or replace function has_access() returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.is_active and (
      (p.manual_access_until is not null and p.manual_access_until >= current_date)
      or exists (select 1 from subscriptions s where s.user_id = p.id and s.status in ('active', 'trialing', 'past_due'))
      or exists (select 1 from payments pay where pay.user_id = p.id and pay.status = 'paid' and pay.access_until >= current_date)
    )
  );
$$;

-- ───────────────────────── food list
create table foods (
  id uuid primary key default gen_random_uuid(),
  day_type day_type not null,
  section food_section not null,
  name text not null,
  meal_hint text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (day_type, section, name)
);
create trigger foods_updated before update on foods for each row execute function set_updated_at();

create table food_day_notes (
  id uuid primary key default gen_random_uuid(),
  day_type day_type not null,
  text text not null,
  sort_order int not null default 0
);

create table food_rules (
  id uuid primary key default gen_random_uuid(),
  day_type day_type,
  kind text not null check (kind in ('forbidden_term', 'quantity_limit')),
  term text not null,
  limit_text text,
  message_es text not null,
  source text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ───────────────────────── daily tracking
create table day_logs (
  user_id uuid not null references profiles(id),
  date date not null,
  day_type day_type not null,
  is_repeat boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, date)
);

-- ───────────────────────── wall
create table posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  author_id uuid not null references profiles(id),
  body text,
  ate_text text,
  day_type day_type,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on posts(group_id, created_at desc);

create table post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  author_id uuid references profiles(id),
  is_bot boolean not null default false,
  body text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on comments(post_id, created_at);

create table post_reactions (
  post_id uuid not null references posts(id) on delete cascade,
  user_id uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- ───────────────────────── recipes & menus
create table recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  day_type day_type not null,
  kind recipe_kind,
  description text,
  prep_minutes int,
  steps jsonb not null default '[]'::jsonb,
  image_path text,
  source recipe_source not null default 'admin',
  author_id uuid references profiles(id),
  status content_status not null default 'draft',
  featured_on date,
  validation jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on recipes(status, day_type);
create trigger recipes_updated before update on recipes for each row execute function set_updated_at();

create table recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  food_id uuid not null references foods(id),
  quantity_text text,
  sort_order int not null default 0
);

create table recipe_favorites (
  user_id uuid not null references profiles(id),
  recipe_id uuid not null references recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table menus (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  period_start date not null,
  period_end date not null,
  status content_status not null default 'draft',
  generated_by text not null default 'ai' check (generated_by in ('ai', 'admin')),
  reviewed_by uuid references profiles(id),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  menu_id uuid not null references menus(id) on delete cascade,
  date date,
  day_type day_type not null,
  meal_slot text,
  recipe_id uuid references recipes(id),
  food_ids uuid[] not null default '{}',
  notes text
);

-- ───────────────────────── AI
create table personas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  display_name text not null,
  avatar_path text,
  base_prompt text not null default '',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger personas_updated before update on personas for each row execute function set_updated_at();

create table persona_examples (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null references personas(id) on delete cascade,
  title text not null,
  content text not null default '',
  image_path text,
  status review_status not null default 'pending',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger persona_examples_updated before update on persona_examples for each row execute function set_updated_at();

create table chat_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  persona_id uuid not null references personas(id),
  created_at timestamptz not null default now()
);

create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references chat_threads(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  validation jsonb,
  rejected boolean not null default false,
  created_at timestamptz not null default now()
);

create table ai_usage_daily (
  user_id uuid not null references profiles(id),
  usage_date date not null,
  count int not null default 0,
  primary key (user_id, usage_date)
);

create table ai_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  feature ai_feature not null,
  model text,
  input_tokens int,
  output_tokens int,
  status text not null,
  created_at timestamptz not null default now()
);
create index on ai_requests(created_at);

-- Atomically consume one AI question. Returns remaining questions, or -1 if the limit is reached.
create or replace function consume_ai_quota() returns int
language plpgsql security definer set search_path = public as $$
declare
  lim int; tz text; today date; used int;
begin
  if not has_access() then raise exception 'no_access'; end if;
  select coalesce(p.ai_daily_limit, s.ai_daily_limit_default), p.timezone
    into lim, tz from profiles p cross join app_settings s where p.id = auth.uid();
  today := (now() at time zone coalesce(tz, 'America/Mexico_City'))::date;
  insert into ai_usage_daily(user_id, usage_date, count) values (auth.uid(), today, 1)
  on conflict (user_id, usage_date) do update set count = ai_usage_daily.count + 1
  where ai_usage_daily.count < lim
  returning count into used;
  if used is null then return -1; end if;
  return lim - used;
end $$;

-- ───────────────────────── community
create table levels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  min_points int not null,
  sort_order int not null default 0
);

create table point_rules (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  label text not null,
  points int not null,
  is_active boolean not null default true,
  sort_order int not null default 0
);

create table challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  points int not null default 0,
  goal int not null default 1,
  week_start date,
  week_end date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table challenge_completions (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references challenges(id) on delete cascade,
  user_id uuid not null references profiles(id),
  progress int not null default 0,
  evidence_text text,
  evidence_path text,
  status review_status not null default 'pending',
  reviewed_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  unique (challenge_id, user_id)
);

create table points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  delta int not null,
  reason text not null,
  ref_table text,
  ref_id uuid,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index on points_ledger(user_id);

create table rewards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  emoji text,
  unlock_level_id uuid references levels(id),
  points_cost int,
  stock int,
  is_active boolean not null default true,
  sort_order int not null default 0
);

create table reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  reward_id uuid not null references rewards(id),
  user_id uuid not null references profiles(id),
  status review_status not null default 'pending',
  created_at timestamptz not null default now()
);

-- ───────────────────────── materials, progress, notifications
create table materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  kind text not null default 'PDF',
  file_path text,
  url text,
  audience material_audience not null default 'all',
  plan_type plan_type,
  group_id uuid references groups(id),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger materials_updated before update on materials for each row execute function set_updated_at();

create table inbody_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  measured_at date not null,
  weight_kg numeric(5,1),
  body_fat_pct numeric(4,1),
  skeletal_muscle_kg numeric(5,1),
  visceral_fat numeric(4,1),
  body_water_pct numeric(4,1),
  extra jsonb,
  source_file_path text,
  interpretation text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index on inbody_entries(user_id, measured_at desc);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  type text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications(user_id, created_at desc);

-- ───────────────────────── views
create view public_profiles with (security_invoker = false) as
  select p.id, p.full_name, p.avatar_path, p.is_active
  from profiles p
  where is_admin() or p.id = auth.uid() or shares_group_with(p.id);

create view leaderboard with (security_invoker = false) as
  select p.id as user_id, p.full_name, p.avatar_path, coalesce(sum(l.delta), 0)::int as points
  from profiles p left join points_ledger l on l.user_id = p.id
  where p.is_active and p.role = 'user' and has_access()
  group by p.id;

-- ───────────────────────── new user → profile
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Users can only edit these fields of their own profile.
create or replace function update_my_profile(p_full_name text, p_avatar_path text) returns void
language sql security definer set search_path = public as $$
  update profiles set full_name = p_full_name, avatar_path = p_avatar_path where id = auth.uid();
$$;

-- ───────────────────────── RLS
do $$ declare t text; begin
  foreach t in array array['profiles','app_settings','plans','subscriptions','stripe_events','groups','group_members','sessions','payments',
    'foods','food_day_notes','food_rules','day_logs','posts','post_media','comments','post_reactions','recipes','recipe_ingredients',
    'recipe_favorites','menus','menu_items','personas','persona_examples','chat_threads','chat_messages','ai_usage_daily','ai_requests',
    'levels','point_rules','challenges','challenge_completions','points_ledger','rewards','reward_redemptions','materials',
    'inbody_entries','notifications']
  loop
    execute format('alter table %I enable row level security', t);
    -- Admin: full access everywhere (no hard delete of profiles: enforced by FK restrict + no delete policy below)
    if t <> 'profiles' then
      execute format('create policy admin_all on %I for all using (is_admin()) with check (is_admin())', t);
    end if;
  end loop;
end $$;

-- profiles: no DELETE policy for anyone
create policy admin_select on profiles for select using (is_admin());
create policy admin_insert on profiles for insert with check (is_admin());
create policy admin_update on profiles for update using (is_admin()) with check (is_admin());
create policy own_select on profiles for select using (id = auth.uid());

create policy read_settings on app_settings for select using (auth.uid() is not null);
create policy read_plans on plans for select using (is_active);
create policy own_subs on subscriptions for select using (user_id = auth.uid());
create policy own_payments on payments for select using (user_id = auth.uid());

create policy member_groups on groups for select using (has_access() and is_group_member(id));
create policy member_group_members on group_members for select using (has_access() and is_group_member(group_id));
create policy member_sessions on sessions for select using (has_access() and group_id is not null and is_group_member(group_id));

create policy read_foods on foods for select using (has_access() and is_active);
create policy read_food_notes on food_day_notes for select using (has_access());

create policy own_day_logs on day_logs for all using (user_id = auth.uid() and has_access()) with check (user_id = auth.uid() and has_access());

create policy member_posts_read on posts for select using (has_access() and is_group_member(group_id) and deleted_at is null);
create policy member_posts_insert on posts for insert with check (has_access() and author_id = auth.uid() and is_group_member(group_id));
create policy own_posts_update on posts for update using (author_id = auth.uid() and has_access()) with check (author_id = auth.uid());
create policy member_media_read on post_media for select using (has_access() and exists (select 1 from posts p where p.id = post_id and is_group_member(p.group_id)));
create policy own_media_insert on post_media for insert with check (has_access() and exists (select 1 from posts p where p.id = post_id and p.author_id = auth.uid()));
create policy member_comments_read on comments for select using (has_access() and deleted_at is null and exists (select 1 from posts p where p.id = post_id and is_group_member(p.group_id)));
create policy member_comments_insert on comments for insert with check (has_access() and author_id = auth.uid() and not is_bot and exists (select 1 from posts p where p.id = post_id and is_group_member(p.group_id)));
create policy own_comments_update on comments for update using (author_id = auth.uid() and has_access()) with check (author_id = auth.uid() and not is_bot);
create policy member_reactions_read on post_reactions for select using (has_access() and exists (select 1 from posts p where p.id = post_id and is_group_member(p.group_id)));
create policy own_reactions on post_reactions for insert with check (user_id = auth.uid() and has_access() and exists (select 1 from posts p where p.id = post_id and is_group_member(p.group_id)));
create policy own_reactions_delete on post_reactions for delete using (user_id = auth.uid());

create policy read_recipes on recipes for select using (has_access() and (status = 'published' or author_id = auth.uid()));
create policy submit_recipes on recipes for insert with check (has_access() and author_id = auth.uid() and source = 'community' and status = 'pending_review');
create policy read_recipe_ingredients on recipe_ingredients for select using (exists (select 1 from recipes r where r.id = recipe_id and has_access() and (r.status = 'published' or r.author_id = auth.uid())));
create policy own_recipe_ingredients on recipe_ingredients for insert with check (exists (select 1 from recipes r where r.id = recipe_id and r.author_id = auth.uid() and r.status = 'pending_review'));
create policy own_favorites on recipe_favorites for all using (user_id = auth.uid() and has_access()) with check (user_id = auth.uid() and has_access());

create policy own_menus on menus for select using (user_id = auth.uid() and status = 'published' and has_access());
create policy own_menu_items on menu_items for select using (exists (select 1 from menus m where m.id = menu_id and m.user_id = auth.uid() and m.status = 'published') and has_access());

create policy read_personas on personas for select using (has_access() and is_active);
create policy own_threads on chat_threads for all using (user_id = auth.uid() and has_access()) with check (user_id = auth.uid() and has_access());
create policy own_messages on chat_messages for select using (exists (select 1 from chat_threads t where t.id = thread_id and t.user_id = auth.uid()) and has_access());
create policy own_usage on ai_usage_daily for select using (user_id = auth.uid());

create policy read_levels on levels for select using (auth.uid() is not null);
create policy read_point_rules on point_rules for select using (auth.uid() is not null);
create policy read_challenges on challenges for select using (has_access() and is_active);
create policy own_completions_read on challenge_completions for select using (user_id = auth.uid());
create policy own_completions_insert on challenge_completions for insert with check (user_id = auth.uid() and has_access() and status = 'pending');
create policy own_points on points_ledger for select using (user_id = auth.uid());
create policy read_rewards on rewards for select using (has_access() and is_active);
create policy own_redemptions_read on reward_redemptions for select using (user_id = auth.uid());
create policy own_redemptions_insert on reward_redemptions for insert with check (user_id = auth.uid() and has_access() and status = 'pending');

create policy read_materials on materials for select using (
  has_access() and is_published and (
    audience = 'all'
    or (audience = 'plan' and plan_type = (select p.plan_type from profiles p where p.id = auth.uid()))
    or (audience = 'group' and group_id is not null and is_group_member(group_id))
  ));

create policy own_inbody on inbody_entries for select using (user_id = auth.uid() and has_access());
create policy own_notifications on notifications for select using (user_id = auth.uid());
create policy own_notifications_read on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ───────────────────────── storage
insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', false), ('wall', 'wall', false), ('recipes', 'recipes', false),
  ('materials', 'materials', false), ('inbody', 'inbody', false), ('personas', 'personas', false)
on conflict (id) do nothing;

create policy storage_admin_all on storage.objects for all using (is_admin()) with check (is_admin());
create policy storage_recipes_read on storage.objects for select using (bucket_id = 'recipes' and has_access());
create policy storage_avatars_own on storage.objects for all
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy storage_avatars_read on storage.objects for select using (bucket_id = 'avatars' and shares_group_with(((storage.foldername(name))[1])::uuid));
create policy storage_wall_read on storage.objects for select using (bucket_id = 'wall' and has_access() and is_group_member(((storage.foldername(name))[1])::uuid));
create policy storage_wall_insert on storage.objects for insert with check (bucket_id = 'wall' and has_access() and is_group_member(((storage.foldername(name))[1])::uuid));
create policy storage_inbody_own on storage.objects for select using (bucket_id = 'inbody' and (storage.foldername(name))[1] = auth.uid()::text);
create policy storage_materials_read on storage.objects for select using (
  bucket_id = 'materials' and exists (select 1 from materials m where m.file_path = name and m.is_published and has_access()));

-- ───────────────────────── realtime (wall)
alter publication supabase_realtime add table posts, comments, post_reactions;
