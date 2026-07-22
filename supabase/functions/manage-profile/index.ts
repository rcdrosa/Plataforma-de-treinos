import { adminClient, corsHeaders, derivePassword, json, testFailureStage } from "../_shared/security.ts";

const initialBan = "876000h";

function provisionalAuthPassword() {
  const entropy = crypto.getRandomValues(new Uint8Array(32));
  const encoded = btoa(String.fromCharCode(...entropy))
    .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  return `Tp!${encoded}`;
}

async function activateManagedIdentity(admin: ReturnType<typeof adminClient>, actorAuthUser: string, profileId: string, authUserId: string, pin: string, failureStage: string) {
  const password = await derivePassword(profileId, 1, pin);
  if (failureStage === "manage_activation_auth") throw new Error("injected_activation_auth_failure");
  const { error: prepareError } = await admin.auth.admin.updateUserById(authUserId, { password, ban_duration: initialBan });
  if (prepareError) throw new Error("activation_password_failed");
  if (failureStage === "manage_activation_sql") throw new Error("injected_activation_sql_failure");
  const { error: activateError } = await admin.rpc("activate_managed_profile", { actor_auth_user: actorAuthUser, requested_profile: profileId });
  if (activateError) throw new Error("activation_profile_failed");
  if (failureStage === "manage_unban") throw new Error("injected_unban_failure");
  const { error: unbanError } = await admin.auth.admin.updateUserById(authUserId, { ban_duration: "none" });
  if (unbanError) throw new Error("activation_unban_failed");
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  let createdUserId: string | null = null;
  let createdProfileId: string | null = null;
  let actorAuthUserId = "";
  let failureStage = "";
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const admin = adminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Não autorizado." }, 401);
    actorAuthUserId = authData.user.id;
    const { data: actor } = await admin.from("profiles").select("id,gym_id,role").eq("auth_user_id", authData.user.id).eq("active", true).maybeSingle();
    if (!actor || actor.role !== "owner") return json({ error: "Não autorizado." }, 403);
    const body = await request.json();
    const profileId = typeof body.profileId === "string" ? body.profileId : "";
    const role = body.role === "member" || body.role === "trainer" ? body.role : "";
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    const alias = typeof body.alias === "string" ? body.alias.trim().toLowerCase() : "";
    const pin = typeof body.pin === "string" ? body.pin : "";
    failureStage = testFailureStage(request);
    const injected = ["manage_audit", "manage_delete_user", "manage_compensation_all"].includes(failureStage) ? "audit" : null;
    const recovery = body.recover === true;
    if (profileId && recovery) {
      const { data: target } = await admin.from("profiles").select("id,gym_id,role,auth_user_id,active").eq("id", profileId).maybeSingle();
      if (!target || target.active || target.gym_id !== actor.gym_id || !["member", "trainer"].includes(target.role)) return json({ error: "Unauthorized." }, 403);
      const expectedLength = target.role === "member" ? 4 : 6;
      if (!new RegExp(`^\\d{${expectedLength}}$`).test(pin)) return json({ error: "Invalid data." }, 400);
      createdProfileId = target.id;
      await activateManagedIdentity(admin, authData.user.id, target.id, target.auth_user_id, pin, failureStage);
      return json({ ok: true });
    }
    if (profileId) {
      if (displayName.length < 2 || !/^[a-z0-9-]{3,40}$/.test(alias)) return json({ error: "Dados inválidos." }, 400);
      const { data: target } = await admin.from("profiles").select("id,gym_id,role").eq("id", profileId).eq("active", true).maybeSingle();
      if (!target || target.gym_id !== actor.gym_id || !["member", "trainer"].includes(target.role)) return json({ error: "Não autorizado." }, 403);
      const { data, error } = await admin.rpc("update_managed_profile", {
        actor_auth_user: authData.user.id, requested_profile: profileId, requested_display_name: displayName,
        requested_alias: alias, requested_failure: injected,
      });
      if (error || !data?.[0]) return json({ error: "Não foi possível concluir a operação." }, 500);
      return json({ profile: data[0] });
    }
    const expectedLength = role === "member" ? 4 : 6;
    if (!role || displayName.length < 2 || !/^[a-z0-9-]{3,40}$/.test(alias) || !new RegExp(`^\\d{${expectedLength}}$`).test(pin)) {
      return json({ error: "Dados inválidos." }, 400);
    }
    const newProfileId = crypto.randomUUID();
    const internalEmail = `${newProfileId}@pin.rpg-terra.invalid`;
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: internalEmail, password: provisionalAuthPassword(), ban_duration: initialBan,
      email_confirm: true, app_metadata: { terra_managed: true },
    });
    if (createError || !created.user) return json({ error: "Não foi possível concluir a operação." }, 500);
    createdUserId = created.user.id;
    const { data, error } = await admin.rpc("create_managed_profile", {
      actor_auth_user: authData.user.id, requested_profile: newProfileId, requested_auth_user: created.user.id,
      requested_email: internalEmail, requested_role: role, requested_display_name: displayName,
      requested_alias: alias, requested_failure: injected,
    });
    if (error || !data?.[0]) throw new Error("managed_profile_transaction_failed");
    createdProfileId = newProfileId;
    await activateManagedIdentity(admin, authData.user.id, newProfileId, created.user.id, pin, failureStage);
    return json({ profile: data[0] }, 201);
  } catch {
    if (createdProfileId && actorAuthUserId) {
      await adminClient().rpc("deactivate_managed_profile", {
        actor_auth_user: actorAuthUserId, requested_profile: createdProfileId,
      });
    }
    if (createdUserId) {
      const compensationAdmin = adminClient();
      const deleted = ["manage_delete_user", "manage_compensation_all"].includes(failureStage)
        ? { error: new Error("injected_delete_failure") }
        : await compensationAdmin.auth.admin.deleteUser(createdUserId);
      if (deleted.error) {
        await compensationAdmin.from("auth_compensation_incidents").insert({
          auth_user_id: createdUserId,
          operation: "managed_profile_create",
          status: "disabled_pending_delete",
          failure_stage: "delete",
        });
      }
    }
    return json({ error: "Não foi possível concluir a operação." }, 500);
  }
});
