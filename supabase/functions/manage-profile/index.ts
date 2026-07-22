import { adminClient, corsHeaders, derivePassword, json, testFailureStage } from "../_shared/security.ts";

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  let createdUserId: string | null = null;
  let failureStage = "";
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const admin = adminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Não autorizado." }, 401);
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
    const password = await derivePassword(newProfileId, 1, pin);
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: internalEmail, password, email_confirm: true, app_metadata: { terra_managed: true },
    });
    if (createError || !created.user) return json({ error: "Não foi possível concluir a operação." }, 500);
    createdUserId = created.user.id;
    const { data, error } = await admin.rpc("create_managed_profile", {
      actor_auth_user: authData.user.id, requested_profile: newProfileId, requested_auth_user: created.user.id,
      requested_email: internalEmail, requested_role: role, requested_display_name: displayName,
      requested_alias: alias, requested_failure: injected,
    });
    if (error || !data?.[0]) throw new Error("managed_profile_transaction_failed");
    return json({ profile: data[0] }, 201);
  } catch {
    if (createdUserId) {
      const compensationAdmin = adminClient();
      const disabled = failureStage === "manage_compensation_all"
        ? { error: new Error("injected_disable_failure") }
        : await compensationAdmin.auth.admin.updateUserById(createdUserId, {
          password: `TerraDisabled!${crypto.randomUUID().replaceAll("-", "")}`,
          ban_duration: "876000h",
        });
      const deleted = ["manage_delete_user", "manage_compensation_all"].includes(failureStage)
        ? { error: new Error("injected_delete_failure") }
        : await compensationAdmin.auth.admin.deleteUser(createdUserId);
      if (deleted.error) {
        await compensationAdmin.from("auth_compensation_incidents").insert({
          auth_user_id: createdUserId,
          operation: "managed_profile_create",
          status: disabled.error ? "delete_unconfirmed" : "disabled_pending_delete",
          failure_stage: disabled.error ? "disable_and_delete" : "delete",
        });
      }
    }
    return json({ error: "Não foi possível concluir a operação." }, 500);
  }
});
