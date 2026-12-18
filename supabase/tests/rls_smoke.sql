-- RLS smoke test: run after migrations + seeds. Expected results are in the select labels / notices.
-- Table privileges come from the hardening migration; only the stubbed schemas need grants here.
grant usage on schema auth, storage to anon, authenticated;
grant execute on all functions in schema auth to anon, authenticated;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000000a','admin@x'),('00000000-0000-0000-0000-00000000000b','u1@x'),('00000000-0000-0000-0000-00000000000c','u2@x'),('00000000-0000-0000-0000-00000000000d','u3@x');
update profiles set role='admin' where email='admin@x';
update profiles set manual_access_until = current_date + 30 where email in ('u1@x','u2@x','u3@x');
update profiles set ai_daily_limit = 0 where email = 'u3@x';
insert into groups(id,name) values ('10000000-0000-0000-0000-000000000001','G1') on conflict do nothing;
insert into group_members values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b'), ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d');
insert into inbody_entries(user_id, measured_at, weight_kg) values ('00000000-0000-0000-0000-00000000000b', current_date, 70), ('00000000-0000-0000-0000-00000000000c', current_date, 80);
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
select 'u1 profiles visible (expect 1)', count(*) from profiles;
select 'u1 inbody visible (expect 1)', count(*) from inbody_entries;
select 'u1 groups visible (expect 1)', count(*) from groups;
select 'u1 foods visible (expect > 0)', count(*) from foods;
select 'u1 quota (expect default limit - 1)', consume_ai_quota();
do $$ begin begin delete from profiles; raise notice 'u1 delete profiles rows (expect 1 left): %', (select count(*) from profiles); end; end $$;

-- wall: author soft-deletes own post and comment
insert into posts(id, group_id, author_id, body) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','hola');
insert into comments(id, post_id, author_id, body) values ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','c1');
insert into posts(id, group_id, author_id, body) values ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','borrar');
do $$ begin
  update comments set deleted_at = now() where id = '30000000-0000-0000-0000-000000000001';
  update posts set deleted_at = now() where id = '20000000-0000-0000-0000-000000000002';
  raise notice 'u1 soft delete own post + comment: OK (expected)';
exception when others then raise notice 'u1 soft delete own post + comment: FAILED % (unexpected)', sqlerrm;
end $$;

-- views are read-only for clients
do $$ begin
  update public_profiles set is_active = false;
  raise notice 'u1 update public_profiles: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u1 update public_profiles: denied (expected)';
end $$;
do $$ begin
  delete from public_profiles;
  raise notice 'u1 delete public_profiles: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u1 delete public_profiles: denied (expected)';
end $$;
select 'u1 public_profiles visible (expect 2: self + u3)', count(*) from public_profiles;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000d',false);
select 'u3 posts visible (expect 1: deleted one hidden)', count(*) from posts;
select 'u3 comments visible (expect 0: deleted one hidden)', count(*) from comments;
select 'u3 quota with limit 0 (expect -1)', consume_ai_quota();
select 'u3 usage rows (expect 0)', count(*) from ai_usage_daily;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false);
select 'u2 groups visible (not member, expect 0)', count(*) from groups;
select 'u2 posts visible (not member, expect 0)', count(*) from posts;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
select 'admin profiles visible (expect 4)', count(*) from profiles;
select 'admin inbody visible (expect 2)', count(*) from inbody_entries;
reset role;

-- anon: only active plans
set role anon;
select set_config('request.jwt.claim.sub','',false);
select 'anon plans visible (expect > 0)', count(*) from plans;
do $$ begin
  perform count(*) from profiles;
  raise notice 'anon select profiles: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'anon select profiles: denied (expected)';
end $$;
do $$ begin
  perform consume_ai_quota();
  raise notice 'anon consume_ai_quota: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'anon consume_ai_quota: denied (expected)';
end $$;
reset role;

update profiles set is_active=false where email='u1@x';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
select 'inactive u1 foods visible (expect 0)', count(*) from foods;
select 'inactive u1 inbody visible (data kept, no access, expect 0)', count(*) from inbody_entries;
reset role;
select 'u1 inbody still stored (expect 1)', count(*) from inbody_entries where user_id='00000000-0000-0000-0000-00000000000b';
