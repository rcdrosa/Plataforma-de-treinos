create extension if not exists pgcrypto with schema extensions;

create type public.terra_role as enum ('member', 'trainer', 'owner');

create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  portal_code text not null unique check (portal_code ~ '^[a-z0-9-]{4,40}$'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id),
  auth_user_id uuid not null unique references auth.users(id) on delete restrict,
  role public.terra_role not null,
  display_name text not null check (char_length(display_name) between 2 and 100),
  portal_alias text not null check (portal_alias ~ '^[a-z0-9-]{3,40}$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (gym_id, portal_alias),
  unique (id, gym_id),
  unique (id, gym_id, role)
);

create table public.trainer_assignments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id),
  member_profile_id uuid not null,
  member_role public.terra_role not null default 'member' check (member_role = 'member'),
  trainer_profile_id uuid not null,
  trainer_role public.terra_role not null default 'trainer' check (trainer_role = 'trainer'),
  assigned_by uuid not null references public.profiles(id),
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_by uuid references public.profiles(id),
  check (ended_at is null or ended_at >= assigned_at),
  foreign key (member_profile_id, gym_id, member_role)
    references public.profiles(id, gym_id, role),
  foreign key (trainer_profile_id, gym_id, trainer_role)
    references public.profiles(id, gym_id, role)
);

create unique index trainer_assignments_one_current_member
  on public.trainer_assignments(member_profile_id) where ended_at is null;
create index trainer_assignments_current_trainer
  on public.trainer_assignments(trainer_profile_id, member_profile_id) where ended_at is null;
create index profiles_gym_role on public.profiles(gym_id, role) where active;

-- The PIN itself is never persisted. Auth stores only its bcrypt password hash.
create table public.pin_credentials (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  auth_email text not null unique,
  credential_version bigint not null default 1,
  changed_at timestamptz not null default now(),
  changed_by uuid references public.profiles(id)
);

create table public.pin_login_attempts (
  id bigint generated always as identity primary key,
  gym_id uuid references public.gyms(id),
  profile_id uuid references public.profiles(id),
  origin_hash text not null check (char_length(origin_hash) = 64),
  succeeded boolean not null,
  attempted_at timestamptz not null default now()
);
create index pin_attempts_rate_limit
  on public.pin_login_attempts(profile_id, origin_hash, attempted_at desc);
create index pin_attempts_profile_rate_limit
  on public.pin_login_attempts(profile_id, attempted_at desc) where not succeeded;
create index pin_attempts_origin_rate_limit
  on public.pin_login_attempts(origin_hash, attempted_at desc) where not succeeded;

create table public.audit_events (
  id bigint generated always as identity primary key,
  gym_id uuid not null references public.gyms(id),
  actor_profile_id uuid references public.profiles(id),
  event_type text not null,
  target_profile_id uuid references public.profiles(id),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (not (details ?| array['pin', 'password', 'secret', 'token']))
);
create index audit_events_gym_created on public.audit_events(gym_id, created_at desc);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.current_session_is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions s
    where s.id = nullif((select auth.jwt() ->> 'session_id'), '')::uuid
      and s.user_id = (select auth.uid())
      and (s.not_after is null or s.not_after > now())
  )
$$;

create function private.current_profile_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.profiles
  where auth_user_id = (select auth.uid()) and active
    and (select private.current_session_is_active())
$$;

create function private.current_gym_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select gym_id from public.profiles
  where auth_user_id = (select auth.uid()) and active
    and (select private.current_session_is_active())
$$;

create function private.current_role()
returns public.terra_role language sql stable security definer set search_path = '' as $$
  select role from public.profiles
  where auth_user_id = (select auth.uid()) and active
    and (select private.current_session_is_active())
$$;

create function private.can_access_profile(target_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles actor
    join public.profiles target on target.id = target_id and target.gym_id = actor.gym_id
    where actor.auth_user_id = (select auth.uid()) and actor.active and target.active
      and (select private.current_session_is_active())
      and (
        actor.id = target.id
        or actor.role = 'owner'
        or (actor.role = 'trainer' and target.role = 'member' and exists (
          select 1 from public.trainer_assignments ta
          where ta.trainer_profile_id = actor.id
            and ta.member_profile_id = target.id and ta.ended_at is null
        ))
      )
  )
$$;

revoke all on function private.current_session_is_active() from public, anon, authenticated;
revoke all on function private.current_profile_id() from public, anon, authenticated;
revoke all on function private.current_gym_id() from public, anon, authenticated;
revoke all on function private.current_role() from public, anon, authenticated;
revoke all on function private.can_access_profile(uuid) from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.current_session_is_active() to authenticated;
grant execute on function private.current_profile_id() to authenticated;
grant execute on function private.current_gym_id() to authenticated;
grant execute on function private.current_role() to authenticated;
grant execute on function private.can_access_profile(uuid) to authenticated;

