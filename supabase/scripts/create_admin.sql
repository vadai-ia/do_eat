-- Creates the first admin account, or turns an existing account into an admin.
-- Run in Supabase → SQL Editor (runs as postgres, bypasses RLS). Safe to run again.
-- Preset to admin@doeat.com / 12345678 (dev). Change v_email, v_name and v_password for production, then run. Sign in at /login → you land on /admin.
-- After the first admin exists, more admins can be made from the panel (Clientes → perfil → Rol).
-- To promote an account that already exists, leave v_password as null: its password is not touched.

do $$
declare
  v_email text := 'admin@doeat.com';
  v_name text := 'Administrador';
  v_password text := '12345678';   -- DEV password, change before production; min 8 characters; null = keep the current password
  v_id uuid;
begin
  if v_email like 'CAMBIA@%' then raise exception 'Cambia v_email antes de correr el script.'; end if;
  if v_password = 'CAMBIA-ESTA-CONTRASENA' then raise exception 'Cambia v_password (o ponla en null) antes de correr el script.'; end if;
  if v_password is not null and length(v_password) < 8 then raise exception 'La contraseña debe tener al menos 8 caracteres.'; end if;
  v_email := lower(trim(v_email));

  select id into v_id from auth.users where email = v_email;

  if v_id is null then
    if v_password is null then raise exception 'La cuenta % no existe: pon una contraseña para crearla.', v_email; end if;
    v_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
      extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', v_name), now(), now(),
      '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
    -- The on_auth_user_created trigger creates the profile row.
  elsif v_password is not null then
    update auth.users
       set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
     where id = v_id;
  end if;

  insert into public.profiles (id, email, full_name) values (v_id, v_email, v_name) on conflict (id) do nothing;
  update public.profiles
     set role = 'admin', is_active = true, deactivated_at = null,
         full_name = case when full_name = '' then v_name else full_name end
   where id = v_id;

  raise notice 'Admin listo: % (id %)', v_email, v_id;
end $$;

-- Check:
select id, email, full_name, role, is_active from public.profiles where role = 'admin' order by created_at;
