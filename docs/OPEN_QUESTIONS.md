# DO EAT — Open Questions (need answers; nothing here is assumed)

Each question has a **proposal** so it can be answered with "OK" or a correction. Items marked ⛔ block the phase shown.

## A. Food list (⛔ blocks Phase 2 seed)
How a line is split into separate seed rows changes what gets validated. Proposed: split on commas, keep text verbatim.
- **A1.** `Pechuga de pavo / Jamón` (A): one item or two (`Pechuga de pavo`, `Jamón`)? *Proposal: one item, verbatim.*
- **A2.** `Atún y Mariscos sin grasa (No Salmón)` (A): one item, or `Atún` + `Mariscos sin grasa`? *Proposal: one item, plus a `salmón` forbidden-term rule on A.*
- **A3.** `Pollo entero, rostizado` (B Comida): split on the comma gives a lone item `rostizado`. One item `Pollo entero, rostizado`? *Proposal: one item.*
- **A4.** `100gr de Queso Manchego, Oaxaca, Cotija, …, Cabra. Proteína animal permitidas` (B Cena): seed as 9 cheeses (`Queso Manchego`, `Oaxaca`, … `Cabra`) with a 100gr rule, plus `Proteína animal permitidas` as a reference to all B proteins? Is the 100gr **per day** or **per meal**?
- **A5.** Same food spelled differently on A and B (`Cilantro y Perejil` vs `Cilantro, Perejil`; `Vino y Cerveza` vs `Vino, Cerveza`; `Flor de calabaza` / `Flor de Calabaza`; `Pasta Konjac` / `pasta Konjac`). Seed verbatim per day as written? *Proposal: yes, verbatim; the validator compares normalized text.*
- **A6.** `Vinagre Balsámico` is only on Day A's DO list. Is balsamic **not allowed** on B, or was it just left out?
- **A7.** `2 Limones al día` on B vs "Nada de Fruta" on B and `Cítricos` as a fruit on A. Confirm limón is the only fruit exception on B (max 2/day).
- **A8.** Day B Observaciones mention **mantequilla, aceite de canola, mayonesa, crema (no light, moderada)**, which are not in any list. Can the AI use them in Day B recipes? On Day A, cooking is fat-free, so they would be rejected.
- **A9.** Day A protein includes only `Claras de huevo`. Should whole eggs (`Huevos`, a B breakfast item) be rejected on A? *Proposal: yes, as a B-only item.*
- **A10.** Day B `Colaciones` includes `Verduras permitidas` and `Jugo verde sin fruta`, which point to other lists. Seed them as items (display text) and resolve them to the B vegetables list in the validator?
- **A11.** Day A Observaciones say `Proteína animal baja en grasa`. Is Day A limited **strictly** to the 7 listed proteins, or can the AI propose other lean animal proteins? *Proposal: strictly the list (golden rule).*
- **A12.** Foods that appear on both days (Atún, Pechuga de pavo, Pollo, Mariscos, vegetables, DO items): allowed on both days. Confirm.

## B. Day system & profile (⛔ blocks Phase 4)
- **B1.** How is today's day type set? (a) the client picks A or B each day, (b) strict alternation from `Fecha de arranque`, (c) an admin schedule. Does "can repeat days" mean A-A or B-B back to back is allowed? Is there a limit?
- **B2.** `Status actual`: what are the values (e.g. Activo / En pausa / Meta alcanzada)? Or free text written by the admin?
- **B3.** `Edad`: store birth date (age updates itself) or a number the admin edits?
- **B4.** `Fecha de revisión`: is it set manually, or calculated (e.g. +14 days for Individual)? Does it trigger anything (reminder, InBody, new menu)?
- **B5.** Can a client change plan (GROUP ↔ INDIVIDUAL)? Does an INDIVIDUAL client also belong to a group?