alter table public.gyms enable row level security;
alter table public.profiles enable row level security;
alter table public.trainer_assignments enable row level security;
alter table public.pin_credentials enable row level security;
alter table public.pin_login_attempts enable row level security;
alter table public.audit_events enable row level security;

create policy gyms_select_members on public.gyms for select to authenticated
  using (id = (select private.current_gym_id()));
create policy profiles_select_authorized on public.profiles for select to authenticated
  using ((select private.can_access_profile(id)));
create policy assignments_select_authorized on public.trainer_assignments for select to authenticated
  using (
    gym_id = (select private.current_gym_id()) and (
      (select private.current_role()) = 'owner'
      or trainer_profile_id = (select private.current_profile_id())
      or member_profile_id = (select private.current_profile_id())
    )
  );
create policy audit_owner_select on public.audit_events for select to authenticated
  using (gym_id = (select private.current_gym_id()) and (select private.current_role()) = 'owner');

revoke all on public.pin_credentials, public.pin_login_attempts from anon, authenticated;
revoke insert, update, delete on public.gyms, public.profiles, public.trainer_assignments, public.audit_events from anon, authenticated;
grant select on public.gyms, public.profiles, public.trainer_assignments, public.audit_events to authenticated;
grant all on public.gyms, public.profiles, public.trainer_assignments,
  public.pin_credentials, public.pin_login_attempts, public.audit_events to service_role;
grant usage, select on all sequences in schema public to service_role;

create function public.portal_profiles(requested_gym_code text, requested_role public.terra_role)
returns table (profile_id uuid, display_name text, portal_alias text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.portal_alias
  from public.profiles p
  join public.gyms g on g.id = p.gym_id
  where g.portal_code = lower(trim(requested_gym_code)) and g.active and p.active
    and p.role = requested_role and requested_role in ('member', 'trainer')
  order by p.display_name
  limit 100
$$;
revoke all on function public.portal_profiles(text, public.terra_role) from public;
grant execute on function public.portal_profiles(text, public.terra_role) to anon, authenticated;

create function public.transfer_member(requested_member uuid, requested_trainer uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles;
  current_assignment public.trainer_assignments;
  new_assignment_id uuid;
begin
  select * into actor from public.profiles
  where auth_user_id = (select auth.uid()) and active and role = 'owner'
    and (select private.current_session_is_active());
  if actor.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;

  perform 1 from public.profiles
  where id = requested_member and gym_id = actor.gym_id and role = 'member' and active;
  if not found then raise exception 'invalid_member' using errcode = '22023'; end if;
  perform 1 from public.profiles
  where id = requested_trainer and gym_id = actor.gym_id and role = 'trainer' and active;
  if not found then raise exception 'invalid_trainer' using errcode = '22023'; end if;

  select * into current_assignment from public.trainer_assignments
  where member_profile_id = requested_member and ended_at is null for update;
  if current_assignment.trainer_profile_id = requested_trainer then return current_assignment.id; end if;
  if current_assignment.id is not null then
    update public.trainer_assignments set ended_at = now(), ended_by = actor.id
    where id = current_assignment.id;
  end if;
  insert into public.trainer_assignments(gym_id, member_profile_id, trainer_profile_id, assigned_by)
  values (actor.gym_id, requested_member, requested_trainer, actor.id) returning id into new_assignment_id;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id, details)
  values (actor.gym_id, actor.id, 'member_transferred', requested_member,
    jsonb_build_object('from_trainer', current_assignment.trainer_profile_id, 'to_trainer', requested_trainer));
  return new_assignment_id;
end
$$;
revoke all on function public.transfer_member(uuid, uuid) from public, anon;
grant execute on function public.transfer_member(uuid, uuid) to authenticated;

create function public.record_pin_reset(requested_profile uuid, actor_auth_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles;
begin
  if actor_auth_user is distinct from (select auth.uid()) then
    raise exception 'invalid_actor' using errcode = '42501';
  end if;
  select * into actor from public.profiles where auth_user_id = actor_auth_user and role = 'owner' and active;
  select * into target from public.profiles where id = requested_profile and gym_id = actor.gym_id and role in ('member','trainer');
  if actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.pin_credentials set credential_version = credential_version + 1,
    changed_at = now(), changed_by = actor.id where profile_id = target.id;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id)
  values (actor.gym_id, actor.id, 'pin_reset', target.id);
end
$$;
revoke all on function public.record_pin_reset(uuid, uuid) from public, anon, authenticated;

create function public.revoke_profile_sessions(requested_profile uuid)
returns void language sql security definer set search_path = '' as $$
  delete from auth.sessions
  where user_id = (select auth_user_id from public.profiles where id = requested_profile)
$$;
revoke all on function public.revoke_profile_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_profile_sessions(uuid) to service_role;

comment on table public.pin_credentials is 'Server-only credential mapping. PIN material is stored only as Supabase Auth bcrypt hashes.';
comment on table public.trainer_assignments is 'Append-only assignment history; ended_at NULL denotes the single current assignment.';
