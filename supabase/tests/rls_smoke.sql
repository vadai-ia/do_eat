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
select 'u1 quota (expect 19: default limit 20 - 1)', consume_ai_quota();
do $$ begin begin delete from profiles; raise notice 'u1 delete profiles, rows left (expect 1) => %', (select count(*) from profiles); end; end $$;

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
-- AI quota (TASKS 6.3): per-user limit overrides the default, and yesterday's usage does not count today
reset role;
update profiles set ai_daily_limit = 1 where email = 'u2@x';
insert into ai_usage_daily(user_id, usage_date, count)
  values ('00000000-0000-0000-0000-00000000000c', (now() at time zone 'America/Mexico_City')::date - 1, 5);
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false);
select 'u2 quota, limit 1, yesterday used up (expect 0: new day, 0 left)', consume_ai_quota();
select 'u2 quota, second question today (expect -1)', consume_ai_quota();
select 'u2 usage today (expect 1)', count from ai_usage_daily where usage_date = (now() at time zone 'America/Mexico_City')::date;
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

-- wall (20261218000000_wall.sql): foods per post, reports, comment notification
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
insert into post_foods(post_id, food_id) select '20000000-0000-0000-0000-000000000001', id from foods where day_type = 'A' limit 2;
select 'u1 post_foods on own post (expect 2)', count(*) from post_foods;
do $$ begin
  insert into post_reports(post_id, reporter_id) values ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b');
  raise notice 'u1 report own post: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u1 report own post: denied (expected)';
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000d',false);
select 'u3 post_foods visible (member, expect 2)', count(*) from post_foods;
do $$ begin
  insert into post_foods(post_id, food_id) select '20000000-0000-0000-0000-000000000001', id from foods where day_type = 'B' limit 1;
  raise notice 'u3 add foods to u1 post: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u3 add foods to u1 post: denied (expected)';
end $$;
insert into post_reports(post_id, reporter_id, reason) values ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d','prueba');
select 'u3 own reports visible (expect 1)', count(*) from post_reports;
update post_reports set resolved_at = now();
select 'u3 resolve report (expect 1: still open)', count(*) from post_reports where resolved_at is null;
insert into comments(post_id, author_id, body) values ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d','¡Se ve rico!');
select 'u3 comment notifications (own comment, expect 0)', count(*) from notifications where type = 'wall_comment';
select 'u3 new-post notifications (2 posts by u1, expect 2)', count(*) from notifications where type = 'wall_post';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
select 'u1 comment notification (expect 1)', count(*) from notifications where type = 'wall_comment';
select 'u1 reports visible (not reporter, expect 0)', count(*) from post_reports;
select 'u1 new-post notifications (own posts, expect 0)', count(*) from notifications where type = 'wall_post';
-- weight logs (20261218010000_weight_logs.sql)
insert into weight_logs(user_id, weight_kg) values ('00000000-0000-0000-0000-00000000000b', 71.2), ('00000000-0000-0000-0000-00000000000b', 70.8);
do $$ begin
  insert into weight_logs(user_id, weight_kg) values ('00000000-0000-0000-0000-00000000000d', 60);
  raise notice 'u1 log weight for u3: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u1 log weight for u3: denied (expected)';
end $$;
do $$ begin
  insert into weight_logs(user_id, weight_kg) values ('00000000-0000-0000-0000-00000000000b', 5);
  raise notice 'u1 weight 5 kg: ALLOWED (unexpected)';
exception when check_violation then raise notice 'u1 weight 5 kg: rejected (expected)';
end $$;
delete from weight_logs where weight_kg = 70.8;
select 'u1 weight logs after delete (expect 1)', count(*) from weight_logs;
-- shopping list + guide (20261218020000_shopping_guide.sql)
reset role;
insert into recipes(id, title, day_type, status) values ('40000000-0000-0000-0000-000000000001','Publicada','A','published'), ('40000000-0000-0000-0000-000000000002','Borrador','A','draft');
set role authenticated;
insert into shopping_recipes(user_id, recipe_id) values ('00000000-0000-0000-0000-00000000000b','40000000-0000-0000-0000-000000000001');
insert into shopping_checks(user_id, food_id) select '00000000-0000-0000-0000-00000000000b', id from foods limit 1;
do $$ begin
  insert into shopping_recipes(user_id, recipe_id) values ('00000000-0000-0000-0000-00000000000d','40000000-0000-0000-0000-000000000001');
  raise notice 'u1 add to u3 shopping list: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u1 add to u3 shopping list: denied (expected)';