## C. Groups & sessions (blocks Phase 7)
- **C1.** Can a client belong to more than one group?
- **C2.** Sessions: online (link), in person (address), or both? Are there sessions for individual clients without a group?
- **C3.** Wall bot: should it reply to **every** post, only when mentioned, or only posts with a photo? Does it look at photos (vision, costs more)? Do bot replies count toward the user's daily AI limit?
- **C4.** ✅ (2026-12-18, Diego) No likes. Authors delete their own posts and comments, the admin can hide any, and members can report a post to the admin. "Qué comí" is picked from the day's official list and a post that breaks the rules is **blocked**. 1 photo per post. A new post notifies every other active member of the group (2026-12-18).
- **C5.** When a user is deactivated, should their wall posts stay visible to the group? *Proposal: stay visible, name shown as "Ex-miembro" (data kept).*

## D. Community (blocks Phase 9)
- **D1.** How are community points earned (completing challenges, posting, streaks, InBody progress)? How many points each?
- **D2.** Challenge completion: self-reported, with photo evidence, or approved by an admin?
- **D3.** Rewards: spend points (balance goes down) or unlock at a threshold? Physical prizes, discounts, or badges? Who delivers them?
- **D4.** Community recipes: submitted by clients and moderated by the admin before publishing? Must they pass the food-list validator?
- **D5.** Global ranking: all-time, weekly, or monthly? Should clients be able to opt out of appearing?

## E. Payments (⛔ blocks Phase 3)
- **E1.** Prices in MXN for GROUP and INDIVIDUAL; billing interval (monthly? per program?); trial period; IVA/invoicing (CFDI) needed?
- **E2.** Sign-up flow: (a) public sign-up, then pay with Stripe Checkout, then access; or (b) the admin creates the client and sends a payment link? How does a client get into a group (admin assigns vs chooses at checkout)?
- **E3.** Failed payment: grace period before cutting access (Stripe `past_due`)? *Proposal: keep access while Stripe retries (`past_due`), cut on `unpaid`/`canceled`.* On cancellation: access until the end of the paid period?
- **E4.** Can the admin grant access without Stripe (comp/cash/transfer)? *Proposal: an admin "manual access until" date.*
- **E5.** Stripe account: does it exist? Should we use the Stripe Customer Portal for card changes and cancellation?

## F. AI (blocks Phases 6, 8, 10)
- **F1.** ✅ (2026-12-09) Anthropic Claude, behind `src/lib/ai/claude.ts`. All features on `claude-sonnet-5-5` (decided 2026-12-09), set in `AI_MODEL_PRIMARY` / `AI_MODEL_FAST`. Still open: who owns the API key and billing?
- **F2.** Which actions count toward the daily limit: persona chat, recipe/menu requests, wall bot replies? Default limit number? *Built provisionally (2026-12-09): persona chat and recipe generator each use 1 question; the quota is consumed even if the AI then fails. Confirm.*
- **F3.** Reset time: midnight `America/Mexico_City` for everyone? *Proposal: yes.*
- **F4.** Persona "screenshots": should the app extract text from the uploaded images (vision, one-time per upload), or will the admin type or paste the conversations? Should users see a notice that answers are AI-generated, not from the real Rudy/Vero? A health disclaimer? *Built provisionally (2026-12-09): screenshots are stored as reference only (the AI does not read images; the admin pastes the text). The client chat says it is an AI trained on Rudy/Vero's style, and the AI is told not to give medical diagnoses. Confirm both texts.*
- **F5.** ✅ (2026-12-09) Yes, the admin can read everything (Admin → Ask Rudy · Ask Vero → Conversaciones). Pending: the privacy notice must say so.
- **F6.** Individual menu every 2 weeks: generated automatically by AI and **reviewed/published by the admin**, or published automatically? Is it based on InBody or profile data? How many days and meals does a menu cover (14 days, with A/B per the rule in B1)?

## G. Materials
- **G1.** Are materials visible to everyone, or by plan or group? File types: PDF only, or video/links too?

