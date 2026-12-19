-- DO EAT · group wall ("Mi grupo"): foods per post, reports, comment notifications. Safe to run more than once.
-- Decisions (2026-12-18): "qué comí" is picked from the official list of the chosen day; a post that breaks the
-- rules is blocked (server-side, lib/food/validate.ts); 1 photo per post; no likes; author and admin delete
-- (soft); members can report a post to the admin.

-- ───────────────────────── 1. foods picked in a post ("qué comí")
create table if not exists post_foods (
  post_id uuid not null references posts(id) on delete cascade,
  food_id uuid not null references foods(id),
  primary key (post_id, food_id)
);
alter table post_foods enable row level security;

drop policy if exists admin_all on post_foods;
create policy admin_all on post_foods for all using (is_admin()) with check (is_admin());
drop policy if exists member_post_foods_read on post_foods;
create policy member_post_foods_read on post_foods for select using (
  has_access() and exists (select 1 from posts p where p.id = post_id and is_group_member(p.group_id)));
drop policy if exists own_post_foods_insert on post_foods;
create policy own_post_foods_insert on post_foods for insert with check (
  has_access() and exists (select 1 from posts p where p.id = post_id and p.author_id = auth.uid()));

revoke all on post_foods from public, anon, authenticated;
grant select, insert on post_foods to authenticated;
grant all on post_foods to service_role;

-- ───────────────────────── 2. one photo per post
create unique index if not exists post_media_one_per_post on post_media(post_id);

-- ───────────────────────── 3. reports (member → admin)
create table if not exists post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  reporter_id uuid not null references profiles(id),
  reason text check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references profiles(id),
  unique (post_id, reporter_id)
);
create index if not exists post_reports_open_idx on post_reports(created_at desc) where resolved_at is null;
alter table post_reports enable row level security;

drop policy if exists admin_all on post_reports;
create policy admin_all on post_reports for all using (is_admin()) with check (is_admin());
drop policy if exists own_reports_read on post_reports;
create policy own_reports_read on post_reports for select using (reporter_id = auth.uid());
drop policy if exists member_reports_insert on post_reports;
create policy member_reports_insert on post_reports for insert with check (
  has_access() and reporter_id = auth.uid() and resolved_at is null and resolved_by is null
  and exists (select 1 from posts p where p.id = post_id and is_group_member(p.group_id) and p.author_id <> auth.uid()));

revoke all on post_reports from public, anon, authenticated;
grant select, insert, update on post_reports to authenticated; -- update: admin only (RLS)
grant all on post_reports to service_role;

-- ───────────────────────── 4. notification: someone commented on your post
create or replace function notify_post_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_author uuid; v_group uuid; v_name text;
begin
  select author_id, group_id into v_author, v_group from posts where id = new.post_id and deleted_at is null;
  if v_author is null or v_author = new.author_id then return new; end if;
  select coalesce(nullif(full_name, ''), 'Alguien') into v_name from profiles where id = new.author_id;
  insert into notifications (user_id, type, title, body, link)
  values (v_author, 'wall_comment',
          case when new.is_bot then 'Nueva retroalimentación en tu publicación' else coalesce(v_name, 'Alguien') || ' comentó tu publicación' end,
          left(new.body, 140), '/grupo?g=' || v_group || '#post-' || new.post_id);
  return new;
end $$;
revoke execute on function notify_post_comment() from public, anon, authenticated; -- trigger only

drop trigger if exists on_comment_notify on comments;
create trigger on_comment_notify after insert on comments for each row execute function notify_post_comment();

-- ───────────────────────── 5. notification: new post → every other member of the group (decision 2026-12-18)
create or replace function notify_new_post() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  select coalesce(nullif(full_name, ''), 'Alguien') into v_name from profiles where id = new.author_id;
  insert into notifications (user_id, type, title, body, link)
  select m.user_id, 'wall_post', coalesce(v_name, 'Alguien') || ' publicó en tu grupo',
         left(coalesce(new.body, new.ate_text, 'Nueva foto'), 140), '/grupo?g=' || new.group_id || '#post-' || new.id
  from group_members m join profiles p on p.id = m.user_id
  where m.group_id = new.group_id and m.user_id <> new.author_id and p.is_active;
  return new;
end $$;
revoke execute on function notify_new_post() from public, anon, authenticated; -- trigger only

drop trigger if exists on_post_notify on posts;
create trigger on_post_notify after insert on posts for each row execute function notify_new_post();