end $$;
select 'u1 shopping recipes (expect 1)', count(*) from shopping_recipes;
select 'u1 guide sections visible (seeded, expect 10)', count(*) from guide_sections;
do $$ begin
  update guide_sections set title = 'x';
  raise notice 'u1 edit guide, rows changed (expect 0) => %', (select count(*) from guide_sections where title = 'x');
end $$;
-- polls + providers (20261218030000_polls_providers.sql)
reset role;
insert into polls(id, group_id, question) values ('50000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','¿Qué receta?'),
  ('50000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Cerrada');
update polls set is_closed = true where id = '50000000-0000-0000-0000-000000000002';
insert into poll_options(id, poll_id, label) values ('51000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001','Opción 1'),
  ('51000000-0000-0000-0000-000000000002','50000000-0000-0000-0000-000000000001','Opción 2'), ('51000000-0000-0000-0000-000000000003','50000000-0000-0000-0000-000000000002','Otra');
insert into providers(kind, name) values ('cocina', 'Visible');
insert into providers(kind, name, is_active) values ('ejercicio', 'Oculto', false);
set role authenticated;
select 'u1 poll notifications (expect 2)', count(*) from notifications where type = 'poll';
insert into poll_votes(poll_id, user_id, option_id) values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','51000000-0000-0000-0000-000000000001');
update poll_votes set option_id = '51000000-0000-0000-0000-000000000002' where poll_id = '50000000-0000-0000-0000-000000000001';
select 'u1 vote changed (expect Opción 2)', (select label from poll_options o join poll_votes v on v.option_id = o.id where v.user_id = '00000000-0000-0000-0000-00000000000b');
do $$ begin
  insert into poll_votes(poll_id, user_id, option_id) values ('50000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000b','51000000-0000-0000-0000-000000000003');
  raise notice 'u1 vote on closed poll: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u1 vote on closed poll: denied (expected)';
end $$;
do $$ begin
  insert into poll_votes(poll_id, user_id, option_id) values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d','51000000-0000-0000-0000-000000000003');
  raise notice 'u1 vote as u3 / option of other poll: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u1 vote as u3 / option of other poll: denied (expected)';
end $$;
do $$ begin
  insert into polls(group_id, question) values ('10000000-0000-0000-0000-000000000001','x');
  raise notice 'u1 create poll: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u1 create poll: denied (expected)';
end $$;
select 'u1 providers visible (active only, expect 1)', count(*) from providers;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false);
select 'u2 post_foods visible (not member, expect 0)', count(*) from post_foods;
select 'u2 weight logs visible (expect 0)', count(*) from weight_logs;
select 'u2 shopping rows visible (expect 0)', (select count(*) from shopping_recipes) + (select count(*) from shopping_checks);
select 'u2 polls/votes visible (not member, expect 0)', (select count(*) from polls) + (select count(*) from poll_votes);
do $$ begin
  insert into post_reports(post_id, reporter_id) values ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000c');
  raise notice 'u2 report post of other group: ALLOWED (unexpected)';
exception when insufficient_privilege then raise notice 'u2 report post of other group: denied (expected)';
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
update post_reports set resolved_at = now(), resolved_by = '00000000-0000-0000-0000-00000000000a' where resolved_at is null;
select 'admin resolved reports (expect 1)', count(*) from post_reports where resolved_at is not null;
select 'admin weight logs visible (expect 1)', count(*) from weight_logs;
reset role;

update profiles set is_active=false where email='u1@x';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
select 'inactive u1 foods visible (expect 0)', count(*) from foods;
select 'inactive u1 inbody visible (data kept, no access, expect 0)', count(*) from inbody_entries;
reset role;
select 'u1 inbody still stored (expect 1)', count(*) from inbody_entries where user_id='00000000-0000-0000-0000-00000000000b';
