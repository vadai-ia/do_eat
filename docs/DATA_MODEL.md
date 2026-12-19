# DO EAT — Data Model

> **Implemented** in `supabase/migrations/20261201000000_init.sql` (2026-12-01). Changes vs. the Phase 0 proposal, driven by the admin mock-up (all values editable, see OPEN_QUESTIONS §L):
> - `payments` table (Stripe + manual transfer/cash with `access_until`); `has_access()` also accepts a paid payment with `access_until >= today` or `profiles.manual_access_until`.
> - `plans`: `plan_type` nullable, `interval` (`one_time`/`month`), `amount_mxn`.
> - `groups`: `code`, `modality`, `coach`, `starts_on`, `capacity`, `min_to_confirm`, `enrollment_open`.
> - `sessions`: `modality`, `coach`, `recording_url`.
> - `app_settings`: `group_min_default`, `group_max_default`.
> - `levels`, `point_rules` tables; `rewards.unlock_level_id`; `challenges.goal`; `challenge_completions.progress`.
> - `persona_examples.status` (pending/approved/rejected): only approved examples reach the AI.
> - `profiles.email`, `profiles.phone`; users edit their own profile only via `update_my_profile()`.

> **Hardening** in `supabase/migrations/20261203000000_hardening.sql` (2026-12-03), no business rule changes:
> - Authors can read their own soft-deleted `posts`/`comments` (needed for the soft delete itself to pass RLS). **Wall queries must filter `deleted_at is null`.**
> - `consume_ai_quota()` returns `-1` when the limit is `0` or not configured.
> - Explicit privileges: `authenticated` gets select/insert/update/delete on tables (RLS filters), `anon` only `select` on `plans`, `service_role` all. Views `public_profiles` and `leaderboard` are **select-only**.
> - `handle_new_user()` is not callable by clients; `consume_ai_quota()` and `update_my_profile()` only by `authenticated`.
> - `try_uuid(text)` helper for storage policies (`avatars`, `wall`).
> - Bucket limits: `avatars`/`wall`/`recipes`/`personas` images only, 10 MB; `materials`/`inbody` 20 MB, any type (pending OQ G1/H1).
> - `notifications` added to the `supabase_realtime` publication.

Postgres on Supabase. All tables in `public`, **RLS enabled on every table**. `uuid` PKs (`gen_random_uuid()`), `timestamptz` timestamps (`created_at default now()`, `updated_at` via trigger). Items marked **(OQ-x)** depend on an open question.

## Enums
| Enum | Values |
|---|---|
| `user_role` | `admin`, `user` |
| `plan_type` | `GROUP`, `INDIVIDUAL` |
| `day_type` | `A`, `B` |
| `food_section` | `proteina`, `verduras`, `frutas`, `desayuno`, `colaciones`, `comida`, `cena`, `do`, `dont` |
| `subscription_status` | mirrors Stripe: `incomplete`, `incomplete_expired`, `trialing`, `active`, `past_due`, `canceled`, `unpaid`, `paused` |
| `recipe_source` | `admin`, `ai`, `community` |
| `recipe_kind` | `dulce`, `salado` |
| `content_status` | `draft`, `pending_review`, `published`, `rejected` |
| `ai_feature` | `persona_chat`, `recipe_request`, `menu_request`, `wall_bot`, `individual_menu` (which count toward the limit: OQ-F2) |

## Identity & access
### `profiles` (1:1 `auth.users`)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK → auth.users.id | |
| role | user_role | default `user`; only admin can change |
| full_name | text | Nombre |
| height_cm | numeric(5,1) | Estatura |
| birth_date / age | date / int | Edad — store birth date or raw age? (OQ-B3) |
| current_status | text | Status actual — free text or enum? (OQ-B2) |
| plan_type | plan_type | Plan |
| start_date | date | Fecha de arranque |
| review_date | date | Fecha de revisión |
| is_active | bool | default true. **Soft delete** = false |
| deactivated_at | timestamptz | |
| ai_daily_limit | int null | per-user override; null → `app_settings.ai_daily_limit_default` |
| avatar_path | text | Storage `avatars/` |
| timezone | text | default `America/Mexico_City` (OQ-F3) |

No `DELETE` policy on `profiles`, and `auth.users` deletion is blocked at app level.

### `app_settings` (single row)
`ai_daily_limit_default int`, `individual_menu_interval_days int default 14`, `bot_enabled bool`, `updated_by`, `updated_at`.

### Access helper functions (SQL, `security definer`, `stable`)
- `is_admin()` → `profiles.role = 'admin' and is_active`.
- `has_access()` → `is_admin()` OR (`is_active` AND subscription status ∈ allowed set). Allowed set (OQ-E3): proposed `active`, `trialing`, `past_due` within grace.
- `is_group_member(group_id)` → row exists in `group_members` for `auth.uid()`.

