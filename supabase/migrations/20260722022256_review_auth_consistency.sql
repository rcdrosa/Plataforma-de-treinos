alter table public.pin_credentials
  add column reset_state text not null default 'active'
    check (reset_state in ('active', 'pending', 'recovery_required')),
  add column reset_operation_id uuid,
  add column pending_version bigint;

create table public.pin_reset_operations (
  id uuid primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  actor_profile_id uuid not null references public.profiles(id),
  previous_version bigint not null,
  pending_version bigint not null,
  state text not null check (state in ('pending', 'completed', 'recovery_required', 'rolled_back', 'superseded')),
  failure_stage text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index pin_reset_operations_profile_created on public.pin_reset_operations(profile_id, created_at desc);

create table public.portal_lookup_attempts (
  id bigint generated always as identity primary key,
  origin_hash text not null check (char_length(origin_hash) = 64),
  matched boolean not null,
  attempted_at timestamptz not null default now()
);
create index portal_lookup_attempts_origin_time on public.portal_lookup_attempts(origin_hash, attempted_at desc);

create table public.portal_profile_selections (
  token_hash text primary key check (char_length(token_hash) = 64),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  role public.terra_role not null check (role in ('member', 'trainer')),
  origin_hash text not null check (char_length(origin_hash) = 64),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index portal_profile_selections_expiry on public.portal_profile_selections(expires_at);

alter table public.pin_reset_operations enable row level security;
alter table public.portal_lookup_attempts enable row level security;
alter table public.portal_profile_selections enable row level security;
revoke all on public.pin_reset_operations, public.portal_lookup_attempts, public.portal_profile_selections from public, anon, authenticated;
grant all on public.pin_reset_operations, public.portal_lookup_attempts, public.portal_profile_selections to service_role;
grant usage, select on all sequences in schema public to service_role;

create or replace function private.current_session_is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions s
    where s.id = nullif((select auth.jwt() ->> 'session_id'), '')::uuid
      and s.user_id = (select auth.uid())
      and (s.not_after is null or s.not_after > now())
      and not exists (
        select 1 from public.profiles p
        join public.pin_credentials pc on pc.profile_id = p.id
        where p.auth_user_id = s.user_id and pc.reset_state <> 'active'
      )
  )
$$;

revoke all on function public.portal_profiles(text, public.terra_role) from anon, authenticated;
grant execute on function public.portal_profiles(text, public.terra_role) to service_role;

create function public.prepare_pin_reset(
  requested_profile uuid, actor_auth_user uuid, requested_operation uuid, requested_failure text default null
)
returns table (target_auth_user_id uuid, next_version bigint)
language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles; credential public.pin_credentials;
begin
  select p.* into actor from public.profiles p where p.auth_user_id = actor_auth_user and p.role = 'owner' and p.active;
  select * into target from public.profiles where id = requested_profile and gym_id = actor.gym_id and role in ('member','trainer') and active;
  if actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  select * into credential from public.pin_credentials where profile_id = target.id for update;
  if credential.profile_id is null then raise exception 'credential_missing' using errcode = 'P0001'; end if;
  if requested_failure = 'pin_credentials' then raise exception 'injected_pin_credentials'; end if;
  update public.pin_reset_operations set state = 'superseded', completed_at = now()
    where profile_id = target.id and state in ('pending', 'recovery_required');
  insert into public.pin_reset_operations(id, profile_id, actor_profile_id, previous_version, pending_version, state)
    values (requested_operation, target.id, actor.id, credential.credential_version, credential.credential_version + 1, 'pending');
  update public.pin_credentials set reset_state = 'pending', reset_operation_id = requested_operation,
    pending_version = credential.credential_version + 1 where profile_id = target.id;
  if requested_failure = 'credential_version' then raise exception 'injected_credential_version'; end if;
  return query select target.auth_user_id, credential.credential_version + 1;
end
$$;

create function public.finalize_pin_reset(requested_operation uuid, requested_failure text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare operation public.pin_reset_operations; actor public.profiles;
begin
  select * into operation from public.pin_reset_operations where id = requested_operation and state = 'pending' for update;
  if operation.id is null then raise exception 'invalid_operation'; end if;
  select * into actor from public.profiles where id = operation.actor_profile_id;
  update public.pin_credentials set credential_version = operation.pending_version, changed_at = now(),
    changed_by = operation.actor_profile_id, reset_state = 'active', reset_operation_id = null, pending_version = null
    where profile_id = operation.profile_id and reset_operation_id = operation.id;
  if not found then raise exception 'credential_sync_failed'; end if;
  if requested_failure = 'audit' then raise exception 'injected_audit'; end if;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id)
    values (actor.gym_id, actor.id, 'pin_reset', operation.profile_id);
  update public.pin_reset_operations set state = 'completed', completed_at = now() where id = operation.id;
end
$$;

create function public.abort_pin_reset(requested_operation uuid, auth_was_changed boolean, requested_stage text)
returns void language plpgsql security definer set search_path = '' as $$
declare operation public.pin_reset_operations; actor public.profiles;
begin
  select * into operation from public.pin_reset_operations where id = requested_operation and state = 'pending' for update;
  if operation.id is null then return; end if;
  select * into actor from public.profiles where id = operation.actor_profile_id;
  if auth_was_changed then
    update public.pin_credentials set reset_state = 'recovery_required'
      where profile_id = operation.profile_id and reset_operation_id = operation.id;
    update public.pin_reset_operations set state = 'recovery_required', failure_stage = requested_stage where id = operation.id;
  else
    update public.pin_credentials set reset_state = 'active', reset_operation_id = null, pending_version = null
      where profile_id = operation.profile_id and reset_operation_id = operation.id;
    update public.pin_reset_operations set state = 'rolled_back', failure_stage = requested_stage, completed_at = now() where id = operation.id;
  end if;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id, details)
    values (actor.gym_id, actor.id, 'pin_reset_failed', operation.profile_id, jsonb_build_object('stage', requested_stage));
