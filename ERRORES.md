# ERRORES — Errors found and how they were fixed

Read this before starting any task. Add an entry every time something breaks or a wrong assumption is caught.

Format:
```
## YYYY-MM-DD — short title
- Symptom:
- Cause:
- Fix:
- Prevention:
```

## 2026-12-01 — Version drift vs. prompt
- Symptom: the prompt asks for React 19.2; `create-next-app` installed react 19.3.0 with next 16.4.6.
- Cause: the scaffold pulls the latest compatible React.
- Fix: none yet. Logged as OPEN_QUESTIONS K1.
- Prevention: check `package.json` against the constraints at the start of each phase.

## 2026-12-01 — Next 16: middleware renamed to Proxy
- Note (not an error yet): Next 16 uses `proxy.ts` (export `proxy` or default) instead of `middleware.ts`. Per the bundled docs, Proxy is for optimistic checks only, not full authorization.
- Prevention: never create `middleware.ts`; do authorization in RLS and in server code.

## 2026-12-01 — Build failed: env check ran during prerender
- Symptom: `next build` failed with "Faltan variables de Supabase" on /admin pages.
- Cause: with `cacheComponents`, Next prerenders until it hits request data. `publicEnv()` ran before `cookies()`, so it threw during prerender.
- Fix: in `lib/supabase/server.ts`, call `await cookies()` first.
- Prevention: in server helpers, access request data (cookies/headers) before any code that can throw at build time.

## 2026-12-01 — Build failed: usePathname outside Suspense
- Symptom: "encountered URL data `usePathname()` in a Client Component outside of `<Suspense>`".
- Cause: Cache Components treats the pathname as request data.
- Fix: the nav renders a plain list as the Suspense fallback and the active state streams in (`admin/nav.tsx`).
- Prevention: wrap `usePathname`/`useSearchParams` consumers in `<Suspense>`.

## 2026-12-01 — Python heredoc mangled regex escapes
- Symptom: a test file ended up with `/?\n/` instead of `/\r?\n/`.
- Cause: `\r`/`\n` in a Python string inside a bash heredoc were interpreted.
- Fix: rewrote the file with the Write tool.
- Prevention: don't patch source containing backslashes through Python string literals; use Edit/Write.

## 2026-12-01 — Note: upload size limits
- Server Actions default to a 1 MB body; set to 20 MB in `next.config.ts` for material uploads.
- On Vercel, function request bodies are capped at about 4.5 MB. For large PDFs/videos, switch to signed upload URLs straight to Supabase Storage.

## 2026-12-01 — Icons passed as functions to Client Components
- Symptom (dev log): "Functions cannot be passed directly to Client Components… render: function Plus".
- Cause: `<Submit icon={Plus}>`. `Submit` is a client component and a component function can't be serialized.
- Fix: pass rendered elements (`icon={<Plus />}`); `Submit` sizes them with CSS.
- Prevention: from server files, client components only get serializable props (elements, strings, numbers).

## 2026-12-03 — RLS: soft delete of own post failed
- Symptom: `update posts set deleted_at = now() where id = …` as the author → "new row violates row-level security policy".
- Cause: on UPDATE with a WHERE, Postgres also checks the NEW row against the SELECT policies, and they required `deleted_at is null`.
- Fix: `20261203000000_hardening.sql`: SELECT policies on `posts`/`comments` use `deleted_at is null or author_id = auth.uid()`.
- Prevention: never put the soft-delete flag alone in a SELECT policy; filter `deleted_at is null` in the query. Covered in `supabase/tests/rls_smoke.sql`.

## 2026-12-03 — Definer view was writable (RLS bypass)
- Symptom: with table-wide grants to `authenticated` (Supabase default), a deactivated user could run `update public_profiles set is_active = true` and reactivate themselves; `delete from public_profiles` hard-deleted profiles.
- Cause: `public_profiles` is `security_invoker = false` and auto-updatable, so writes ran with the owner's rights and skipped RLS on `profiles`.
- Fix: hardening migration revokes everything on both views and grants only `select`; all table privileges are now explicit.
- Prevention: every new view gets `revoke all` + `grant select`; don't rely on default grants. Covered in the smoke test.