## Food list
### `foods`
| Column | Type | Notes |
|---|---|---|
| id | uuid | |
| day_type | day_type | |
| section | food_section | which line of FOOD_LIST it came from |
| name | text | **verbatim** item text |
| meal_hint | text null | the parenthetical on the line header, e.g. `Desayuno, Comida, Cena` / `Colaciones` (guide only) |
| sort_order | int | position within the line |
| is_active | bool | admin can disable instead of delete |
| unique | (day_type, section, name) | |

### `food_day_notes`
`day_type`, `text` (the verbatim "Observaciones" line), `sort_order`. Shown to users and injected into AI prompts.

### `food_rules` (machine-enforceable constraints, admin-editable)
| Column | Notes |
|---|---|
| day_type null | null = both days |
| kind | `forbidden_term` · `quantity_limit` · `group_exclusive` |
| term | normalized match string (lowercase, no accents), e.g. `salmon`, `mozzarella`, `panela`, `aguacate` |
| limit_text | e.g. `100gr`, `2 al día` |
| message_es | user-facing rejection reason |

Initial rows derived **only** from the prompt (no invented rules):
| day | kind | term | source |
|---|---|---|---|
| A | forbidden_term | salmón | "(No Salmón)" |
| B | forbidden_term | mozzarella, panela | Observaciones B |
| B | forbidden_term | carnitas, cochinita | "(No Carnitas, Ni Cochinita)" |
| A,B | forbidden_term | chipotle en lata | DON'TS / DO exception |
| B | forbidden_term | any Day A `frutas` item | "Nada de Fruta" (except `2 Limones al día`, OQ-A7) |
| A | forbidden_term | any cheese / fat | "no fat", "Cocinar sin grasa" |
| B | quantity_limit | queso → 100gr | Cena B / Observaciones B |
| B | quantity_limit | limones → 2 al día | DO B |
| A,B | forbidden_term | every DON'T item of that day | DON'TS lines |

### Food list seed parsing (proposal)
Each line is split on `", "` after the `:`; the text is kept verbatim. Ambiguous splits are listed in OPEN_QUESTIONS §A and **will not be seeded until answered**. A test (`seed.test.ts`) re-parses `docs/FOOD_LIST.md` and asserts the DB seed equals it item by item.

## Daily tracking
### `day_logs`
`user_id`, `date`, `day_type`, `is_repeat bool`, `unique(user_id, date)`. How A/B is assigned → OQ-B1.

