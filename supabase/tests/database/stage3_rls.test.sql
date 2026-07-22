begin;
select plan(20);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('10000000-0000-0000-0000-000000000001','authenticated','authenticated','owner-a@example.invalid','x',now(),'{}','{}'),
  ('10000000-0000-0000-0000-000000000002','authenticated','authenticated','trainer-a@example.invalid','x',now(),'{}','{}'),
  ('10000000-0000-0000-0000-000000000003','authenticated','authenticated','member-a@example.invalid','x',now(),'{}','{}'),
  ('10000000-0000-0000-0000-000000000004','authenticated','authenticated','member-b@example.invalid','x',now(),'{}','{}'),
  ('20000000-0000-0000-0000-000000000001','authenticated','authenticated','owner-b@example.invalid','x',now(),'{}','{}');

insert into auth.sessions(id,user_id,created_at,updated_at) values
  ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',now(),now()),
  ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002',now(),now()),
  ('30000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000003',now(),now()),
  ('30000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000004',now(),now()),
  ('30000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000001',now(),now());

insert into public.gyms(id,name,portal_code) values
  ('a0000000-0000-0000-0000-000000000001','Academia A','academia-a'),
  ('b0000000-0000-0000-0000-000000000001','Academia B','academia-b');
insert into public.profiles(id,gym_id,auth_user_id,role,display_name,portal_alias) values
  ('a1000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','owner','Mestre A','mestre-a'),
  ('a1000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','trainer','Conselheiro A','conselheiro-a'),
  ('a1000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003','member','Praticante A','praticante-a'),
  ('a1000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000004','member','Praticante B','praticante-b'),
  ('b1000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','owner','Mestre B','mestre-b');
insert into public.trainer_assignments(gym_id,member_profile_id,trainer_profile_id,assigned_by)
values ('a0000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000003','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000001');

insert into public.practitioner_details(profile_id,gym_id,class_name,level) values
  ('a1000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','Forjador',7),
  ('a1000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','Sábio',3);
insert into public.attendance_records(gym_id,practitioner_profile_id,attendance_day,trained_at,origin,recorded_by_profile_id)
values ('a0000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000003',current_date,now(),'owner','a1000000-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000003","session_id":"30000000-0000-0000-0000-000000000003"}',true);
select is((select count(*) from public.profiles),1::bigint,'member sees only self');
select ok(exists(select 1 from public.profiles where id='a1000000-0000-0000-0000-000000000003'),'member sees own profile');
select ok(not exists(select 1 from public.profiles where id='a1000000-0000-0000-0000-000000000004'),'member cannot see another member');
select is((select count(*) from public.practitioner_details),1::bigint,'member sees only own operational details');
select is((select count(*) from public.attendance_records),1::bigint,'member sees only own attendance');

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000002","session_id":"30000000-0000-0000-0000-000000000002"}',true);
select ok(exists(select 1 from public.profiles where id='a1000000-0000-0000-0000-000000000003'),'trainer sees assigned member');
select ok(not exists(select 1 from public.profiles where id='a1000000-0000-0000-0000-000000000004'),'trainer cannot see unassigned member');
select is((select count(*) from public.practitioner_details),1::bigint,'trainer sees only assigned practitioner details');
select is((select count(*) from public.attendance_records),1::bigint,'trainer sees only assigned practitioner attendance');
select throws_ok($$select public.transfer_member('a1000000-0000-0000-0000-000000000004','a1000000-0000-0000-0000-000000000002')$$,'42501','not_authorized','trainer cannot assign');

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000001","session_id":"30000000-0000-0000-0000-000000000001"}',true);
select is((select count(*) from public.profiles where gym_id='a0000000-0000-0000-0000-000000000001'),4::bigint,'owner sees own gym profiles');
select ok(not exists(select 1 from public.profiles where gym_id='b0000000-0000-0000-0000-000000000001'),'owner cannot see another gym');
select is((select count(*) from public.practitioner_details),2::bigint,'owner sees practitioner details in own gym');
select is((select count(*) from public.attendance_records),1::bigint,'owner sees attendance in own gym');
select lives_ok($$select public.transfer_member('a1000000-0000-0000-0000-000000000004','a1000000-0000-0000-0000-000000000002')$$,'owner assigns member');
select is((select count(*) from public.trainer_assignments where member_profile_id='a1000000-0000-0000-0000-000000000004' and ended_at is null),1::bigint,'one current assignment');
select throws_ok($$insert into public.trainer_assignments(gym_id,member_profile_id,trainer_profile_id,assigned_by) values ('a0000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000004','a1000000-0000-0000-0000-000000000002','a1000000-0000-0000-0000-000000000001')$$,'42501',null,'clients cannot bypass assignment RPC');
select ok(not exists(select 1 from public.audit_events where details ?| array['pin','password','secret','token']),'audit excludes secrets');

reset role;
select ok((select relrowsecurity from pg_class where oid = 'public.auth_compensation_incidents'::regclass),'compensation incidents enforce RLS');
select ok(not has_function_privilege('anon', 'public.reserve_pin_login(text,text,public.terra_role,text)', 'EXECUTE'),'atomic reservation is server-only');

select * from finish();
rollback;
