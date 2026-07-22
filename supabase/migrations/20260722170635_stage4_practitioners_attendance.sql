create type public.practitioner_status as enum ('active', 'inactive', 'quarantine');
create type public.attendance_origin as enum ('training_completion', 'owner', 'trainer');

create table public.avatar_catalog (
  id text primary key check (id ~ '^[a-z0-9-]{3,80}$'),
  label text not null check (char_length(label) between 2 and 80),
  asset_path text not null check (asset_path ~ '^/avatars/[a-z0-9_./-]+[.](png|webp)$'),
  role_hint public.terra_role,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles add column avatar_id text references public.avatar_catalog(id);

create table public.practitioner_details (
  profile_id uuid primary key references public.profiles(id) on delete restrict,
  gym_id uuid not null references public.gyms(id),
  class_name text not null check (class_name in ('Forjador','Sábio','Aprendiz','Corredor','Lutador','Calis','Tank')),
  level smallint not null default 1 check (level between 1 and 99),
  operational_status public.practitioner_status not null default 'active',
  status_reason text check (status_reason is null or char_length(status_reason) <= 500),
  updated_at timestamptz not null default now(),
  check ((operational_status = 'active') or status_reason is null or char_length(trim(status_reason)) > 0)
);
create index practitioner_details_gym_status on public.practitioner_details(gym_id, operational_status, class_name, level);

create table public.profile_access_state (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  pin_change_required boolean not null default true,
  updated_at timestamptz not null default now()
);

create function private.create_profile_access_state()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role in ('member', 'trainer') then
    insert into public.profile_access_state(profile_id) values (new.id) on conflict (profile_id) do nothing;
  end if;
  return new;
end
$$;
create trigger profiles_create_access_state
  after insert on public.profiles for each row execute function private.create_profile_access_state();

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id),
  practitioner_profile_id uuid not null references public.profiles(id) on delete restrict,
  attendance_day date not null,
  trained_at timestamptz not null,
  origin public.attendance_origin not null,
  recorded_by_profile_id uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  corrected_at timestamptz,
  corrected_by_profile_id uuid references public.profiles(id),
  correction_reason text check (correction_reason is null or char_length(correction_reason) <= 500),
  duplicate_confirmed boolean not null default false,
  check (
    (origin = 'training_completion' and recorded_by_profile_id is null)
    or (origin in ('owner', 'trainer') and recorded_by_profile_id is not null)
  ),
  check (not duplicate_confirmed or correction_reason is not null)
);
create unique index attendance_one_standard_per_day
  on public.attendance_records(practitioner_profile_id, attendance_day) where not duplicate_confirmed;
create index attendance_records_practitioner_recent on public.attendance_records(practitioner_profile_id, trained_at desc);

alter table public.avatar_catalog enable row level security;
alter table public.practitioner_details enable row level security;
alter table public.profile_access_state enable row level security;
alter table public.attendance_records enable row level security;

create or replace function private.can_access_profile(target_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles actor
    join public.profiles target on target.id = target_id and target.gym_id = actor.gym_id
    where actor.auth_user_id = (select auth.uid()) and actor.active
      and (select private.current_session_is_active())
      and (
        actor.role = 'owner'
        or (target.active and actor.id = target.id)
        or (target.active and actor.role = 'trainer' and target.role = 'member' and exists (
          select 1 from public.trainer_assignments ta
          where ta.trainer_profile_id = actor.id and ta.member_profile_id = target.id and ta.ended_at is null
        ))
      )
  )
$$;

create policy avatar_catalog_select_authorized on public.avatar_catalog for select to authenticated
  using ((select private.current_profile_id()) is not null and active);
create policy practitioner_details_select_authorized on public.practitioner_details for select to authenticated
  using ((select private.can_access_profile(profile_id)));
create policy profile_access_state_select_authorized on public.profile_access_state for select to authenticated
  using ((select private.can_access_profile(profile_id)));
