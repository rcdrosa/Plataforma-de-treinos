alter table public.portal_profile_selections
  add column use_count smallint not null default 0 check (use_count between 0 and 3),
  add column last_used_at timestamptz;

create unique index pin_reset_operations_one_pending_profile
  on public.pin_reset_operations(profile_id) where state = 'pending';

create table public.auth_compensation_incidents (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null,
  operation text not null check (operation = 'managed_profile_create'),
  status text not null check (status in ('disabled_pending_delete', 'delete_unconfirmed')),
  failure_stage text not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.auth_compensation_incidents enable row level security;
revoke all on public.auth_compensation_incidents from public, anon, authenticated;
grant all on public.auth_compensation_incidents to service_role;

create or replace function public.prepare_pin_reset(
  requested_profile uuid, actor_auth_user uuid, requested_operation uuid, requested_failure text default null
)
returns table (target_auth_user_id uuid, next_version bigint)
language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles; credential public.pin_credentials; pending_operation public.pin_reset_operations;
begin
  select p.* into actor from public.profiles p
    where p.auth_user_id = actor_auth_user and p.role = 'owner' and p.active;
  select * into target from public.profiles
    where id = requested_profile and gym_id = actor.gym_id and role in ('member','trainer') and active;
  if actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;

  select * into credential from public.pin_credentials where profile_id = target.id for update;
  if credential.profile_id is null then raise exception 'credential_missing' using errcode = 'P0001'; end if;
  if credential.reset_state = 'pending' then
    select * into pending_operation from public.pin_reset_operations
      where id = credential.reset_operation_id and state = 'pending' for update;
    if pending_operation.created_at >= now() - interval '10 minutes' then
      raise exception 'reset_in_progress' using errcode = '55P03';
    end if;
    update public.pin_reset_operations set state = 'recovery_required', failure_stage = 'worker_timeout', completed_at = now()
      where id = pending_operation.id;
    update public.pin_credentials set reset_state = 'recovery_required'
      where profile_id = target.id and reset_operation_id = pending_operation.id;
  end if;
  if requested_failure = 'pin_credentials' then raise exception 'injected_pin_credentials'; end if;

  update public.pin_reset_operations set state = 'superseded', completed_at = now()
    where profile_id = target.id and state = 'recovery_required';
  insert into public.pin_reset_operations(id, profile_id, actor_profile_id, previous_version, pending_version, state)
    values (requested_operation, target.id, actor.id, credential.credential_version, credential.credential_version + 1, 'pending');
  update public.pin_credentials set reset_state = 'pending', reset_operation_id = requested_operation,
    pending_version = credential.credential_version + 1 where profile_id = target.id;
  if requested_failure = 'credential_version' then raise exception 'injected_credential_version'; end if;
  return query select target.auth_user_id, credential.credential_version + 1;
end
$$;

create function public.pin_reset_operation_is_current(requested_operation uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pin_reset_operations operation
    join public.pin_credentials credential on credential.profile_id = operation.profile_id
    where operation.id = requested_operation and operation.state = 'pending'
      and credential.reset_state = 'pending' and credential.reset_operation_id = operation.id
  )
$$;

create or replace function public.finalize_pin_reset(requested_operation uuid, requested_failure text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare operation public.pin_reset_operations; actor public.profiles;
begin
  select * into operation from public.pin_reset_operations where id = requested_operation and state = 'pending' for update;
  if operation.id is null then raise exception 'invalid_operation'; end if;
  perform 1 from public.pin_credentials where profile_id = operation.profile_id
    and reset_state = 'pending' and reset_operation_id = operation.id for update;
  if not found then raise exception 'operation_not_current'; end if;
  select * into actor from public.profiles where id = operation.actor_profile_id;
  update public.pin_credentials set credential_version = operation.pending_version, changed_at = now(),
    changed_by = operation.actor_profile_id, reset_state = 'active', reset_operation_id = null, pending_version = null
    where profile_id = operation.profile_id and reset_operation_id = operation.id;
  if requested_failure = 'audit' then raise exception 'injected_audit'; end if;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id)
    values (actor.gym_id, actor.id, 'pin_reset', operation.profile_id);
  update public.pin_reset_operations set state = 'completed', completed_at = now() where id = operation.id;
end
$$;

drop function public.abort_pin_reset(uuid, boolean, text);
create function public.abort_pin_reset(requested_operation uuid, auth_was_changed boolean, requested_stage text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare operation public.pin_reset_operations; actor public.profiles;
begin
  select * into operation from public.pin_reset_operations where id = requested_operation and state = 'pending' for update;
  if operation.id is null then return false; end if;
  perform 1 from public.pin_credentials where profile_id = operation.profile_id
    and reset_state = 'pending' and reset_operation_id = operation.id for update;
  if not found then return false; end if;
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
  return true;
end
$$;

create function public.reserve_portal_lookup(requested_origin_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare recent_count bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('portal:' || requested_origin_hash, 0));
  delete from public.portal_lookup_attempts where attempted_at < now() - interval '24 hours';
  delete from public.portal_profile_selections where expires_at < now() - interval '1 hour';
  select count(*) into recent_count from public.portal_lookup_attempts
    where origin_hash = requested_origin_hash and attempted_at >= now() - interval '15 minutes';
  if recent_count >= 5 then return false; end if;
  insert into public.portal_lookup_attempts(origin_hash, matched) values (requested_origin_hash, false);
  return true;
end
$$;

create function public.complete_portal_lookup(requested_origin_hash text, requested_matched boolean)
returns void language sql security definer set search_path = '' as $$
  update public.portal_lookup_attempts set matched = requested_matched
  where id = (select id from public.portal_lookup_attempts where origin_hash = requested_origin_hash
    order by attempted_at desc, id desc limit 1)
$$;

create function public.reserve_pin_login(
  requested_token_hash text, requested_gym_code text, requested_role public.terra_role, requested_origin_hash text
)
returns table (allowed boolean, reason text, attempt_id bigint, profile_id uuid, gym_id uuid)
language plpgsql security definer set search_path = '' as $$
declare selection public.portal_profile_selections; selected_profile public.profiles;
  profile_origin_count bigint; profile_count bigint; origin_count bigint;
  profile_lock bigint; origin_lock bigint; new_attempt_id bigint;
begin
  select s.* into selection from public.portal_profile_selections s
  join public.gyms g on g.id = s.gym_id
  where s.token_hash = requested_token_hash and s.role = requested_role
    and s.origin_hash = requested_origin_hash and s.expires_at > now()
    and g.portal_code = requested_gym_code and g.active
  for update of s;
  if selection.token_hash is null or selection.use_count >= 3 then
    return query select false, 'invalid_selection'::text, null::bigint, null::uuid, null::uuid; return;
  end if;
  update public.portal_profile_selections set use_count = use_count + 1, last_used_at = now()
    where token_hash = selection.token_hash;
  select p.* into selected_profile from public.profiles p
    where p.id = selection.profile_id and p.gym_id = selection.gym_id and p.role = requested_role and p.active;
  if selected_profile.id is null then
    return query select false, 'invalid_selection'::text, null::bigint, null::uuid, null::uuid; return;
  end if;

  profile_lock := hashtextextended('profile:' || selected_profile.id::text, 0);
  origin_lock := hashtextextended('origin:' || requested_origin_hash, 0);
  perform pg_advisory_xact_lock(least(profile_lock, origin_lock));
  perform pg_advisory_xact_lock(greatest(profile_lock, origin_lock));
  select count(*) into profile_origin_count from public.pin_login_attempts a
    where a.profile_id = selected_profile.id and a.origin_hash = requested_origin_hash and not a.succeeded
      and a.attempted_at >= now() - interval '15 minutes';
  select count(*) into profile_count from public.pin_login_attempts a
    where a.profile_id = selected_profile.id and not a.succeeded and a.attempted_at >= now() - interval '15 minutes';
  select count(*) into origin_count from public.pin_login_attempts a
    where a.origin_hash = requested_origin_hash and not a.succeeded and a.attempted_at >= now() - interval '15 minutes';
  if profile_origin_count >= 5 or profile_count >= 10 or origin_count >= 20 then
    return query select false, 'rate_limited'::text, null::bigint, selected_profile.id, selected_profile.gym_id; return;
  end if;
  insert into public.pin_login_attempts(gym_id, profile_id, origin_hash, succeeded)
    values (selected_profile.gym_id, selected_profile.id, requested_origin_hash, false) returning id into new_attempt_id;
  return query select true, 'reserved'::text, new_attempt_id, selected_profile.id, selected_profile.gym_id;
end
$$;

create function public.complete_pin_login(requested_attempt bigint, was_successful boolean)
returns void language sql security definer set search_path = '' as $$
  update public.pin_login_attempts set succeeded = was_successful where id = requested_attempt
$$;

revoke all on function public.pin_reset_operation_is_current(uuid) from public, anon, authenticated;
revoke all on function public.abort_pin_reset(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.reserve_portal_lookup(text) from public, anon, authenticated;
revoke all on function public.complete_portal_lookup(text, boolean) from public, anon, authenticated;
revoke all on function public.reserve_pin_login(text, text, public.terra_role, text) from public, anon, authenticated;
revoke all on function public.complete_pin_login(bigint, boolean) from public, anon, authenticated;
grant execute on function public.pin_reset_operation_is_current(uuid) to service_role;
grant execute on function public.abort_pin_reset(uuid, boolean, text) to service_role;
grant execute on function public.reserve_portal_lookup(text) to service_role;
grant execute on function public.complete_portal_lookup(text, boolean) to service_role;
grant execute on function public.reserve_pin_login(text, text, public.terra_role, text) to service_role;
grant execute on function public.complete_pin_login(bigint, boolean) to service_role;

comment on table public.auth_compensation_incidents is 'Server-only reconciliation queue; contains Auth identifiers but no credentials.';
comment on function public.reserve_pin_login(text, text, public.terra_role, text) is 'Atomically consumes one of three selection attempts and reserves all Stage 3 PIN rate-limit dimensions.';
