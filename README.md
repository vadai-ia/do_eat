# DO eat

Plataforma del método DO eat (Vero Campuzano y Rudy Oviedo). Spec: `docs/SPEC.md` · Instrucciones para agentes: `CLAUDE.md`.

## Vista previa sin Supabase
Si `.env.local` no tiene las variables de Supabase, en desarrollo (`npm run dev`) el panel abre en **modo vista previa**:
entras directo a `/admin` como admin de prueba con **datos de ejemplo** (`src/lib/supabase/preview-data.ts`: nombres y montos del mockup, lista oficial de alimentos real). Al guardar sale un aviso; nada se escribe. En producción este modo no existe.

## Puesta en marcha (local)
1. `cp .env.example .env.local` y llena las variables de Supabase (URL, publishable key, secret key).
2. En el SQL editor de Supabase (o `supabase db push`), aplica en orden:
   - `supabase/migrations/20261201000000_init.sql`
   - `supabase/seed/00_defaults.sql` (valores de ejemplo editables)
   - `supabase/seed/01_foods.sql` (lista oficial, generada con `npm run seed:foods`)
3. Datos demo (opcional, solo desarrollo): `node --env-file=.env.local scripts/seed-demo.mjs admin@correo.com "Contraseña"`
   Crea tu usuario admin, 6 clientes `@doeat.test`, 3 grupos, sesiones, pagos e InBody de ejemplo.
4. `npm run dev` → http://localhost:3000/admin

## Scripts
- `npm test`: la lista de alimentos sembrada coincide con `docs/FOOD_LIST.md` y el validador rechaza lo prohibido
- `npm run typecheck` · `npm run lint` · `npm run build`
- `supabase/tests/rls_smoke.sql`: prueba de RLS (admin, cliente, otro grupo, inactivo) en Postgres local
