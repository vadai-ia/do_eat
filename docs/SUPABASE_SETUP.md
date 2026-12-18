# Supabase setup (auth)

One-time settings in the Supabase dashboard so sign-in, invitations and password recovery work.

## 1. Keys in `.env.local`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: sign-in.
- `SUPABASE_SECRET_KEY` (Project Settings → API keys → Secret key): **required to invite clients** from Admin → Clientes, and for the AI features. Server only.

## 2. First admin
SQL Editor → paste `supabase/scripts/create_admin.sql`, change email, name and password, run. Then sign in at `/login`: admins land on `/admin`, clients on `/inicio`. More admins: Admin → Clientes → profile → Rol.

Test client for the client app: `supabase/scripts/create_test_client.sql`.

## 3. Authentication → URL Configuration
- **Site URL**: same as `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` now, the real domain later).
- **Redirect URLs**: add `http://localhost:3000/**` (and `https://<domain>/**` once there is a domain). Links whose redirect is not on this list are sent to the Site URL instead.

## 4. Authentication → Email Templates (recommended)
The app accepts the default templates, but these links work on any device and don't depend on the browser that asked for them. Replace the link in each template:

- **Invite user**
  ```html
  <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/nueva-contrasena">Crear mi contraseña</a>
  ```
- **Reset password**
  ```html
  <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/nueva-contrasena">Crear nueva contraseña</a>
  ```
Write the template text in Spanish (Mexico).

## 5. Email delivery (before real clients)
Supabase's built-in email only sends to members of the Supabase team and a few emails per hour. Real invitations and resets need **custom SMTP** (Authentication → Emails → SMTP settings), e.g. Resend, Postmark or SES, with the DO EAT domain. Depends on the domain (OPEN_QUESTIONS J3).

## 6. Public sign-up
Right now Supabase allows public sign-ups (Authentication → Sign In / Providers → "Allow new users to sign up"). The app has no sign-up screen; anyone who signs up through the API gets a client account with no access (`/sin-acceso`). Whether to keep it on depends on the sign-up flow (OPEN_QUESTIONS E2). Invitations from the panel keep working with it off.

## Auth flow in the app
| Path | What it does |
|---|---|
| `/login` | Email + password. Admin → `/admin`, client → `/inicio`, inactive → `/sin-acceso`. `?next=` honored only if the role may open it. |
| `/recuperar` | Sends the reset email (same answer whether or not the account exists). |
| `/auth/confirm` | Landing for every email link: `token_hash` (OTP), `code` (PKCE) or `#hash` (→ `/auth/callback`). |
| `/nueva-contrasena` | Set password after an invite or reset, then go to the role's home. |
| `src/proxy.ts` | Session refresh + redirect to `/login` on protected paths. Not authorization. |
| `requireAdmin()` / `clientDb()` | Real checks in server code, plus RLS in the database. |
