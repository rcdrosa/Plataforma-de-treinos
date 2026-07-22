create or replace function public.create_managed_profile(
  actor_auth_user uuid, requested_profile uuid, requested_auth_user uuid, requested_email text,
  requested_role public.terra_role, requested_display_name text, requested_alias text, requested_failure text default null
)
returns table (id uuid, display_name text, portal_alias text, role public.terra_role)
language plpgsql security definer set search_path = '' as $$
declare actor public.profiles;
begin
  select p.* into actor from public.profiles p where p.auth_user_id = actor_auth_user and p.role = 'owner' and p.active;
  if actor.id is null or requested_role not in ('member','trainer') then raise exception 'not_authorized' using errcode = '42501'; end if;
  insert into public.profiles(id, gym_id, auth_user_id, role, display_name, portal_alias, active)
    values (requested_profile, actor.gym_id, requested_auth_user, requested_role, requested_display_name, requested_alias, false);
  insert into public.pin_credentials(profile_id, auth_email, changed_by) values (requested_profile, requested_email, actor.id);
  if requested_failure = 'audit' then raise exception 'injected_audit'; end if;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id, details)
    values (actor.gym_id, actor.id, 'profile_created', requested_profile, jsonb_build_object('role', requested_role));
  return query select requested_profile, requested_display_name, requested_alias, requested_role;
end
$$;

create function public.activate_managed_profile(actor_auth_user uuid, requested_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles;
begin
  select p.* into actor from public.profiles p where p.auth_user_id = actor_auth_user and p.role = 'owner' and p.active;
  select p.* into target from public.profiles p where p.id = requested_profile and p.gym_id = actor.gym_id and p.role in ('member','trainer') and not p.active for update;
  if actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.profiles set active = true, updated_at = now() where id = target.id;
  insert into public.audit_events(gym_id, actor_profile_id, event_type, target_profile_id) values (actor.gym_id, actor.id, 'profile_activated', target.id);
end
$$;

create function public.deactivate_managed_profile(actor_auth_user uuid, requested_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; target public.profiles;
begin
  select p.* into actor from public.profiles p where p.auth_user_id = actor_auth_user and p.role = 'owner' and p.active;
  select p.* into target from public.profiles p where p.id = requested_profile and p.gym_id = actor.gym_id and p.role in ('member','trainer') and p.active for update;
  if actor.id is null or target.id is null then raise exception 'not_authorized' using errcode = '42501'; end if;
  update public.profiles set active = false, updated_at = now() where id = target.id;
end
$$;

revoke all on function public.create_managed_profile(uuid, uuid, uuid, text, public.terra_role, text, text, text) from public, anon, authenticated;
revoke all on function public.activate_managed_profile(uuid, uuid) from public, anon, authenticated;
revoke all on function public.deactivate_managed_profile(uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_managed_profile(uuid, uuid, uuid, text, public.terra_role, text, text, text) to service_role;
grant execute on function public.activate_managed_profile(uuid, uuid) to service_role;
grant execute on function public.deactivate_managed_profile(uuid, uuid) to service_role;

comment on function public.activate_managed_profile(uuid, uuid) is 'Server-only finalization for a managed profile whose Auth identity is still banned.';