end
$$;

create function public.create_managed_profile(
  actor_auth_user uuid, requested_profile uuid, requested_auth_user uuid, requested_email text,
  requested_role public.terra_role, requested_display_name text, requested_alias text, requested_failure text default null
)
returns table (id uuid, display_name text, portal_alias text, role public.terra_role)
language plpgsql security definer set search_path = '' as $$
declare actor public.profiles;
begin
  select p.* into actor from public.profiles p where p.auth_user_id = actor_auth_user and p.role = 'owner' and p.active;
  if actor.id is null or requested_role not in ('member','trainer') then raise exception 'not_authorized' using errcode = '42501'; end if;
  insert into public.profiles(id, gym_id, auth_user_id, role, display_name, portal_alias)
    values (requested_profile, actor.gym_id, requested_auth_user, requested_role, requested_display_name, requested_alias);
  insert into public.pin_credentials(profile_id, auth_email, changed_by) values (requested_profile, requested_email, actor.id);
  if requested_failure = 'audit' then raise exception 'injected_audit'; end if;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id, details)
    values (actor.gym_id, actor.id, 'profile_created', requested_profile, jsonb_build_object('role', requested_role));
  return query select requested_profile, requested_display_name, requested_alias, requested_role;
end
$$;

create function public.update_managed_profile(
  actor_auth_user uuid, requested_profile uuid, requested_display_name text, requested_alias text, requested_failure text default null
)
returns table (id uuid, display_name text, portal_alias text, role public.terra_role)
language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles;
begin
  select p.* into actor from public.profiles p where p.auth_user_id = actor_auth_user and p.role = 'owner' and p.active;
  select p.* into target from public.profiles p where p.id = requested_profile and p.gym_id = actor.gym_id and p.role in ('member','trainer') and p.active for update;
  if actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.profiles p set display_name = requested_display_name, portal_alias = requested_alias, updated_at = now() where p.id = target.id;
  if requested_failure = 'audit' then raise exception 'injected_audit'; end if;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id, details)
    values (actor.gym_id, actor.id, 'profile_updated', target.id, jsonb_build_object('fields', array['display_name','portal_alias']));
  return query select target.id, requested_display_name, requested_alias, target.role;
end
$$;

revoke all on function public.prepare_pin_reset(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.finalize_pin_reset(uuid, text) from public, anon, authenticated;
revoke all on function public.abort_pin_reset(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.create_managed_profile(uuid, uuid, uuid, text, public.terra_role, text, text, text) from public, anon, authenticated;
revoke all on function public.update_managed_profile(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.prepare_pin_reset(uuid, uuid, uuid, text) to service_role;
grant execute on function public.finalize_pin_reset(uuid, text) to service_role;
grant execute on function public.abort_pin_reset(uuid, boolean, text) to service_role;
grant execute on function public.create_managed_profile(uuid, uuid, uuid, text, public.terra_role, text, text, text) to service_role;
grant execute on function public.update_managed_profile(uuid, uuid, text, text, text) to service_role;

comment on table public.pin_reset_operations is 'Server-only reset saga state; contains no PIN or derived password material.';
comment on table public.portal_profile_selections is 'Short-lived opaque public portal selections; tokens are stored only as SHA-256 hashes.';
