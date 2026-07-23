begin;
select plan(14);

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 ('51000000-0000-0000-0000-000000000001','authenticated','authenticated','stage5-owner@example.invalid','x',now(),'{}','{}'),
 ('51000000-0000-0000-0000-000000000002','authenticated','authenticated','stage5-trainer@example.invalid','x',now(),'{}','{}'),
 ('51000000-0000-0000-0000-000000000003','authenticated','authenticated','stage5-member@example.invalid','x',now(),'{}','{}');
insert into public.gyms(id,name,portal_code) values ('51000000-0000-0000-0000-000000000010','Stage 5 Gym','stage5-gym');
insert into public.profiles(id,gym_id,auth_user_id,role,display_name,portal_alias) values
 ('51000000-0000-0000-0000-000000000011','51000000-0000-0000-0000-000000000010','51000000-0000-0000-0000-000000000001','owner','Mestre Stage5','stage5-owner'),
 ('51000000-0000-0000-0000-000000000012','51000000-0000-0000-0000-000000000010','51000000-0000-0000-0000-000000000002','trainer','Conselheiro Stage5','stage5-trainer'),
 ('51000000-0000-0000-0000-000000000013','51000000-0000-0000-0000-000000000010','51000000-0000-0000-0000-000000000003','member','Praticante Stage5','stage5-member');
insert into public.trainer_assignments(gym_id,member_profile_id,trainer_profile_id,assigned_by) values ('51000000-0000-0000-0000-000000000010','51000000-0000-0000-0000-000000000013','51000000-0000-0000-0000-000000000012','51000000-0000-0000-0000-000000000011');
insert into public.exercise_catalog(id,gym_id,name,category,movement_pattern,equipment,primary_unit,created_by) values
 ('51000000-0000-0000-0000-000000000020','51000000-0000-0000-0000-000000000010','Agachamento Stage5','strength','knee_dominant','barbell','repetitions','51000000-0000-0000-0000-000000000011');
insert into public.workout_templates(id,gym_id,title,objective,classification,tier,status,created_by) values
 ('51000000-0000-0000-0000-000000000030','51000000-0000-0000-0000-000000000010','Treino Imutável','Força','base','adventurer','active','51000000-0000-0000-0000-000000000011'),
 ('51000000-0000-0000-0000-000000000031','51000000-0000-0000-0000-000000000010','Treino B','Potência','base','squire','active','51000000-0000-0000-0000-000000000011');
insert into public.workout_blocks(id,workout_template_id,block_type,subtitle,position) values
 ('51000000-0000-0000-0000-000000000040','51000000-0000-0000-0000-000000000030','strength','Bloco congelado',1),
 ('51000000-0000-0000-0000-000000000041','51000000-0000-0000-0000-000000000031','main','Segundo bloco',1);
insert into public.workout_block_exercises(workout_block_id,exercise_id,position,sets,repetitions) values ('51000000-0000-0000-0000-000000000040','51000000-0000-0000-0000-000000000020',1,3,'5');
insert into public.training_routines(id,gym_id,title,created_by) values ('51000000-0000-0000-0000-000000000050','51000000-0000-0000-0000-000000000010','Rotina AB','51000000-0000-0000-0000-000000000011');
insert into public.training_routine_items(routine_id,workout_template_id,position) values
 ('51000000-0000-0000-0000-000000000050','51000000-0000-0000-0000-000000000030',1),
 ('51000000-0000-0000-0000-000000000050','51000000-0000-0000-0000-000000000031',2);

select lives_ok($$select public.assign_workout('51000000-0000-0000-0000-000000000002','51000000-0000-0000-0000-000000000013',null,'51000000-0000-0000-0000-000000000050')$$,'trainer assigns only current wallet');
select is((select jsonb_array_length(prescription_snapshot->'items') from public.workout_assignments where practitioner_profile_id='51000000-0000-0000-0000-000000000013'),2,'routine stores every item snapshot');
update public.workout_templates set title='Alterado depois da atribuição' where id='51000000-0000-0000-0000-000000000030';
select is((select prescription_snapshot->'items'->0->'template'->>'title' from public.workout_assignments where practitioner_profile_id='51000000-0000-0000-0000-000000000013'),'Treino Imutável','assignment snapshot is immutable');
select lives_ok($$select public.start_workout_execution('51000000-0000-0000-0000-000000000003')$$,'member can start active assignment');
select is((select workout_snapshot->>'title' from public.workout_executions where practitioner_profile_id='51000000-0000-0000-0000-000000000013'),'Treino Imutável','execution reads assignment snapshot');
select throws_ok($$select public.start_workout_execution('51000000-0000-0000-0000-000000000003')$$,'42501','execution_already_open','open execution is not resumed automatically');
select lives_ok($$select public.complete_workout_block('51000000-0000-0000-0000-000000000003',(select id from public.workout_executions limit 1),'51000000-0000-0000-0000-000000000040','parcial')$$,'member completes a block with note');
insert into public.attendance_records(gym_id,practitioner_profile_id,attendance_day,trained_at,origin,recorded_by_profile_id) values ('51000000-0000-0000-0000-000000000010','51000000-0000-0000-0000-000000000013',(now() at time zone 'America/Sao_Paulo')::date,now(),'owner','51000000-0000-0000-0000-000000000011');
select lives_ok($$select public.complete_workout_execution('51000000-0000-0000-0000-000000000003',(select id from public.workout_executions limit 1))$$,'completion links manual attendance atomically');
select is((select count(*) from public.attendance_records where practitioner_profile_id='51000000-0000-0000-0000-000000000013'),1::bigint,'manual attendance is not duplicated');
select is((select status from public.workout_executions limit 1),'completed'::public.workout_execution_status,'execution closes');
select is((select current_position from public.workout_assignments where practitioner_profile_id='51000000-0000-0000-0000-000000000013'),2::smallint,'routine advances in loop');
select ok(exists(select 1 from public.audit_events where event_type='workout_completed'),'completion is audited');
select lives_ok($$select public.start_workout_execution('51000000-0000-0000-0000-000000000003')$$,'next routine item starts after completion');
select lives_ok($$update public.profiles set active=false where id='51000000-0000-0000-0000-000000000013'$$,'inactive profile can be disabled by test fixture');
rollback;
