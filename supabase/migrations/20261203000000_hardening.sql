-- DO EAT · hardening after reviewing the initial schema against hosted Supabase.
-- No business rule changes. Safe to run more than once.

-- ───────────────────────── 1. soft delete of own posts/comments
-- On UPDATE, Postgres also checks the NEW row against the SELECT policies. With `deleted_at is null`
-- in them, an author setting `deleted_at` got "new row violates row-level security policy".
-- Authors can now still read their own soft-deleted rows; wall queries must filter `deleted_at is null`.
drop policy if exists member_posts_read on posts;
create policy member_posts_read on posts for select using (
  has_access() and is_group_member(group_id) and (deleted_at is null or author_id = auth.uid()));

drop policy if exists member_comments_read on comments;
create policy member_comments_read on comments for select using (
  has_access() and (deleted_at is null or author_id = auth.uid())
  and exists (select 1 from posts p where p.id = post_id and is_group_member(p.group_id)));

-- ───────────────────────── 2. AI quota: a limit of 0 (or no limit configured) blocks from the first question
-- Before, the first insert of the day was not compared against the limit, so limit 0 allowed one question.
create or replace function consume_ai_quota() returns int
language plpgsql security definer set search_path = public as $$
declare
  lim int; tz text; today date; used int;
begin
  if not has_access() then raise exception 'no_access'; end if;
  select coalesce(p.ai_daily_limit, s.ai_daily_limit_default), p.timezone
    into lim, tz from profiles p cross join app_settings s where p.id = auth.uid();
  if lim is null or lim <= 0 then return -1; end if;
  today := (now() at time zone coalesce(tz, 'America/Mexico_City'))::date;
  insert into ai_usage_daily(user_id, usage_date, count) values (auth.uid(), today, 1)
  on conflict (user_id, usage_date) do update set count = ai_usage_daily.count + 1
  where ai_usage_daily.count < lim
  returning count into used;
  if used is null then return -1; end if;
  return lim - used;
end $$;

-- ───────────────────────── 3. explicit privileges (RLS stays the real filter)
-- Do not depend on the project's default grants.
grant usage on schema public to anon, authenticated, service_role;

revoke all on all tables in schema public from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant select on plans to anon; -- public pricing page (policy read_plans: is_active)

-- The two views run with the owner's rights (security_invoker = false) and `public_profiles` is
-- auto-updatable: with write privileges a user could change `is_active`/`full_name` or DELETE profiles
-- through it, bypassing RLS and the no-hard-delete rule. Read-only for clients.
revoke all on public_profiles, leaderboard from public, anon, authenticated;
grant select on public_profiles, leaderboard to authenticated;

-- ───────────────────────── 4. functions callable through the Data API
revoke execute on function handle_new_user() from public, anon, authenticated; -- trigger only
revoke execute on function consume_ai_quota() from public, anon;
revoke execute on function update_my_profile(text, text) from public, anon;
grant execute on function consume_ai_quota() to authenticated, service_role;
grant execute on function update_my_profile(text, text) to authenticated, service_role;
-- is_admin / has_access / is_group_member / shares_group_with stay executable: RLS policies call them.

-- ───────────────────────── 5. storage policies: no uuid cast that can raise
-- `(storage.foldername(name))[1]::uuid` raises on a non-uuid folder if the planner evaluates it
-- before the bucket check. try_uuid returns null instead.
create or replace function try_uuid(t text) returns uuid
language plpgsql immutable set search_path = public as $$
begin
  return t::uuid;
exception when others then
  return null;
end $$;

drop policy if exists storage_avatars_read on storage.objects;
create policy storage_avatars_read on storage.objects for select using (
  bucket_id = 'avatars' and shares_group_with(try_uuid((storage.foldername(name))[1])));

drop policy if exists storage_wall_read on storage.objects;
create policy storage_wall_read on storage.objects for select using (
  bucket_id = 'wall' and has_access() and is_group_member(try_uuid((storage.foldername(name))[1])));

drop policy if exists storage_wall_insert on storage.objects;
create policy storage_wall_insert on storage.objects for insert with check (
  bucket_id = 'wall' and has_access() and is_group_member(try_uuid((storage.foldername(name))[1])));

-- ───────────────────────── 6. bucket limits (technical, not business rules)
-- Image buckets: images only, 10 MB. materials/inbody: 20 MB (same as the Server Actions body limit in
-- next.config.ts); file types stay open until OPEN_QUESTIONS G1/H1 are answered.
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['image/*']
  where id in ('avatars', 'wall', 'recipes', 'personas');
update storage.buckets set file_size_limit = 20971520
  where id in ('materials', 'inbody');

-- ───────────────────────── 7. realtime for the notifications badge
do $$ begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table notifications;
  end if;
end $$;