## 2026-12-03 — AI quota: limit 0 allowed one question
- Cause: `consume_ai_quota()` did not compare the first insert of the day against the limit.
- Fix: return `-1` when the limit is null or `<= 0`, before the insert.

## 2026-12-01 — `new Date()` during prerender
- Symptom (dev log): "encountered the unstable value `new Date()` while prerendering".
- Fix: `await connection()` in `adminDb()` and in the admin header before using the current date.
- Prevention: check `.next/dev/logs/next-development.log`; a 200 response doesn't mean the render was clean.

## 2026-12-07 — Dev: `Date.now()` while prerendering /admin/pagos
- Symptom: dev log "Route "/admin/pagos": Next.js encountered the unstable value `Date.now()` while prerendering", followed by `ERR_STREAM_DESTROYED`.
- Cause: `lib/supabase/preview-data.ts` read the clock at module level (`const now = Date.now()`), so it ran on import, before any request data.
- Fix: `now` is set inside `previewTables()`, which only runs after `adminDb()` has awaited `connection()`.
- Prevention: never read the clock or random values at module level in server code; read them inside request-time functions.

## 2026-12-09 — Admin: switching persona kept the previous persona's values
- Symptom: in /admin/agentes, going from Ask Rudy to Ask Vero still showed "Rudy Oviedo" in "Nombre visible" (and Rudy's prompt).
- Cause: the forms use `defaultValue` (uncontrolled). Navigating with `?p=` re-renders the same component tree, so React keeps the DOM inputs and ignores the new `defaultValue`.
- Fix: `key={persona.id}` on the persona section (and `key` on each example form) so React remounts them.
- Prevention: any uncontrolled form whose record changes through a search param needs a `key` tied to the record id.

## 2026-12-09 — Private prompts were readable by every client
- Symptom: policy `read_personas` allowed `select *` on `personas`, so a client could read `base_prompt` with the publishable key. `app_settings` is also readable by any signed-in user.
- Fix: `20261209000000_ai.sql` drops `read_personas` and adds the view `persona_public` (name/avatar only); the recipe prompt lives in the admin-only table `ai_prompts`, not in `app_settings`.
- Prevention: never put admin-only text in a table that has a client SELECT policy; check the policy before adding a column.

## 2026-12-09 — React resets uncontrolled fields after a form action
- Note: with `useActionState`, React 19 resets uncontrolled inputs when the action finishes, so the chosen day and a failed question would be lost. The chat and recipe forms use controlled inputs.
## 2026-12-18 — Lint: resetting a form in useEffect
- Symptom: `react-hooks/set-state-in-effect` on `useEffect(() => { if (state.ok) setBody(""); }, [state.ok])` in the wall forms.
- Fix: adjust state during render: keep the last seen `state.ok` in state and reset the fields when it changes.
- Prevention: to clear a controlled form after a successful action, compare against the previous result during render, not in an effect.

## 2026-12-18 — Lint: `Date.now()` in a Server Component
- Symptom: `react-hooks/purity` "Cannot call impure function during render" for `const nowMs = Date.now()` in `admin/grupos/[id]/page.tsx`.
- Fix: the clock is read inside the helper (`pollOpen()` in `components/poll-results.tsx`), which only runs at request time (after `connection()`).
- Prevention: read the clock in helpers, not in the component body; never at module level (see 2026-12-07).

## 2026-12-18 — tsc: new route missing from `PageProps`
- Symptom: `Type '"/mas/proveedores"' does not satisfy the constraint 'AppRoutes'` right after creating the page.
- Cause: route types are generated; they don't know a new route until `next build`/`next dev` runs.
- Fix: `npx next typegen` (or run the build).
