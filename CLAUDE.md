# DO EAT — Claude instructions

@AGENTS.md

Nutrition-method platform (A/B days, AI recipes from an official food list, InBody progress, groups, community). Full spec: `docs/SPEC.md`.

## Golden rules
1. **Carbs and fats never combine.** Day A = fruit + lean protein, no fat. Day B = fat + protein, no fruit.
2. **Only foods in `docs/FOOD_LIST.md`.** Never add, remove, rename, or invent foods. Seed it verbatim (Spanish).
3. **Never invent business rules.** If something is unclear → add it to `docs/OPEN_QUESTIONS.md` and ask.

## Stack
- Next.js 16.4.x App Router, React 19, TypeScript, Tailwind 4. **Read `node_modules/next/dist/docs/` before writing Next code** (APIs differ from training data).
- Session refresh in `src/proxy.ts` (not `middleware.ts`). Proxy is not authorization.
- Supabase (Postgres, Auth, Storage, Realtime) via `@supabase/ssr`. RLS on **every** table.
- Stripe subscriptions + webhooks → `subscriptions` table drives access.
- AI is server-only. Every AI output goes through `lib/food/validate.ts` before it is shown or saved.

## Hard constraints
- Users only see their own data and their groups' data. Admin sees all.
- Users are never hard-deleted (`profiles.is_active = false`).
- AI daily question limit per user (admin-configurable), enforced in DB.
- UI in Spanish (Mexico), mobile-first. Code and docs in English.
- Secrets only in env vars; document every new var in `.env.example`.

## Workflow
- Tasks: `TASKS.md` (GSD). Check off only after verification.
- Errors & fixes: log in `ERRORES.md`; read it before starting a task.
- Data model: `docs/DATA_MODEL.md` · Permissions: `docs/PERMISSIONS.md` · Questions: `docs/OPEN_QUESTIONS.md`.
- Do not modify `AGENTS.md`.
- Before marking a phase done: `npm run build` and `npm run lint` with zero errors.
