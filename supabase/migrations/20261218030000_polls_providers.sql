-- DO EAT · group polls (food voting, OPEN_QUESTIONS O4) + providers directory (O8). Safe to run more than once.
-- Decisions (2026-12-18): the admin creates polls per group and members vote (one vote each, can change it while
-- the poll is open). Winning a poll never adds anything to the official food list: the admin decides afterwards.
-- Providers: kitchen and exercise, with contact, city, DO EAT discount and logo; admin-managed, read-only for clients.

-- ───────────────────────── 1. polls
create table if not exists polls (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 200),
  closes_at timestamptz,                    -- null = open until the admin closes it
  is_closed boolean not null default false,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists polls_group_idx on polls(group_id, created_at desc);

create table if not exists poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references polls(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  sort_order int not null default 0
);
create index if not exists poll_options_poll_idx on poll_options(poll_id, sort_order);

create table if not exists poll_votes (
  poll_id uuid not null references polls(id) on delete cascade,
  user_id uuid not null references profiles(id),
  option_id uuid not null references poll_options(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

create or replace function poll_is_open(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from polls where id = pid and not is_closed and (closes_at is null or closes_at > now()));
$$;

alter table polls enable row level security;
alter table poll_options enable row level security;
alter table poll_votes enable row level security;

drop policy if exists admin_all on polls;
create policy admin_all on polls for all using (is_admin()) with check (is_admin());
drop policy if exists member_polls_read on polls;
create policy member_polls_read on polls for select using (has_access() and is_group_member(group_id));

drop policy if exists admin_all on poll_options;
create policy admin_all on poll_options for all using (is_admin()) with check (is_admin());
drop policy if exists member_options_read on poll_options;
create policy member_options_read on poll_options for select using (
  has_access() and exists (select 1 from polls p where p.id = poll_id and is_group_member(p.group_id)));

drop policy if exists admin_all on poll_votes;
create policy admin_all on poll_votes for all using (is_admin()) with check (is_admin());
drop policy if exists member_votes_read on poll_votes;
create policy member_votes_read on poll_votes for select using (
  has_access() and exists (select 1 from polls p where p.id = poll_id and is_group_member(p.group_id)));
drop policy if exists own_vote_insert on poll_votes;
create policy own_vote_insert on poll_votes for insert with check (
  user_id = auth.uid() and has_access() and poll_is_open(poll_id)
  and exists (select 1 from polls p where p.id = poll_id and is_group_member(p.group_id))
  and exists (select 1 from poll_options o where o.id = option_id and o.poll_id = poll_votes.poll_id));
drop policy if exists own_vote_update on poll_votes;
create policy own_vote_update on poll_votes for update
  using (user_id = auth.uid() and has_access() and poll_is_open(poll_id))
  with check (user_id = auth.uid() and poll_is_open(poll_id)
    and exists (select 1 from poll_options o where o.id = option_id and o.poll_id = poll_votes.poll_id));
drop policy if exists own_vote_delete on poll_votes;
create policy own_vote_delete on poll_votes for delete using (user_id = auth.uid() and has_access() and poll_is_open(poll_id));

revoke all on polls, poll_options, poll_votes from public, anon, authenticated;
grant select, insert, update, delete on polls, poll_options, poll_votes to authenticated; -- RLS decides
grant all on polls, poll_options, poll_votes to service_role;

-- New poll → every active member of the group.
create or replace function notify_new_poll() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, type, title, body, link)
  select m.user_id, 'poll', 'Nueva encuesta en tu grupo', left(new.question, 140), '/grupo?g=' || new.group_id || '#encuestas'
  from group_members m join profiles p on p.id = m.user_id
  where m.group_id = new.group_id and p.is_active;
  return new;
end $$;
revoke execute on function notify_new_poll() from public, anon, authenticated; -- trigger only
drop trigger if exists on_poll_notify on polls;
create trigger on_poll_notify after insert on polls for each row execute function notify_new_poll();

-- ───────────────────────── 2. providers directory
create table if not exists providers (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('cocina', 'ejercicio')),
  name text not null,
  description text,
  phone text,          -- WhatsApp / teléfono
  website text,
  instagram text,
  city text,
  discount_text text,  -- e.g. "10% con el código DOEAT"
  logo_path text,      -- bucket `providers`
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table providers enable row level security;
drop policy if exists admin_all on providers;
create policy admin_all on providers for all using (is_admin()) with check (is_admin());
drop policy if exists read_providers on providers;
create policy read_providers on providers for select using (is_active and has_access());
revoke all on providers from public, anon, authenticated;
grant select, insert, update, delete on providers to authenticated; -- RLS: clients read active only
grant all on providers to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('providers', 'providers', false, 10485760, array['image/*'])
on conflict (id) do nothing;
drop policy if exists storage_providers_read on storage.objects;
create policy storage_providers_read on storage.objects for select using (bucket_id = 'providers' and has_access());