## H. Progress
- **H1.** Which InBody fields to capture (weight, % body fat, skeletal muscle mass, visceral fat, BMR, InBody score, segmental?) Should the admin upload the InBody sheet (PDF/photo) as well?
- **H2.** Should clients see charts (weight / % fat over time)? *Proposal: yes, simple line charts.*

## I. Notifications
- **I1.** In-app only, or also email / web push? Session reminders: when (e.g. 1 h before)?

## J. Brand, legal, ops
- **J1.** Logo, colors, typography? (Without them we use a neutral placeholder theme.)
- **J2.** Privacy notice (Aviso de Privacidad, LFPDPPP, health data is sensitive data) and terms: who provides the text?
- **J3.** Hosting: Vercel + Supabase cloud? Do the Supabase/Stripe/AI accounts exist, and who owns them? Domain?
- **J4.** Auth methods: email + password, magic link, Google? *Proposal: email + password, plus magic-link recovery.*
- **J5.** Admin: how many admin accounts? Do Rudy and Vero themselves log in as admins?

## K. Technical discrepancies found
- **K1.** The prompt says **React 19.2**, but `create-next-app` installed **react 19.3.0** (next 16.4.6, latest patch). *Proposal: keep 19.3.0, since it is what Next 16.4.6 ships with; downgrading adds risk with no benefit.* Confirm.
- **K2.** "Use GSD": no GSD skill/tool is installed in this environment. `TASKS.md` follows the GSD style (phased checklist, one task = one verifiable outcome). Install a specific GSD tool, or is this fine?
- **K3.** The folder is not a git repo. *Proposal: `git init` in Phase 1, conventional commits per task.*

## L. From the admin mock-up (2026-12-01)
The mock-up was used for **look and layout only** (colors, components, screens). Its numbers and names are seeded as editable placeholders.
- **L1. ⚠ Mock-up food data contradicts FOOD_LIST.md and was ignored.** It puts arroz, papa, avena, tortilla, frijol, plátano on the carb day and aguacate, aceite de oliva, nuez, salmón on the fat day, says jitomate is "libre", and calls the days "carbs/grasas". The platform uses only FOOD_LIST.md and names the days **Día A / Día B**. Please confirm nobody expects the mock-up foods.
- **L2. Mock-up features that are NOT in SPEC and were NOT built.** Should any be added?
  - WhatsApp inbox with an AI agent for leads (Whaapy)
  - Public landing page with sign-up, T&C/waiver acceptance (date/time/IP) and choosing a group
  - Automatic group assembly, relocation and waitlist, plus 24 h seat hold and payment-rescue messages
  - Repurchase offer in week 6, Plan 2/3, refunds from the panel
  - Streaks ("racha")
  - Medical-question escalation to Vero
- **L3. Payments.** SPEC says Stripe cards only; the mock-up also takes transfer and cash. Built: the admin can register a manual payment with an "access until" date and confirm it (same as E4). Confirm, or remove it.
- **L4. Plans.** The mock-up has "Programa 6 semanas" as a one-time payment ($3,900 placeholder) and "Mantenimiento" at $690/month. SPEC says GROUP/INDIVIDUAL subscriptions. These are seeded as editable plans. Prices and billing model are pending (E1).
- **L5. Food seed split, pending A1–A4.** Lines were split mechanically on commas outside parentheses, so `Pollo entero, rostizado` became 2 items and the Day B Cena line gives `100gr de Queso Manchego` … `Cabra. Proteína animal permitidas`. The admin can rename or merge items in **Lista de alimentos**.

## M. Possible extra tables (2026-12-03, ideas only, NOT built)
None of these is in SPEC. Answer yes/no to each.
- **M1. `consents`**: record acceptance of the privacy notice and terms (user, document version, date). InBody data is sensitive health data (relates to J2, L2).
- **M2. `audit_log`**: who on the admin side changed what (manual access, confirmed payments, InBody entries, deactivations).
- **M3. `session_attendance`**: attendance per session and client.
- **M4. `post_reports`**: clients report wall posts for moderation (relates to C4).
- **M5. `push_subscriptions`**: only if web push is wanted (relates to I1).
- **M6. Streaks** (L2): can be calculated from `day_logs`, no new table needed. Wanted?
- **M7. Bucket file types.** `materials` and `inbody` accept any file type up to 20 MB until G1/H1 are answered. Image buckets accept images up to 10 MB. OK?