## Groups & social
| Table | Key columns |
|---|---|
| `groups` | name, description, cover_path, is_active, created_by |
| `group_members` | group_id, user_id, joined_at, PK(group_id, user_id) |
| `sessions` | group_id (null = all/individual? OQ-C2), title, description, starts_at, ends_at, location_or_url |
| `posts` | group_id, author_id, body, ate_text ("qué comí"), day_type, deleted_at (author soft-hide) |
| `post_media` | post_id (unique: 1 photo per post), storage_path (bucket `wall`, path `{group_id}/{post_id}.{ext}`) |
| `post_foods` | post_id, food_id: the foods picked in "qué comí" (all from the post's day; checked by `lib/food/validate.ts`) |
| `post_reports` | post_id, reporter_id, reason, resolved_at, resolved_by (unique per post + reporter) |
| `comments` | post_id, author_id null, is_bot bool, body, deleted_at |
| `post_reactions` | post_id, user_id (only if wanted, OQ-C4) |

Presence = Supabase Realtime Presence on channel `group:{id}` (no table). Wall realtime = Postgres Changes on `posts`/`comments` filtered by `group_id` (RLS-respecting).

## Recipes & menus
| Table | Key columns |
|---|---|
| `recipes` | title, day_type, kind, description, steps jsonb, image_path, source, author_id, status, validation jsonb (validator output), created_by |
| `recipe_ingredients` | recipe_id, food_id → foods, quantity_text. **Ingredients must reference `foods`** — this is what makes validation deterministic |
| `recipe_favorites` | user_id, recipe_id, PK |
| `menus` | user_id, period_start, period_end, status (`draft`/`published`), generated_by (`ai`/`admin`), reviewed_by, published_at |
| `menu_items` | menu_id, date or day_index, day_type, meal_slot (guide), recipe_id null, food_ids uuid[], notes |

## AI
| Table | Key columns |
|---|---|
| `personas` | slug (`rudy`,`vero`), display_name, avatar_path, base_prompt, is_active. Clients read the view `persona_public` (id, slug, display_name, avatar_path) |
| `ai_prompts` | key (`recipe`), prompt — admin-editable instructions for AI features other than personas; admin + service role only |
| `persona_examples` | persona_id, title, content (conversation text), image_path (screenshot), is_active, sort_order |
| `chat_threads` | user_id, persona_id |
| `chat_messages` | thread_id, role (`user`/`assistant`), content, validation jsonb, rejected bool |
| `ai_usage_daily` | user_id, usage_date (local TZ), count, PK(user_id, usage_date). Incremented atomically by an RPC `consume_ai_quota()` that checks the limit in the same statement |
| `ai_requests` | user_id, feature, model, input_tokens, output_tokens, status, created_at (audit/cost) |

### AI validation design
1. The model gets only the allowed foods of the requested day (from `foods`) plus `food_day_notes`, and must answer **structured JSON** whose ingredients are `food_id`s from that list.
2. Server-side `validateRecipe(dayType, output)` (pure TS, unit-tested):
   - every ingredient id ∈ foods(day, active, section ≠ `dont`);
   - free text (title, steps, notes) scanned against `food_rules` forbidden terms + all `dont` items + the other day's exclusive items (e.g. fruit names on B, salmón on A);
   - carb+fat mix: Day A output may not contain any B-only fat/cheese item; Day B may not contain any fruit;
   - quantity limits (queso 100gr, limones 2).
3. On failure: one automatic retry with the rejection reasons; if it fails again, the user sees a Spanish error and nothing is saved. Free-chat (persona) answers that mention foods go through the same text scanner.

## Community
| Table | Key columns |
|---|---|
| `challenges` | title, description, week_start, week_end, points, is_active |
| `challenge_completions` | challenge_id, user_id, evidence_text, evidence_path, status (`pending`/`approved`/`rejected`), reviewed_by (OQ-D2) |
| `points_ledger` | user_id, delta, reason, ref_table, ref_id, created_at. Balance = sum. Insert only via server/admin |
| `rewards` | title, description, image_path, points_cost or threshold (OQ-D3), stock, is_active |
| `reward_redemptions` | reward_id, user_id, status |
| view `leaderboard` | user_id, display name, total points, rank (security-invoker; shows only name/avatar/points) |

## Materials
`materials`: title, description, file_path (bucket `materials`, private, signed URLs), audience (`all` / `plan` / `group`, OQ-G1), plan_type null, group_id null, is_published.

## Progress
`inbody_entries`: user_id, measured_at, weight_kg, body_fat_pct, (other InBody metrics, OQ-H1), source_file_path (bucket `inbody`, private), interpretation (admin text), created_by. Home reads the latest row.

`weight_logs`: user_id, logged_at, weight_kg (20–400). Weight the client logs at home (O3); no limit per day; the client can delete their own rows. Charted together with InBody weight, marked by source.

`shopping_recipes` (user_id, recipe_id) and `shopping_checks` (user_id, food_id): the client's shopping list. The list is computed: distinct foods of the picked recipes' ingredients, grouped by section, no quantity sums.

`guide_sections`: slug, sort_order, title, body (plain text, "- " lines = bullets), is_published. The in-app user guide (Más → Cómo usar DO EAT); admin-editable; seeded once, never overwritten by migrations.

`polls` (group_id, question, closes_at, is_closed), `poll_options` (poll_id, label, sort_order), `poll_votes` (poll_id, user_id, option_id; PK poll+user): group polls (O4). A new poll notifies the group. Results never change the food list.

`providers`: kind (`cocina`/`ejercicio`), name, description, phone, website, instagram, city, discount_text, logo_path (bucket `providers`), is_active, sort_order (O8).

## Notifications
`notifications`: user_id, type, title, body, link, read_at. Created by triggers/server (new post in group, bot reply, new menu, upcoming session). Delivery channel → OQ-I1.

## Payments
| Table | Key columns |
|---|---|
| `plans` | code (`GROUP`/`INDIVIDUAL`), name, stripe_price_id, interval, amount_mxn (display only), is_active |
| `subscriptions` | user_id, stripe_customer_id, stripe_subscription_id unique, plan_id, status, current_period_end, cancel_at_period_end, updated_at |
| `stripe_events` | id (Stripe event id) PK, type, processed_at — idempotency |

Webhooks handled: `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.paid`, `invoice.payment_failed`. Writes use the service-role client only inside the webhook route.

## Storage buckets
| Bucket | Public | Access |
|---|---|---|
| `avatars` | no | owner write; members of shared groups + admin read |
| `wall` | no | group members read/write own; admin all |
| `recipes` | no | read for `has_access()`; write admin (and community author, OQ-D4) |
| `materials` | no | read per audience; write admin |
| `inbody` | no | owner read; admin all |
| `personas` | no | admin only (screenshots never exposed to users) |
