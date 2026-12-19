# DO EAT — Product Spec

Source: master prompt (2026-12-01). The food list lives only in `docs/FOOD_LIST.md`.
Anything not stated here is **not** a rule — it goes to `docs/OPEN_QUESTIONS.md`.

## 1. Product
Web platform for a nutrition method that teaches people to eat differently (no rigid diets). Clients follow an A/B day system, get AI-generated recipes/menus built only from the official food list, track InBody progress, and interact in groups and a community.

## 2. Brand
- Name: **DO eat**, by Vero Campuzano and Rudy Oviedo.
- Tagline: "Come lo que quieras, si sabes cómo."
- Hashtag: #HazloconDOeat
- Instagram: @doeat_mx, @veronicampuzano, @rudyoviedo

## 3. Business rules (non-negotiable)
1. **Day A** = carbs (fruit) + lean protein, no fat. **Day B** = fat + protein, no fruit. Carbs and fats **never** combine.
2. Focus on animal protein and low insulin response.
3. The food list (`docs/FOOD_LIST.md`) is the only source of truth: never add, remove, rename, or invent foods. It is admin-editable and seeded exactly as written (Spanish).
4. Meal slots (Desayuno, Colación, Comida, Colación, Cena) are a guide only. Any allowed food of the day can go in any meal.
5. Progress is measured with InBody. The admin captures and interprets results manually.
6. Plans: **GROUP** and **INDIVIDUAL**. Individual clients get a personalized menu every 2 weeks.
7. Member = client.
8. Client profile: Nombre, Estatura, Edad, Status actual, Plan, Fecha de arranque, Fecha de revisión.

### AI validation (hard constraints)
AI output is validated against FOOD_LIST.md, with day-specific exceptions enforced:
- Salmón only on Day B.
- Fruit only on Day A.
- Cheese only on Day B, at 100gr.
- No mozzarella / panela.
- Must reject: Salmón on A, fruit on B, Aguacate, carb+fat mix, mozzarella.

## 4. Roles
- **Admin**
- **User** (client)

## 5. User modules
1. **Home / Today** — day type (A/B) and date, can repeat days; upcoming sessions; body fat %, weight; community points; today's recipes; group notifications; today's challenges.
2. **My Group** — groups and sessions (admin-created); online presence; social wall with photos, what they ate, and comments; AI bot replies with feedback; members enter ingredients and request a sweet/savory recipe or menu built only from that day's allowed foods.
3. **Community** — weekly challenges, global ranking, rewards, community recipes.
4. **Ask Rudy & Vero** — AI chat with selectable personas (Rudy Oviedo / Vero Campuzano), built from example conversations/screenshots the admin loads and edits.
5. **Recipes** — Day A, Day B, Favorites.
6. **Materials** — guides/PDFs from the admin.
7. **My Progress** — InBody history with the admin's manual interpretation.

**Client navigation (confirmed by the client, 2026-12-07).** Seven sections, in this order: Inicio, Mi grupo, Comunidad y retos, Ask Rudy/Vero, Recetas, Materiales, Mi progreso. Mobile bottom bar: Inicio, Mi grupo, Ask Rudy/Vero, Recetas, Más. "Más" holds Comunidad y retos, Materiales and Mi progreso, plus extra links that are not navigation sections: Lista del súper (`/recetas/super`), Proveedores (`/mas/proveedores`) and Cómo usar DO EAT (`/mas/guia`) (2026-12-18). Routes: `/inicio`, `/grupo`, `/comunidad`, `/ask`, `/recetas` (+ `/recetas/[id]`), `/materiales`, `/progreso`, `/mas`. `/` sends admins to `/admin` and clients to `/inicio`; no access → `/sin-acceso`.

## 6. Admin modules
Users (active/inactive, never hard-delete), client profiles, groups, sessions, food list, recipes, materials, challenges/rewards, InBody entries, persona examples, plans/subscriptions.

**Admin navigation (confirmed by the client, 2026-12-07).** Seven sidebar items:
| Item | Route | Contains |
|---|---|---|
| Panel | `/admin` | KPIs, upcoming sessions, pending payments |
| Agenda y cupos | `/admin/agenda` | sessions (upcoming/past) + seats per generation |
| Generaciones | `/admin/grupos` | generations (= groups: G-47, G-48…) and the **Clientes** sub-tab (`/admin/clientes`) |
| WhatsApp | `/admin/whatsapp` | official number + lead agent (Whaapy). Placeholder until section N of OPEN_QUESTIONS is answered |
| Pagos | `/admin/pagos` | payments and plans |
| Contenido | `/admin/contenido` | recipes, review, challenges, rewards, materials |
| Agente de IA | `/admin/agentes` | Ask Rudy · Ask Vero and the **Lista de alimentos** sub-tab (`/admin/alimentos`) |

Ajustes (`/admin/ajustes`) is the gear icon next to the user card, not a sidebar item.

## 7. Payments
Stripe card subscriptions with webhooks. Subscription status drives access.

## 8. AI cost control
Configurable daily question limit per user (set by the admin).

## 9. Technical constraints
- Next.js 16 (latest patch, App Router), React 19.2, Supabase (Postgres, Auth, Storage, Realtime) via `@supabase/ssr`. Session refresh lives in `proxy.ts` (not `middleware.ts`).
- RLS on every table. Users only see their own data and their groups' data.
- Soft delete only for users.
- Spanish (Mexico) UI. Mobile-first.
- Secrets only in env vars; every variable documented (`.env.example`).
- Ambiguities go to open questions; never assume.

## 10. Verification checklist
- [ ] Project files created; AGENTS.md untouched
- [ ] Phase 0 approved before building features
- [ ] FOOD_LIST.md and seed match the prompt item by item (zero additions/omissions)
- [ ] RLS tested with admin and user
- [ ] Inactive users lose access, and their data is kept
- [ ] AI rejects: Salmón on A, fruit on B, Aguacate, carb+fat mix, mozzarella
- [ ] Daily AI limit blocks and resets correctly
- [ ] Rudy/Vero personas switch and reflect the loaded examples
- [ ] Stripe checkout, renewal, cancellation, and failed payment update access
- [ ] Individual plan gets a menu every 2 weeks
- [ ] Group wall works in realtime (posts, photos, comments, bot, presence)
- [ ] InBody data shows on Home and My Progress
- [ ] No unexpected logouts
- [ ] Build passes with no type or lint errors

## Related docs
- `docs/DATA_MODEL.md` — tables, relations, seed parsing, AI validation design
- `docs/PERMISSIONS.md` — role/permission matrix and RLS predicates
- `docs/OPEN_QUESTIONS.md` — everything that needs a decision before/while building
