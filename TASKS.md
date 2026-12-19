# DO EAT — Tasks (GSD)

Rule: one task = one verifiable outcome. Check it off only when it is verified. ⛔ = blocked by an open question (see `docs/OPEN_QUESTIONS.md`).

## Phase 0 — Definition (STOP for approval)
- [x] 0.1 Create `docs/FOOD_LIST.md` (verbatim)
- [x] 0.2 Create `docs/SPEC.md`
- [x] 0.3 Create `CLAUDE.md`, `TASKS.md`, `ERRORES.md`; leave `AGENTS.md` untouched
- [x] 0.4 Data model → `docs/DATA_MODEL.md`
- [x] 0.5 Role/permission matrix → `docs/PERMISSIONS.md`
- [x] 0.6 Open questions → `docs/OPEN_QUESTIONS.md`
- [x] 0.7 `.env.example` with every variable documented
- [ ] 0.8 **Client approval of Phase 0 + answers to the ⛔ questions** (admin panel built on request before approval, 2026-12-01)

## Phase 1 — Foundations
- [ ] 1.1 `git init`, first commit (K3)
- [ ] 1.2 Read Next 16 docs (proxy, auth, server actions, caching); note gotchas in ERRORES.md
- [x] 1.3 Supabase clients: `lib/supabase/{server,client,admin}.ts` with `@supabase/ssr`
- [x] 1.4 `src/proxy.ts`: session refresh + optimistic redirects
- [x] 1.5 Env validation (zod) at boot; fail fast on missing vars
- [x] 1.6 Theme from the admin mock-up (forest green + sage), es-MX, admin shell (sidebar + mobile drawer)
- [~] 1.6b Client app shell: bottom nav Inicio, Mi grupo, Ask Rudy/Vero, Recetas, Más (Más = Comunidad y retos, Materiales, Mi progreso). See SPEC §5. Built 2026-12-07 in `src/app/(app)/` (read-only screens + favorites; wall posting, chat and day picker pending 7.x/6.1/B1). Build OK; pending click-through with `supabase/scripts/create_test_client.sql`
- [~] 1.7 Vitest + Playwright set up; `npm run build && npm run lint` clean — unit tests run on `node --test` (30 tests, no Vitest needed so far) + `npm run test:db`. Playwright pending: which Supabase it runs against
- [ ] 1.8 Supabase CLI local stack + migrations folder

## Phase 2 — Database, RLS, seed
- [x] 2.1 Migration: enums, all tables in DATA_MODEL.md, `updated_at` triggers
- [x] 2.2 Helper functions `is_admin()`, `has_access()`, `is_group_member()`
- [x] 2.3 RLS policies per PERMISSIONS.md (every table)
- [x] 2.4 Storage buckets + policies
- [x] 2.5 Food-list seed generated from `docs/FOOD_LIST.md` by script (`npm run seed:foods`). Split is mechanical, pending ⛔(A)
- [x] 2.6 Test: seed equals FOOD_LIST.md item by item (0 additions/omissions)
- [~] 2.7 RLS tests: admin / user / other-group user / inactive / unpaid — `npm run test:db` (2026-12-18): throwaway Postgres, all migrations (re-run twice), seeds, `rls_smoke.sql`; 58 checks asserted automatically. Pending: an unpaid user (expired access) case
- [x] 2.9 Hardening migration `20261203000000_hardening.sql`: soft-delete RLS, quota limit 0, explicit grants, read-only views, storage uuid cast, bucket limits, notifications realtime (verified with `rls_smoke.sql` on local Postgres 16, 2026-12-03)
- [ ] 2.8 Generate TS types from DB

## Phase 3 — Auth, access, payments
- [~] 3.1 Login / sign-up / recovery (J4) — 2026-12-17: email+password login with role routing (admin → /admin, user → /inicio, inactive → /sin-acceso), /recuperar, /auth/confirm, /nueva-contrasena (invites too), `create_admin.sql`, setup in `docs/SUPABASE_SETUP.md`. No public sign-up screen (E2). Build, lint, unit tests OK; redirects smoke-tested. Pending: sign-in with a real admin and client, and a real reset email
- [x] 3.2 Profile bootstrap trigger on `auth.users` insert (`handle_new_user` in init migration; exercised by `rls_smoke.sql`)
- [ ] 3.3 Access gate (`has_access`) in `(app)` layout + `/suscripcion` page
- [ ] 3.4 ⛔(E) Stripe products/prices; `plans` rows
- [ ] 3.5 Checkout Session + Customer Portal
- [ ] 3.6 Webhook route: signature check, idempotency via `stripe_events`, sync `subscriptions`
- [ ] 3.7 Test with Stripe CLI: checkout, renewal, cancellation, failed payment → access changes
- [ ] 3.8 Session stability: no unexpected logouts (token refresh in proxy, Server Components never write cookies)

