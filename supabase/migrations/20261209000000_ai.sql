-- DO EAT · AI (Ask Rudy/Vero + recipe generator). Safe to run more than once.

-- ───────────────────────── 1. personas: clients see name/avatar only
-- Before, `read_personas` let any client select every column, including `base_prompt`
-- (the private instructions). PERMISSIONS.md says clients only get name + avatar, via a view.
drop policy if exists read_personas on personas;

create or replace view persona_public with (security_invoker = false) as
  select id, slug, display_name, avatar_path
  from personas
  where is_active and has_access();

revoke all on persona_public from public, anon, authenticated;
grant select on persona_public to authenticated;

-- ───────────────────────── 2. private, admin-editable prompts for AI features
-- Not in app_settings: every signed-in user can read that table (policy read_settings).
create table if not exists ai_prompts (
  key text primary key check (key in ('recipe')),
  prompt text not null default '',
  updated_at timestamptz not null default now()
);
alter table ai_prompts enable row level security;
drop policy if exists admin_all on ai_prompts;
create policy admin_all on ai_prompts for all using (is_admin()) with check (is_admin());
revoke all on ai_prompts from public, anon, authenticated;
grant select, insert, update, delete on ai_prompts to authenticated; -- RLS: admin only
grant all on ai_prompts to service_role;
insert into ai_prompts (key) values ('recipe') on conflict (key) do nothing;

-- ───────────────────────── 3. chat lookups
create index if not exists chat_threads_user_persona_idx on chat_threads(user_id, persona_id);
create index if not exists chat_messages_thread_idx on chat_messages(thread_id, created_at);
create index if not exists ai_requests_user_idx on ai_requests(user_id, created_at);
