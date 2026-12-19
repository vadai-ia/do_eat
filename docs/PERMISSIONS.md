# DO EAT — Role / Permission Matrix (Phase 0 proposal)

Legend: **C** create · **R** read · **U** update · **D** delete · `—` none · *own* = `user_id = auth.uid()` · *grp* = member of the row's group · *acc* = `has_access()` (active + valid subscription).
Every user policy also requires `has_access()`; an inactive or unpaid user gets nothing beyond their own `profiles` row (to show "reactivate" screens) and their `subscriptions` row.
Hard deletes: **never** on `profiles`/`auth.users`. Other admin deletes are listed explicitly.

| Resource | Admin | User (client) | RLS predicate for user |
|---|---|---|---|
| profiles | CRU (deactivate, no D) | R/U own (only `full_name`, `avatar_path`; role/plan/dates/limits locked) ; R name+avatar of grp members | `id = auth.uid()` or shares a group (via view `public_profiles`) |
| app_settings | RU | R (only non-sensitive fields via RPC) | — |
| foods / food_day_notes | CRUD (D = deactivate preferred) | R active | `is_active and acc` |
| food_rules | CRUD | — (used server-side) | — |
| day_logs | R all | CRU own | own |
| groups | CRUD | R grp | `is_group_member(id)` |
| group_members | CRUD | R grp | `is_group_member(group_id)` |
| sessions | CRUD | R grp | `is_group_member(group_id)` |
| posts | R/U/D all (moderation) | C/R grp, U/D own (soft) | grp; insert requires `author_id = auth.uid()` |
| post_media | R/D all | C own post, R grp | via parent post |
| comments | R/D all; C as bot (server) | C/R grp, U/D own | via parent post; `is_bot` only settable by service role |
| post_foods | CRUD | C own post, R grp | via parent post |
| post_reports | CRUD (resolve) | C on a group post that is not theirs, R own | `reporter_id = auth.uid()`; resolving is admin only |
| recipes | CRUD | R published; C community (status `pending_review`, OQ-D4); R own AI recipes | `status='published' or author_id = auth.uid()` |
| recipe_ingredients | CRUD | R via parent | via parent |
| recipe_favorites | R | CRD own | own |
| menus / menu_items | CRUD | R own published | `user_id = auth.uid() and status='published'` |
| personas | CRUD | R `display_name`, `avatar` only | via view `persona_public` (no direct table access; 2026-12-09) |
| ai_prompts | CRUD | — (server-only) | — |
| persona_examples | CRUD | — (server-only) | — |
| chat_threads / chat_messages | R all (support/audit, OQ-F5) | CR own | own (messages via thread) |
| ai_usage_daily | RU (reset) | R own | own; writes only via `consume_ai_quota()` |
| ai_requests | R | — | — |
| challenges | CRUD | R active | `is_active and acc` |
| challenge_completions | RU (approve) | C/R own | own |
| points_ledger | CR (no U/D; corrections are negative rows) | R own | own |
| leaderboard (view) | R | R | name, avatar, points only |
| rewards | CRUD | R active | `is_active` |
| reward_redemptions | RU | C/R own | own |
| materials | CRUD | R published & in audience | audience predicate |
| inbody_entries | CRUD | R own | own |
| weight_logs | CRUD | C/R/D own (self-logged weight) | `user_id = auth.uid() and has_access()` |
| shopping_recipes / shopping_checks | CRUD | C/R/D own | `user_id = auth.uid() and has_access()` |
| guide_sections | CRUD | R published | `is_published and has_access()` |
| polls / poll_options | CRUD | R grp | `is_group_member(group_id)` |
| poll_votes | CRUD | R grp; C/U/D own while the poll is open | own + `poll_is_open()` + option belongs to the poll |
| providers | CRUD | R active | `is_active and has_access()`; logos in private bucket `providers` |
| notifications | C | R/U own (mark read) | own |
| plans | CRUD | R active | `is_active` |
| subscriptions | R (U only via Stripe sync) | R own | own; writes only from webhook (service role) |
| stripe_events | R | — | — |

## Table privileges (2026-12-03, `20261203000000_hardening.sql`)
RLS decides which rows; privileges decide which roles reach the table at all.

| Role | Privileges |
|---|---|
| `anon` | `select` on `plans` only (pricing page) |
| `authenticated` | select/insert/update/delete on tables (filtered by RLS); **select only** on views `public_profiles`, `leaderboard` |
| `service_role` | all (server only: webhooks, cron, admin tasks) |

- The two views run with owner rights and must never get write privileges: `public_profiles` is auto-updatable, so a write would skip RLS on `profiles` (change `is_active`, hard delete).
- Soft-deleted `posts`/`comments` stay readable by their author only; everyone else stops seeing them. Wall queries filter `deleted_at is null`.
- RPC: `consume_ai_quota()`, `update_my_profile()` → `authenticated`. `handle_new_user()` → nobody (trigger).

## Route access
| Route group | Who | Gate |
|---|---|---|
| `/(public)` login, signup, pricing, legal | anyone | — |
| `/(app)/*` user modules | user or admin | `has_access()`; else redirect `/suscripcion` |
| `/(admin)/*` | admin | `is_admin()`; else 404 |
| `/api/stripe/webhook` | Stripe | signature check |
| `/api/cron/*` | scheduler | `CRON_SECRET` |

`proxy.ts` only refreshes the Supabase session and does optimistic redirects (per Next 16 docs, Proxy is not an authorization layer). Real authorization = RLS + server-side checks in Server Components / Server Actions / Route Handlers.

## RLS test plan
SQL tests (pgTAP or a Vitest suite using two signed-in clients) for: admin vs user vs inactive user vs unpaid user vs user from another group, on every table above.