create policy attendance_select_authorized on public.attendance_records for select to authenticated
  using ((select private.can_access_profile(practitioner_profile_id)));

revoke all on public.avatar_catalog, public.practitioner_details, public.profile_access_state, public.attendance_records from public, anon, authenticated;
grant select on public.avatar_catalog, public.practitioner_details, public.profile_access_state, public.attendance_records to authenticated;
grant all on public.avatar_catalog, public.practitioner_details, public.profile_access_state, public.attendance_records to service_role;

create function public.record_attendance(
  actor_auth_user uuid, requested_practitioner uuid, requested_at timestamptz,
  requested_origin public.attendance_origin, requested_duplicate boolean default false,
  requested_reason text default null
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles; record_id uuid; local_day date;
begin
  select p.* into actor from public.profiles p
    where p.auth_user_id = actor_auth_user and p.active and p.role in ('owner','trainer');
  select p.* into target from public.profiles p
    where p.id = requested_practitioner and p.gym_id = actor.gym_id and p.role = 'member' and p.active;
  if actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  if actor.role = 'trainer' and not exists (select 1 from public.trainer_assignments ta where ta.trainer_profile_id = actor.id and ta.member_profile_id = target.id and ta.ended_at is null) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if requested_origin not in ('owner','trainer') or (actor.role = 'owner' and requested_origin <> 'owner') or (actor.role = 'trainer' and requested_origin <> 'trainer') then
    raise exception 'invalid_origin' using errcode = '22023';
  end if;
  if requested_duplicate and nullif(trim(coalesce(requested_reason,'')), '') is null then raise exception 'duplicate_requires_reason' using errcode = '22023'; end if;
  local_day := (requested_at at time zone 'America/Sao_Paulo')::date;
  insert into public.attendance_records(gym_id, practitioner_profile_id, attendance_day, trained_at, origin, recorded_by_profile_id, duplicate_confirmed, correction_reason)
    values (actor.gym_id, target.id, local_day, requested_at, requested_origin, actor.id, requested_duplicate, nullif(trim(requested_reason),''))
    returning id into record_id;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id, details)
    values (actor.gym_id, actor.id, 'attendance_recorded', target.id, jsonb_build_object('origin', requested_origin, 'duplicate_confirmed', requested_duplicate));
  return record_id;
end
$$;

create function public.correct_attendance(
  actor_auth_user uuid, requested_attendance uuid, requested_at timestamptz, requested_reason text
)
returns void language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles; attendance public.attendance_records;
begin
  if nullif(trim(coalesce(requested_reason,'')), '') is null then raise exception 'correction_reason_required' using errcode = '22023'; end if;
  select * into attendance from public.attendance_records where id = requested_attendance for update;
  select * into actor from public.profiles where auth_user_id = actor_auth_user and active and role in ('owner','trainer');
  select * into target from public.profiles where id = attendance.practitioner_profile_id and gym_id = actor.gym_id and role = 'member';
  if attendance.id is null or actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  if actor.role = 'trainer' and not exists (select 1 from public.trainer_assignments ta where ta.trainer_profile_id = actor.id and ta.member_profile_id = target.id and ta.ended_at is null) then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.attendance_records set trained_at = requested_at, attendance_day = (requested_at at time zone 'America/Sao_Paulo')::date,
    corrected_at = now(), corrected_by_profile_id = actor.id, correction_reason = trim(requested_reason), updated_at = now() where id = attendance.id;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id, details)
    values (actor.gym_id, actor.id, 'attendance_corrected', target.id, jsonb_build_object('attendance_id', attendance.id));
end
$$;