## Phase 4 — Admin core
- [x] 4.1 Admin layout + guard
- [x] 4.2 Users: list/search, activate/deactivate (no hard delete), role
- [x] 4.3 Client profile editor, InBody capture, points adjustment, soft deactivate (B2/B3 still open: Nombre, Estatura, Edad, Status, Plan, Fechas, AI limit)
- [x] 4.4 Food list editor (CRUD, deactivate, reorder) + rules editor
- [x] 4.5 App settings (default AI limit, bot on/off)
- [ ] 4.6 Test: deactivated user loses access immediately, data kept (verified at DB level in RLS smoke test; E2E pending)

## Admin panel (built 2026-12-01 from the mock-up)
- [x] A.1 Panel: KPIs, upcoming sessions, pending payments, income chart, AI usage, InBody, open groups
- [x] A.2 Agenda y sesiones (CRUD)
- [x] A.3 Grupos: CRUD, members, enrollment, min/max from settings
- [x] A.4 Clientes: invite, profile, InBody + interpretation, points, activate/deactivate
- [x] A.5 Pagos y planes: manual payments (pending L3/E4), confirm/reject, plans editor
- [x] A.6 Contenido: recipes (ingredients only from the list, validated on publish), community review, challenges, rewards, materials upload
- [x] A.7 Lista de alimentos: edit/activate/add per day and section, Observaciones, validation rules
- [x] A.8 Ask Rudy · Ask Vero: personas, examples (text + screenshot) with approval
- [x] A.9 Ajustes: AI limit, menu interval, group min/max, bot, levels, points per action
- [x] A.11 Admin menu restructured to 7 items (SPEC §6): Generaciones + Clientes tab, Agente de IA + Lista de alimentos tab, Ajustes as gear icon, Cupos tab in Agenda, WhatsApp placeholder
- [x] A.12 Create/edit forms open in modals (`components/modal.tsx`); food list saves on checkbox click / name blur
- [ ] A.13 ⛔(N) WhatsApp module (Whaapy)
- [ ] A.10 Run against a real Supabase project and click through every screen (needs J3)

## Phase 5 — Food validation engine (core)
- [x] 5.1 `lib/food/normalize.ts` (lowercase, strip accents, plural tolerance)
- [x] 5.2 `lib/food/validate.ts` per DATA_MODEL "AI validation design"
- [~] 5.3 Unit tests (`npm test`: Salmón on A, fruit on B, Aguacate, carb+fat, mozzarella/panela, carnitas/cochinita pass; cheese 100gr and 2 limones need quantity checks in the validator, ⛔ A4 per day or per meal): rejects Salmón on A, fruit on B, Aguacate, carb+fat mix, mozzarella, panela, cheese > 100gr, > 2 limones, carnitas/cochinita
- [x] 5.4 Unit tests: accepts valid A and valid B recipes

## Phase 6 — AI infrastructure
- [~] 6.1 AI client module (server-only), structured-output schemas — built 2026-12-09 (`src/lib/ai/`); pending a real API key test
- [~] 6.2 `consume_ai_quota()` RPC + `ai_usage_daily`; reset at local midnight (F3) — built and used by chat + recipes; limit 0 tested in `rls_smoke.sql`; next-day reset not tested yet (6.3)
- [x] 6.3 Tests: limit blocks at N+1, resets next day, per-user override works (`rls_smoke.sql`, run by `npm run test:db`, 2026-12-18)
- [~] 6.4 Generate → validate → retry once → reject pipeline, logged in `ai_requests` — built 2026-12-09 (chat + recipes); pending a real API key test

## Phase 7 — Home / Today & My Progress
- [ ] 7.1 ⛔(B1) Day type selector/logic + repeat day
- [ ] 7.2 Today: date, A/B badge, upcoming sessions, weight & %fat, points, today's recipes, challenges, group notifications
- [x] 7.3 ⛔(H1) Admin InBody capture + interpretation (+ file upload)
- [ ] 7.4 My Progress: history list + charts
- [ ] 7.5 Test: InBody entry appears on Home and My Progress

## Phase 8 — Recipes
- [ ] 8.1 Admin recipe CRUD (ingredients from `foods` only, validated on save)
- [ ] 8.2 Recipes Day A / Day B / Favorites
- [~] 8.3 "Tengo estos ingredientes": sweet/savory recipe or menu from today's allowed foods (AI + validator + quota) — recipe built 2026-12-09 at `/recetas/ia` (not saved; menu not built); pending a real API key test

## Phase 9 — My Group (realtime)
- [ ] 9.1 Admin groups, members, sessions
- [~] 9.2 Wall: posts with photos + "qué comí", comments — Postgres Changes realtime. Built 2026-12-18 (`grupo/actions.ts`, `grupo/wall.tsx`, migration `20261218000000_wall.sql`): foods picked from the day's list, post blocked if it breaks the rules, 1 photo, author/admin soft delete, reports, admin tab Contenido → Muro. RLS covered in `rls_smoke.sql`. Pending: click-through on real Supabase
- [~] 9.3 Presence (online members) — built 2026-12-18 in `LiveMembers`; pending two-browser check (9.6)
- [ ] 9.4 ⛔(C3) AI bot feedback on posts
- [~] 9.5 Notifications on new posts/comments/bot replies — comment/bot reply on your post → notification (trigger). new post → every other active member (trigger)
- [ ] 9.6 E2E: two browsers see posts/comments/presence live

