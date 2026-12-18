-- DEV ONLY: test client account to try the client app (/inicio).
-- Run in Supabase → SQL Editor (runs as postgres, bypasses RLS). Safe to run again: it updates instead of duplicating.
--   Email:    cliente@cliente.com
--   Password: Cliente123!   (change it below if you want)
-- Access: has_access() needs a payment, a subscription or manual_access_until; this sets manual_access_until = today + 90 days.

do $$
declare
  v_email text := 'cliente@cliente.com';
  v_password text := 'Cliente123!';
  v_name text := 'Cliente de prueba';
  v_id uuid;
  v_group uuid;
begin
  select id into v_id from auth.users where email = v_email;

  if v_id is null then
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
  else
    update auth.users set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')), email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
    where id = v_id;
  end if;

  -- Profile as a client (role 'user') with access.
  insert into public.profiles (id, email, full_name) values (v_id, v_email, v_name) on conflict (id) do nothing;
  update public.profiles
     set role = 'user', full_name = v_name, is_active = true, deactivated_at = null,
         plan_type = 'GROUP', start_date = coalesce(start_date, current_date),
         manual_access_until = current_date + 90
   where id = v_id;

  -- Join the newest active group, if there is one, so "Mi grupo" has something to show.
  select id into v_group from public.groups where is_active order by starts_on desc nulls last, created_at desc limit 1;
  if v_group is not null then
    insert into public.group_members (group_id, user_id) values (v_group, v_id) on conflict do nothing;
  end if;

  raise notice 'Cliente listo: % (id %), grupo %', v_email, v_id, coalesce(v_group::text, 'ninguno');
end $$;

-- Check:
select p.id, p.email, p.full_name, p.role, p.is_active, p.plan_type, p.manual_access_until,
       (select string_agg(g.code, ', ') from public.group_members m join public.groups g on g.id = m.group_id where m.user_id = p.id) as grupos
from public.profiles p where p.email = 'cliente@cliente.com';