## N. WhatsApp module (2026-12-07)
The client confirmed **WhatsApp** as an admin menu item (answers part of L2). `/admin/whatsapp` is a placeholder; nothing talks to WhatsApp yet. Needed before building it:
- **N1.** Whaapy account and API access: who opens it, and is Whaapy the final provider?
- **N2.** The new DO EAT number and access to Meta Business.
- **N3.** What the agent may answer on its own (method, price, dates, sign-up link) and the exact hand-off rule to Rudy/Vero (medical topics always go to Vero).
- **N4.** Session reminders (1 day and 1 hour before) and the unpaid-seat "rescue" message: confirm timing and text. Depends on the 24 h seat hold (L2), still open.
- **N5.** Does the shared inbox live in this panel, or do Rudy and Vero use Whaapy's own inbox?

## O. Client requests from the 2026-12-09 demo
- **O1.** Group first: does every new client have to start in a group, or can they buy Individual directly? Can they go back from Individual to Group? (relates to B5)
- **O2.** Individual "bigger food list": **conflicts with golden rule 2** (only `FOOD_LIST.md`). Who provides the extended list, and does it still follow A/B days? The menu is now **weekly** (F6 said every 2 weeks): confirm. Is it a full weekly menu or one recipe per week? Who reviews it before it is sent?
- **O3.** ✅ (2026-12-18, Diego) Weight only (kg), no limit on how often, the client can delete their own entries. Shown in the same weight chart as InBody, marked by source (InBody solid, at home dashed). Admin sees them in the client profile.
- **O4.** ✅ (2026-12-09) Food voting: the admin creates the options, members vote on which they want. Decided 2026-12-18 (Diego): polls **per group**, free-text options written by the admin (e.g. which recipe to publish next), one vote per member, changeable while open. Winning a poll never adds anything to the official food list: the admin decides afterwards. Still to confirm with the client that this matches "negociar qué quieren comer".
- **O5.** ✅ (2026-12-09) Plans are **6, 9 and 12 weeks** (they replace "Programa 6 semanas"/"Mantenimiento"). Still open: price in MXN of each, one-time or installments, group vs individual price, and what happens when a program ends.
- **O6.** ✅ (2026-12-09) Health data is **never** sold or shared. The privacy notice must state explicitly that weights, InBody and other data are not resold or transferred to third parties. Text still to be written/reviewed by a lawyer (J2).
- **O7.** ✅ (2026-12-09) For now the client **types the product data** (ingredients, protein, calories); no photo/vision yet. Open: yes/no criteria (examples from Rudy/Vero), and whether it counts toward the daily AI limit.
- **O8.** Providers (kitchen, exercise): just a directory with contact info, or bookings/payments/commissions? Who manages the list? *Built 2026-12-18 (Diego) as a directory only, managed by the admin: name, type, description, WhatsApp/phone, website, Instagram, city, DO EAT discount text, logo. Bookings/payments/commissions: still open with the client.*
- **O9.** ✅ (2026-12-09) No product prices. The client sets a **minimum and maximum budget** and gets recommendations. Open: whether the AI searches the internet for current prices (Claude web search tool: more cost per request, results not guaranteed) or recommends without prices; what "electrodomésticos" covers.
- **O10.** Provisional (2026-12-09): affiliate discount **20%** for now, as an example value (admin-editable). Open: applies to the next program only, cap per person, when a referral counts (paid signup?), gamification points (D1–D3).
- **O11.** WhatsApp: Twilio instead of Whaapy (N1)? Who buys the number and owns the Meta Business account?
