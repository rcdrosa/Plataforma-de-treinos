create type public.exercise_category as enum ('strength','auxiliary','metabolic','isometric','abdominal','mobility');
create type public.exercise_unit as enum ('load','repetitions','time','distance','calories','none');
create type public.workout_tier as enum ('squire','adventurer','legendary');
create type public.workout_status as enum ('draft','active','archived');
create type public.workout_execution_status as enum ('in_progress','completed');

create table public.exercise_catalog (
  id uuid primary key default gen_random_uuid(), gym_id uuid not null references public.gyms(id),
  name text not null check (char_length(name) between 2 and 120),
  category public.exercise_category not null, movement_pattern text not null check (movement_pattern in ('hip_dominant','knee_dominant','horizontal_pull','vertical_pull','horizontal_push','vertical_push','unilateral','carry','locomotion','anti_extension','anti_flexion','rotation')),
  equipment text not null check (equipment in ('barbell','kettlebell','dumbbells','plates','trx','peanut_ball','battle_rope','slamball','pullup_bar','bodyweight')),
  primary_unit public.exercise_unit not null, instructions text, active boolean not null default true,
  created_by uuid references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(gym_id,name)
);
create table public.exercise_muscles (
  exercise_id uuid not null references public.exercise_catalog(id) on delete cascade,
  muscle text not null check (muscle in ('quadriceps','hamstrings','glutes','calves','adductors','abductors','chest','lats','trapezius','lower_back','front_deltoid','lateral_deltoid','rear_deltoid','biceps','triceps','forearms','abs','obliques','core_stabilizers')),
  is_primary boolean not null default true,
  primary key(exercise_id,muscle)
);
create table public.exercise_movement_patterns (
  exercise_id uuid not null references public.exercise_catalog(id) on delete cascade,
  movement_pattern text not null check (movement_pattern in ('hip_dominant','knee_dominant','horizontal_pull','vertical_pull','horizontal_push','vertical_push','unilateral','carry','locomotion','anti_extension','anti_flexion','rotation')),
  primary key(exercise_id,movement_pattern)
);
create table public.workout_templates (
  id uuid primary key default gen_random_uuid(), gym_id uuid not null references public.gyms(id),
  title text not null check (char_length(title) between 2 and 120), objective text, classification text, tier public.workout_tier not null default 'squire',
  status public.workout_status not null default 'draft', created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.workout_blocks (
  id uuid primary key default gen_random_uuid(), workout_template_id uuid not null references public.workout_templates(id) on delete cascade,
  block_type text not null check (block_type in ('warmup','mobility','stability','strength','main','accessories','athletic','plyometrics','metabolic','circuit','emom','abdominals','finisher','recovery')),
  subtitle text, notes text, position smallint not null check(position > 0), unique(workout_template_id,position)
);
create table public.workout_block_exercises (
  id uuid primary key default gen_random_uuid(), workout_block_id uuid not null references public.workout_blocks(id) on delete cascade,
  exercise_id uuid not null references public.exercise_catalog(id), position smallint not null check(position > 0),
  sets smallint check(sets > 0), repetitions text, suggested_load text, rpe numeric(3,1) check(rpe between 0 and 10), duration_seconds integer check(duration_seconds > 0), distance_meters integer check(distance_meters > 0), rest_seconds integer check(rest_seconds >= 0), side text check(side in ('left','right','both','alternating')), notes text,
  unique(workout_block_id,position)
);
create table public.training_routines (
  id uuid primary key default gen_random_uuid(), gym_id uuid not null references public.gyms(id), title text not null check(char_length(title) between 2 and 120), active boolean not null default true, status public.workout_status not null default 'draft',
  starts_on date, ends_on date check(ends_on is null or starts_on is null or ends_on >= starts_on), created_by uuid not null references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.training_routine_items (
  id uuid primary key default gen_random_uuid(), routine_id uuid not null references public.training_routines(id) on delete cascade,
  workout_template_id uuid not null references public.workout_templates(id), position smallint not null check(position between 1 and 4), unique(routine_id,position)
);
create table public.workout_assignments (
  id uuid primary key default gen_random_uuid(), gym_id uuid not null references public.gyms(id), practitioner_profile_id uuid not null references public.profiles(id),
  routine_id uuid references public.training_routines(id), workout_template_id uuid references public.workout_templates(id), current_position smallint not null default 1 check(current_position between 1 and 4),
  prescription_snapshot jsonb not null, starts_on date, ends_on date check(ends_on is null or starts_on is null or ends_on >= starts_on), active boolean not null default true,
  assigned_by uuid not null references public.profiles(id), created_at timestamptz not null default now(), ended_at timestamptz,
  check ((routine_id is null) <> (workout_template_id is null))
);
create unique index workout_assignments_one_current on public.workout_assignments(practitioner_profile_id) where active and ended_at is null;
create table public.workout_executions (
  id uuid primary key default gen_random_uuid(), gym_id uuid not null references public.gyms(id), practitioner_profile_id uuid not null references public.profiles(id), assignment_id uuid not null references public.workout_assignments(id),
  status public.workout_execution_status not null default 'in_progress', started_at timestamptz not null default now(), completed_at timestamptz, duration_seconds integer check(duration_seconds is null or duration_seconds >= 0),
  workout_snapshot jsonb not null, attendance_id uuid references public.attendance_records(id), created_at timestamptz not null default now(), check((status = 'completed') = (completed_at is not null))
);
create unique index workout_executions_one_open on public.workout_executions(practitioner_profile_id) where status = 'in_progress';
create table public.workout_execution_blocks (
  id uuid primary key default gen_random_uuid(), execution_id uuid not null references public.workout_executions(id) on delete cascade, block_snapshot jsonb not null,
  completed_at timestamptz not null default now(), note text
);
create unique index workout_execution_blocks_one_block on public.workout_execution_blocks(execution_id, (block_snapshot ->> 'id'));

alter table public.exercise_catalog enable row level security;
alter table public.exercise_muscles enable row level security;
alter table public.exercise_movement_patterns enable row level security;
alter table public.workout_templates enable row level security;
alter table public.workout_blocks enable row level security;
alter table public.workout_block_exercises enable row level security;
alter table public.training_routines enable row level security;
alter table public.training_routine_items enable row level security;
alter table public.workout_assignments enable row level security;
alter table public.workout_executions enable row level security;
alter table public.workout_execution_blocks enable row level security;

create or replace function private.can_manage_practitioner(target_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.profiles actor join public.profiles target on target.id=target_id and target.gym_id=actor.gym_id where actor.auth_user_id=(select auth.uid()) and actor.active and target.active and (actor.role='owner' or (actor.role='trainer' and exists(select 1 from public.trainer_assignments ta where ta.trainer_profile_id=actor.id and ta.member_profile_id=target.id and ta.ended_at is null))))
$$;
create policy exercise_read on public.exercise_catalog for select to authenticated using ((select private.current_profile_id()) is not null and (active or exists(select 1 from public.profiles p where p.auth_user_id=(select auth.uid()) and p.role='owner' and p.gym_id=exercise_catalog.gym_id)));
create policy exercise_muscle_read on public.exercise_muscles for select to authenticated using (exists(select 1 from public.exercise_catalog e where e.id=exercise_id and e.gym_id=(select private.current_gym_id())));
create policy exercise_pattern_read on public.exercise_movement_patterns for select to authenticated using (exists(select 1 from public.exercise_catalog e where e.id=exercise_id and e.gym_id=(select private.current_gym_id())));
create policy template_read on public.workout_templates for select to authenticated using ((select private.current_profile_id()) is not null and (status <> 'archived' or exists(select 1 from public.profiles p where p.auth_user_id=(select auth.uid()) and p.role='owner' and p.gym_id=workout_templates.gym_id)));
create policy block_read on public.workout_blocks for select to authenticated using (exists(select 1 from public.workout_templates t where t.id=workout_template_id and t.gym_id=(select private.current_gym_id())));
create policy block_exercise_read on public.workout_block_exercises for select to authenticated using (exists(select 1 from public.workout_blocks b join public.workout_templates t on t.id=b.workout_template_id where b.id=workout_block_id and t.gym_id=(select private.current_gym_id())));
create policy routine_read on public.training_routines for select to authenticated using (gym_id=(select private.current_gym_id()));
create policy routine_item_read on public.training_routine_items for select to authenticated using (exists(select 1 from public.training_routines r where r.id=routine_id and r.gym_id=(select private.current_gym_id())));
create policy assignment_read on public.workout_assignments for select to authenticated using ((select private.can_access_profile(practitioner_profile_id)));
create policy execution_read on public.workout_executions for select to authenticated using ((select private.can_access_profile(practitioner_profile_id)));
create policy execution_block_read on public.workout_execution_blocks for select to authenticated using (exists(select 1 from public.workout_executions e where e.id=execution_id and (select private.can_access_profile(e.practitioner_profile_id))));
revoke all on public.exercise_catalog,public.exercise_muscles,public.exercise_movement_patterns,public.workout_templates,public.workout_blocks,public.workout_block_exercises,public.training_routines,public.training_routine_items,public.workout_assignments,public.workout_executions,public.workout_execution_blocks from public,anon,authenticated;
grant select on public.exercise_catalog,public.exercise_muscles,public.exercise_movement_patterns,public.workout_templates,public.workout_blocks,public.workout_block_exercises,public.training_routines,public.training_routine_items,public.workout_assignments,public.workout_executions,public.workout_execution_blocks to authenticated;
grant all on public.exercise_catalog,public.exercise_muscles,public.exercise_movement_patterns,public.workout_templates,public.workout_blocks,public.workout_block_exercises,public.training_routines,public.training_routine_items,public.workout_assignments,public.workout_executions,public.workout_execution_blocks to service_role;

create function public.assign_workout(actor_auth_user uuid, requested_practitioner uuid, requested_template uuid default null, requested_routine uuid default null, requested_starts date default null, requested_ends date default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles; selected_template uuid; selected_gym uuid; snapshot jsonb; assigned uuid;
begin
 select * into actor from public.profiles where auth_user_id=actor_auth_user and active and role in ('owner','trainer');
 select * into target from public.profiles where id=requested_practitioner and role='member' and active and gym_id=actor.gym_id;
 if actor.id is null or target.id is null or ((requested_template is null) = (requested_routine is null)) then raise exception 'not_authorized' using errcode='42501'; end if;
 if actor.role='trainer' and not exists(select 1 from public.trainer_assignments ta where ta.trainer_profile_id=actor.id and ta.member_profile_id=target.id and ta.ended_at is null) then raise exception 'not_authorized' using errcode='42501'; end if;
 if requested_template is not null then selected_template:=requested_template; else select workout_template_id into selected_template from public.training_routine_items where routine_id=requested_routine and position=1; end if;
 select gym_id into selected_gym from public.workout_templates where id=selected_template and status='active';
 if selected_gym is null or selected_gym<>actor.gym_id then raise exception 'invalid_template' using errcode='22023'; end if;
 select jsonb_build_object('template_id',t.id,'title',t.title,'objective',t.objective,'tier',t.tier,'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'type',b.block_type,'subtitle',b.subtitle,'notes',b.notes,'position',b.position,'exercises',coalesce((select jsonb_agg(jsonb_build_object('id',be.id,'exercise_id',e.id,'name',e.name,'unit',e.primary_unit,'sets',be.sets,'repetitions',be.repetitions,'suggested_load',be.suggested_load,'rpe',be.rpe,'duration_seconds',be.duration_seconds,'distance_meters',be.distance_meters,'rest_seconds',be.rest_seconds,'side',be.side,'notes',be.notes) order by be.position) from public.workout_block_exercises be join public.exercise_catalog e on e.id=be.exercise_id where be.workout_block_id=b.id),'[]'::jsonb)) order by b.position) from public.workout_blocks b where b.workout_template_id=t.id),'[]'::jsonb)) into snapshot from public.workout_templates t where t.id=selected_template;
 update public.workout_assignments set active=false,ended_at=now() where practitioner_profile_id=target.id and active and ended_at is null;
 insert into public.workout_assignments(gym_id,practitioner_profile_id,routine_id,workout_template_id,current_position,prescription_snapshot,starts_on,ends_on,assigned_by) values(actor.gym_id,target.id,requested_routine,requested_template,1,snapshot,requested_starts,requested_ends,actor.id) returning id into assigned;
 insert into public.audit_events(gym_id,actor_profile_id,event_type,target_profile_id,details) values(actor.gym_id,actor.id,'workout_assigned',target.id,jsonb_build_object('assignment_id',assigned));
 return assigned;
end $$;

create function public.start_workout_execution(actor_auth_user uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; assignment public.workout_assignments; execution uuid; selected_template uuid; snapshot jsonb;
begin
 select * into actor from public.profiles where auth_user_id=actor_auth_user and role='member' and active;
 if actor.id is null then raise exception 'not_authorized' using errcode='42501'; end if;
 select * into assignment from public.workout_assignments where practitioner_profile_id=actor.id and active and ended_at is null and (starts_on is null or starts_on<=current_date) and (ends_on is null or ends_on>=current_date) for update;
 if assignment.id is null then raise exception 'assignment_unavailable' using errcode='42501'; end if;
 select id into execution from public.workout_executions where practitioner_profile_id=actor.id and status='in_progress'; if execution is not null then raise exception 'execution_already_open' using errcode='42501'; end if;
 if assignment.routine_id is null then snapshot:=assignment.prescription_snapshot; else select workout_template_id into selected_template from public.training_routine_items where routine_id=assignment.routine_id and position=assignment.current_position; select jsonb_build_object('template_id',t.id,'title',t.title,'objective',t.objective,'tier',t.tier,'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'type',b.block_type,'subtitle',b.subtitle,'notes',b.notes,'position',b.position,'exercises',coalesce((select jsonb_agg(jsonb_build_object('id',be.id,'exercise_id',e.id,'name',e.name,'unit',e.primary_unit,'sets',be.sets,'repetitions',be.repetitions,'suggested_load',be.suggested_load,'rpe',be.rpe,'duration_seconds',be.duration_seconds,'distance_meters',be.distance_meters,'rest_seconds',be.rest_seconds,'side',be.side,'notes',be.notes) order by be.position) from public.workout_block_exercises be join public.exercise_catalog e on e.id=be.exercise_id where be.workout_block_id=b.id),'[]'::jsonb)) order by b.position) from public.workout_blocks b where b.workout_template_id=t.id),'[]'::jsonb)) into snapshot from public.workout_templates t where t.id=selected_template; end if;
 insert into public.workout_executions(gym_id,practitioner_profile_id,assignment_id,workout_snapshot) values(actor.gym_id,actor.id,assignment.id,snapshot) returning id into execution; return execution;
end $$;

create function public.complete_workout_block(actor_auth_user uuid, requested_execution uuid, requested_block text, requested_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; execution public.workout_executions; block jsonb;
begin
 select * into actor from public.profiles where auth_user_id=actor_auth_user and role='member' and active;
 select * into execution from public.workout_executions where id=requested_execution and practitioner_profile_id=actor.id and status='in_progress' for update;
 if actor.id is null or execution.id is null then raise exception 'not_authorized' using errcode='42501'; end if;
 select value into block from jsonb_array_elements(execution.workout_snapshot->'blocks') where value->>'id'=requested_block;
 if block is null then raise exception 'invalid_block' using errcode='22023'; end if;
 insert into public.workout_execution_blocks(execution_id,block_snapshot,note) values(execution.id,block,nullif(trim(requested_note),'')) on conflict (execution_id,(block_snapshot->>'id')) do update set note=excluded.note,completed_at=now();
end $$;

create function public.complete_workout_execution(actor_auth_user uuid, requested_execution uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; execution public.workout_executions; assignment public.workout_assignments; existing_attendance public.attendance_records; attendance uuid; next_count integer;
begin
 select * into actor from public.profiles where auth_user_id=actor_auth_user and role='member' and active;
 select * into execution from public.workout_executions where id=requested_execution and practitioner_profile_id=actor.id and status='in_progress' for update;
 if actor.id is null or execution.id is null then raise exception 'not_authorized' using errcode='42501'; end if;
 select * into assignment from public.workout_assignments where id=execution.assignment_id and active and ended_at is null for update;
 if assignment.id is null then raise exception 'assignment_unavailable' using errcode='42501'; end if;
 select * into existing_attendance from public.attendance_records where practitioner_profile_id=actor.id and attendance_day=(now() at time zone 'America/Sao_Paulo')::date order by created_at limit 1 for update;
 if existing_attendance.id is null then
   insert into public.attendance_records(gym_id,practitioner_profile_id,attendance_day,trained_at,origin) values(actor.gym_id,actor.id,(now() at time zone 'America/Sao_Paulo')::date,now(),'training_completion') returning id into attendance;
 else attendance:=existing_attendance.id; end if;
 update public.workout_executions set status='completed',completed_at=now(),duration_seconds=greatest(0,extract(epoch from now()-started_at)::integer),attendance_id=attendance where id=execution.id;
 if assignment.routine_id is not null then select count(*) into next_count from public.training_routine_items where routine_id=assignment.routine_id; update public.workout_assignments set current_position=(assignment.current_position % next_count)+1 where id=assignment.id; end if;
 insert into public.audit_events(gym_id,actor_profile_id,event_type,target_profile_id,details) values(actor.gym_id,actor.id,'workout_completed',actor.id,jsonb_build_object('execution_id',execution.id,'attendance_linked',existing_attendance.id is not null));
 return attendance;
end $$;
revoke all on function public.complete_workout_execution(uuid,uuid) from public,anon,authenticated;
revoke all on function public.assign_workout(uuid,uuid,uuid,uuid,date,date) from public,anon,authenticated;
revoke all on function public.start_workout_execution(uuid) from public,anon,authenticated;
revoke all on function public.complete_workout_block(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.complete_workout_execution(uuid,uuid) to service_role;
grant execute on function public.assign_workout(uuid,uuid,uuid,uuid,date,date) to service_role;
grant execute on function public.start_workout_execution(uuid) to service_role;
grant execute on function public.complete_workout_block(uuid,uuid,text,text) to service_role;

create or replace function private.template_snapshot(requested_template uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('template_id',t.id,'title',t.title,'objective',t.objective,'classification',t.classification,'tier',t.tier,'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'type',b.block_type,'subtitle',b.subtitle,'notes',b.notes,'position',b.position,'exercises',coalesce((select jsonb_agg(jsonb_build_object('id',be.id,'exercise_id',e.id,'name',e.name,'unit',e.primary_unit,'muscles',coalesce((select jsonb_agg(jsonb_build_object('name',em.muscle,'primary',em.is_primary) order by em.muscle) from public.exercise_muscles em where em.exercise_id=e.id),'[]'::jsonb),'movement_patterns',coalesce((select jsonb_agg(emp.movement_pattern order by emp.movement_pattern) from public.exercise_movement_patterns emp where emp.exercise_id=e.id),'[]'::jsonb),'sets',be.sets,'repetitions',be.repetitions,'suggested_load',be.suggested_load,'rpe',be.rpe,'duration_seconds',be.duration_seconds,'distance_meters',be.distance_meters,'rest_seconds',be.rest_seconds,'side',be.side,'notes',be.notes) order by be.position) from public.workout_block_exercises be join public.exercise_catalog e on e.id=be.exercise_id where be.workout_block_id=b.id),'[]'::jsonb)) order by b.position) from public.workout_blocks b where b.workout_template_id=t.id),'[]'::jsonb))
 from public.workout_templates t where t.id=requested_template;
$$;

create or replace function public.assign_workout(actor_auth_user uuid, requested_practitioner uuid, requested_template uuid default null, requested_routine uuid default null, requested_starts date default null, requested_ends date default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles; selected_gym uuid; snapshot jsonb; assigned uuid;
begin
 select * into actor from public.profiles where auth_user_id=actor_auth_user and active and role in ('owner','trainer');
 select * into target from public.profiles where id=requested_practitioner and role='member' and active and gym_id=actor.gym_id;
 if actor.id is null or target.id is null or ((requested_template is null) = (requested_routine is null)) then raise exception 'not_authorized' using errcode='42501'; end if;
 if actor.role='trainer' and not exists(select 1 from public.trainer_assignments ta where ta.trainer_profile_id=actor.id and ta.member_profile_id=target.id and ta.ended_at is null) then raise exception 'not_authorized' using errcode='42501'; end if;
 if requested_template is not null then
   select gym_id into selected_gym from public.workout_templates where id=requested_template and status='active';
   snapshot:=private.template_snapshot(requested_template);
 else
   select r.gym_id into selected_gym from public.training_routines r where r.id=requested_routine and r.active;
   select jsonb_build_object('routine_id',requested_routine,'items',coalesce((select jsonb_agg(jsonb_build_object('position',ri.position,'template',private.template_snapshot(ri.workout_template_id)) order by ri.position) from public.training_routine_items ri where ri.routine_id=requested_routine),'[]'::jsonb)) into snapshot;
 end if;
 if selected_gym is null or selected_gym<>actor.gym_id then raise exception 'invalid_template' using errcode='22023'; end if;
 update public.workout_assignments set active=false,ended_at=now() where practitioner_profile_id=target.id and active and ended_at is null;
 insert into public.workout_assignments(gym_id,practitioner_profile_id,routine_id,workout_template_id,current_position,prescription_snapshot,starts_on,ends_on,assigned_by) values(actor.gym_id,target.id,requested_routine,requested_template,1,snapshot,requested_starts,requested_ends,actor.id) returning id into assigned;
 insert into public.audit_events(gym_id,actor_profile_id,event_type,target_profile_id,details) values(actor.gym_id,actor.id,'workout_assigned',target.id,jsonb_build_object('assignment_id',assigned));
 return assigned;
end $$;

create or replace function public.start_workout_execution(actor_auth_user uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; assignment public.workout_assignments; execution uuid; snapshot jsonb;
begin
 select * into actor from public.profiles where auth_user_id=actor_auth_user and role='member' and active;
 if actor.id is null then raise exception 'not_authorized' using errcode='42501'; end if;
 select * into assignment from public.workout_assignments where practitioner_profile_id=actor.id and active and ended_at is null and (starts_on is null or starts_on<=current_date) and (ends_on is null or ends_on>=current_date) for update;
 if assignment.id is null then raise exception 'assignment_unavailable' using errcode='42501'; end if;
 select id into execution from public.workout_executions where practitioner_profile_id=actor.id and status='in_progress'; if execution is not null then raise exception 'execution_already_open' using errcode='42501'; end if;
 if assignment.routine_id is null then snapshot:=assignment.prescription_snapshot; else select item->'template' into snapshot from jsonb_array_elements(assignment.prescription_snapshot->'items') item where (item->>'position')::integer=assignment.current_position; end if;
 if snapshot is null then raise exception 'snapshot_unavailable' using errcode='22023'; end if;
 insert into public.workout_executions(gym_id,practitioner_profile_id,assignment_id,workout_snapshot) values(actor.gym_id,actor.id,assignment.id,snapshot) returning id into execution;
 return execution;
end $$;

-- The browser never writes a model directly.  This RPC owns the complete
-- replacement of its mutable draft; existing assignments already reference a
-- JSON snapshot and therefore remain immutable.
create or replace function public.save_workout_template(actor_auth_user uuid, requested_template uuid, draft jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; saved uuid; item jsonb; block_id uuid; exercise jsonb; pos integer:=0; exercise_pos integer;
begin
 select * into actor from public.profiles where auth_user_id=actor_auth_user and active and role in ('owner','trainer');
 if actor.id is null or jsonb_typeof(draft->'blocks') <> 'array' or coalesce(length(trim(draft->>'title')),0)<2 then raise exception 'not_authorized' using errcode='42501'; end if;
 if requested_template is null then
   insert into public.workout_templates(gym_id,title,objective,classification,tier,status,created_by)
   values(actor.gym_id,trim(draft->>'title'),nullif(trim(draft->>'objective'),''),nullif(trim(draft->>'classification'),''),coalesce((draft->>'tier')::public.workout_tier,'squire'),coalesce((draft->>'status')::public.workout_status,'draft'),actor.id) returning id into saved;
 else
   select id into saved from public.workout_templates where id=requested_template and gym_id=actor.gym_id and (actor.role='owner' or created_by=actor.id);
   if saved is null then raise exception 'not_authorized' using errcode='42501'; end if;
   update public.workout_templates set title=trim(draft->>'title'),objective=nullif(trim(draft->>'objective'),''),classification=nullif(trim(draft->>'classification'),''),tier=coalesce((draft->>'tier')::public.workout_tier,'squire'),status=coalesce((draft->>'status')::public.workout_status,'draft'),updated_at=now() where id=saved;
   delete from public.workout_blocks where workout_template_id=saved;
 end if;
 for item in select value from jsonb_array_elements(draft->'blocks') loop
   pos:=pos+1;
   insert into public.workout_blocks(workout_template_id,block_type,subtitle,notes,position) values(saved,item->>'type',nullif(trim(item->>'subtitle'),''),nullif(trim(item->>'notes'),''),pos) returning id into block_id;
   exercise_pos:=0;
   for exercise in select value from jsonb_array_elements(coalesce(item->'exercises','[]'::jsonb)) loop
     exercise_pos:=exercise_pos+1;
     if not exists(select 1 from public.exercise_catalog e where e.id=(exercise->>'exerciseId')::uuid and e.gym_id=actor.gym_id and e.active) then raise exception 'invalid_exercise' using errcode='22023'; end if;
     insert into public.workout_block_exercises(workout_block_id,exercise_id,position,sets,repetitions,suggested_load,rpe,duration_seconds,distance_meters,rest_seconds,side,notes)
     values(block_id,(exercise->>'exerciseId')::uuid,exercise_pos,nullif(exercise->>'sets','')::smallint,nullif(exercise->>'repetitions',''),nullif(exercise->>'suggestedLoad',''),nullif(exercise->>'rpe','')::numeric,nullif(exercise->>'durationSeconds','')::integer,nullif(exercise->>'distanceMeters','')::integer,nullif(exercise->>'restSeconds','')::integer,nullif(exercise->>'side',''),nullif(exercise->>'notes',''));
   end loop;
 end loop;
 return saved;
end $$;

create or replace function public.save_training_routine(actor_auth_user uuid, requested_routine uuid, draft jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; saved uuid; template_id uuid; pos integer:=0;
begin
 select * into actor from public.profiles where auth_user_id=actor_auth_user and active and role in ('owner','trainer');
 if actor.id is null or jsonb_typeof(draft->'templateIds') <> 'array' or jsonb_array_length(draft->'templateIds') not between 2 and 4 or coalesce(length(trim(draft->>'title')),0)<2 then raise exception 'not_authorized' using errcode='42501'; end if;
 if requested_routine is null then insert into public.training_routines(gym_id,title,starts_on,ends_on,status,active,created_by) values(actor.gym_id,trim(draft->>'title'),nullif(draft->>'startsOn','')::date,nullif(draft->>'endsOn','')::date,coalesce((draft->>'status')::public.workout_status,'draft'),coalesce((draft->>'status')::public.workout_status,'draft')='active',actor.id) returning id into saved;
 else select id into saved from public.training_routines where id=requested_routine and gym_id=actor.gym_id and (actor.role='owner' or created_by=actor.id); if saved is null then raise exception 'not_authorized' using errcode='42501'; end if; update public.training_routines set title=trim(draft->>'title'),starts_on=nullif(draft->>'startsOn','')::date,ends_on=nullif(draft->>'endsOn','')::date,status=coalesce((draft->>'status')::public.workout_status,'draft'),active=coalesce((draft->>'status')::public.workout_status,'draft')='active',updated_at=now() where id=saved; delete from public.training_routine_items where routine_id=saved; end if;
 for template_id in select value::text::uuid from jsonb_array_elements_text(draft->'templateIds') loop pos:=pos+1; if not exists(select 1 from public.workout_templates where id=template_id and gym_id=actor.gym_id and status='active') then raise exception 'invalid_template' using errcode='22023'; end if; insert into public.training_routine_items(routine_id,workout_template_id,position) values(saved,template_id,pos); end loop;
 return saved;
end $$;

revoke all on function public.save_workout_template(uuid,uuid,jsonb), public.save_training_routine(uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.save_workout_template(uuid,uuid,jsonb), public.save_training_routine(uuid,uuid,jsonb) to service_role;