## Phase 10 — Ask Rudy & Vero
- [x] 10.1 Admin personas + examples (text + screenshots) (F4) — 2026-12-09: fixed stale form values when switching persona; full prompt preview; recipe prompt tab; conversations tab
- [~] 10.2 Chat UI with persona switch; prompt built from active examples — built 2026-12-09; pending a real API key test
- [~] 10.3 Output text scanned by validator; quota enforced — built 2026-12-09 (`validateAnswer`, unit-tested); pending a real API key test
- [ ] 10.4 Test: switching persona changes tone; editing examples changes answers

## Phase 11 — Community
- [ ] 11.1 ⛔(D) Weekly challenges + completions
- [ ] 11.2 Points ledger + leaderboard view
- [ ] 11.3 Rewards + redemptions
- [ ] 11.4 Community recipes (submit → moderate → publish)

## Phase 12 — Materials
- [ ] 12.1 Admin upload PDFs/guides; signed URLs; audience (G1)

## Phase 13 — Individual menus
- [ ] 13.1 ⛔(F6) Menu generator (14 days) using validator
- [ ] 13.2 Scheduler (Vercel Cron → `/api/cron/menus`, `CRON_SECRET`) every day: users whose last menu is ≥ 14 days old
- [ ] 13.3 Admin review/publish flow + client "Mi menú" view + notification
- [ ] 13.4 Test: individual client gets a new menu every 2 weeks; group clients don't

## Phase 14 — QA & deploy
- [ ] 14.1 Run full VERIFICATION CHECKLIST (SPEC §10)
- [ ] 14.2 Accessibility + mobile pass (360px)
- [ ] 14.3 Legal pages (J2)
- [ ] 14.4 Deploy (J3): env vars, Stripe live webhook, Supabase prod migrations
- [ ] 14.5 `npm run build` + `npm run lint` with zero errors; tag release

## Phase 15 — Client requests from the 2026-12-09 demo (not approved scope yet; see OPEN_QUESTIONS §O)
- [ ] 15.1 Group-first onboarding: every client starts in a group; can switch to Individual later (O1)
- [ ] 15.2 ⛔(O2) Individual plan: client picks preferred foods from an extended list; AI weekly menu (monthly subscription)
- [~] 15.3 Progress: InBody upload (exists, admin side) + client self-logged weight, fully virtual (O3) — built 2026-12-18: `weight_logs` (migration `20261218010000_weight_logs.sql`), form + list in Mi progreso, combined chart (client and admin). RLS in `rls_smoke.sql`. Pending: click-through on real Supabase
- [~] 15.4 Food voting: admin creates food options, members vote (O4 ✅) — built 2026-12-18 as group polls: admin creates them in Generaciones → grupo → Encuestas (notifies members), members vote in Mi grupo. Migration `20261218030000_polls_providers.sql`; RLS in `rls_smoke.sql`. Pending: click-through, client confirms scope
- [~] 15.5 User manual / onboarding guide (in-app + PDF in Materiales) so clients arrive at their session already knowing the app — built 2026-12-18: `guide_sections` (seeded first draft), Más → Cómo usar DO EAT (`/mas/guia`, prints to PDF), admin editor in Contenido → Manual de uso. Pending: Rudy/Vero review the text; upload the PDF to Materiales
- [ ] 15.6 ⛔(O5 prices) Plans of 6, 9 and 12 weeks wired to Stripe (replaces mock-up plans)
- [ ] 15.7 ⛔(J2 lawyer) Privacy notice stating health data is never resold or shared (O6 ✅) + `consents` table (M1)
- [ ] 15.8 AI product review, typed data only for now (ingredients, protein, calories) → verdict yes/no per method + totals (O7 ✅; criteria open)
- [~] 15.9 Providers directory: kitchen and exercise (O8) — built 2026-12-18: admin Contenido → Proveedores, client Más → Proveedores (`/mas/proveedores`, filter by type and city). Pending: click-through
- [~] 15.10 Shopping list per person from their menu/recipes — built 2026-12-18 from recipes the client picks (`/recetas/super`, cart button on each recipe; ingredients without repeats, by section, checkboxes; no quantity sums). From the individual menu: after 13.x/15.2
- [ ] 15.11 Supermarket helper: min/max budget → recommendations, no price catalog; web search optional (O9)
- [ ] 15.12 Gamification + affiliate program: 20% off as provisional admin-editable value (O10)
- [ ] 15.13 ⛔(O11) WhatsApp via Twilio number (replaces Whaapy in A.13 / N1?)