create function public.record_training_completion(requested_practitioner uuid, requested_at timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.profiles; record_id uuid;
begin
  select * into target from public.profiles where id = requested_practitioner and role = 'member' and active;
  if target.id is null then raise exception 'invalid_practitioner' using errcode = '22023'; end if;
  insert into public.attendance_records(gym_id, practitioner_profile_id, attendance_day, trained_at, origin)
    values (target.gym_id, target.id, (requested_at at time zone 'America/Sao_Paulo')::date, requested_at, 'training_completion') returning id into record_id;
  insert into public.audit_events(gym_id, event_type, target_profile_id, details)
    values (target.gym_id, 'attendance_training_completion', target.id, '{}'::jsonb);
  return record_id;
end
$$;

create function public.set_practitioner_status(actor_auth_user uuid, requested_practitioner uuid, requested_status public.practitioner_status, requested_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles;
begin
  select * into actor from public.profiles where auth_user_id = actor_auth_user and active and role = 'owner';
  select * into target from public.profiles where id = requested_practitioner and gym_id = actor.gym_id and role = 'member';
  if actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.practitioner_details set operational_status = requested_status, status_reason = nullif(trim(requested_reason),''), updated_at = now() where profile_id = target.id;
  update public.profiles set active = (requested_status = 'active'), updated_at = now() where id = target.id;
  if requested_status <> 'active' then perform public.revoke_profile_sessions(target.id); end if;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id, details)
    values (actor.gym_id, actor.id, 'practitioner_status_changed', target.id, jsonb_build_object('status', requested_status));
end
$$;

create function public.mark_initial_pin_changed(actor_auth_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor public.profiles;
begin
  select * into actor from public.profiles where auth_user_id = actor_auth_user and active and role in ('member','trainer');
  if actor.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.profile_access_state set pin_change_required = false, updated_at = now() where profile_id = actor.id;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id)
    values (actor.gym_id, actor.id, 'initial_pin_changed', actor.id);
end
$$;

revoke all on function public.record_attendance(uuid,uuid,timestamptz,public.attendance_origin,boolean,text) from public, anon, authenticated;
revoke all on function public.correct_attendance(uuid,uuid,timestamptz,text) from public, anon, authenticated;
revoke all on function public.record_training_completion(uuid,timestamptz) from public, anon, authenticated;
revoke all on function public.set_practitioner_status(uuid,uuid,public.practitioner_status,text) from public, anon, authenticated;
revoke all on function public.mark_initial_pin_changed(uuid) from public, anon, authenticated;
grant execute on function public.record_attendance(uuid,uuid,timestamptz,public.attendance_origin,boolean,text) to service_role;
grant execute on function public.correct_attendance(uuid,uuid,timestamptz,text) to service_role;
grant execute on function public.record_training_completion(uuid,timestamptz) to service_role;
grant execute on function public.set_practitioner_status(uuid,uuid,public.practitioner_status,text) to service_role;
grant execute on function public.mark_initial_pin_changed(uuid) to service_role;

insert into public.avatar_catalog(id,label,asset_path,role_hint) values
  ('mestre-ricardo','Mestre da Guilda','/avatars/forjador-male.png','owner'),
  ('conselheiro-forja','Conselheiro da Forja','/avatars/sabio-male.png','trainer'),
  ('forjador-01','Forjador','/avatars/forjador-female.png','member'),
  ('sabio-01','Sábio','/avatars/sabio-female.png','member'),
  ('aprendiz-01','Aprendiz','/avatars/aprendiz-female.png','member'),
  ('corredor-01','Corredor','/avatars/corredor-female.png','member'),
  ('lutador-01','Lutador','/avatars/lutador-female.png','member'),
  ('calis-01','Calis','/avatars/progression/calis-female-1.webp','member'),
  ('tank-01','Tank','/avatars/tank-female.png','member')
on conflict (id) do update set label = excluded.label, asset_path = excluded.asset_path, role_hint = excluded.role_hint, active = true;

comment on table public.attendance_records is 'Stage 4 attendance; only server-side functions can create or correct records.';
comment on function public.record_training_completion(uuid,timestamptz) is 'Server-only integration point for Stage 5; it is deliberately not callable by browser clients.';
