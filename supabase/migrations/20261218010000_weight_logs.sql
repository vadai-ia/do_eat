-- DO EAT · client self-logged weight (OPEN_QUESTIONS O3). Safe to run more than once.
-- Decisions (2026-12-18): weight only (kg); no limit on how often; shown with InBody weight in one chart,
-- marked by source. The client can delete their own logs (a wrong entry, not a user); InBody stays admin-only.

create table if not exists weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  logged_at timestamptz not null default now(),
  weight_kg numeric(5,1) not null check (weight_kg between 20 and 400),
  created_at timestamptz not null default now()
);
create index if not exists weight_logs_user_idx on weight_logs(user_id, logged_at desc);
alter table weight_logs enable row level security;

drop policy if exists admin_all on weight_logs;
create policy admin_all on weight_logs for all using (is_admin()) with check (is_admin());
drop policy if exists own_weight_read on weight_logs;
create policy own_weight_read on weight_logs for select using (user_id = auth.uid() and has_access());
drop policy if exists own_weight_insert on weight_logs;
create policy own_weight_insert on weight_logs for insert with check (user_id = auth.uid() and has_access());
drop policy if exists own_weight_delete on weight_logs;
create policy own_weight_delete on weight_logs for delete using (user_id = auth.uid() and has_access());

revoke all on weight_logs from public, anon, authenticated;
grant select, insert, delete on weight_logs to authenticated;
grant all on weight_logs to service_role;
