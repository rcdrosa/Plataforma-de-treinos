import { adminClient, corsHeaders, derivePassword, json, randomSecret, testFailureStage } from "../_shared/security.ts";

const failure = () => json({ error: "Não foi possível concluir a operação." }, 500);

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  const operationId = crypto.randomUUID();
  let prepared = false;
  let authChanged = false;
  let targetAuthUser = "";
  let stage = "validation";
  const injected = testFailureStage(request);
  const admin = adminClient();
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Não autorizado." }, 401);
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Não autorizado." }, 401);
    const body = await request.json();
    const profileId = typeof body.profileId === "string" ? body.profileId : "";
    const pin = typeof body.pin === "string" ? body.pin : "";
    const { data: actor } = await admin.from("profiles").select("id,gym_id,role").eq("auth_user_id", authData.user.id).eq("active", true).maybeSingle();
    const { data: target } = await admin.from("profiles").select("id,gym_id,role").eq("id", profileId).eq("active", true).maybeSingle();
    if (!actor || actor.role !== "owner" || !target || target.gym_id !== actor.gym_id || !["member", "trainer"].includes(target.role)) {
      return json({ error: "Não autorizado." }, 403);
    }
    const expectedLength = target.role === "member" ? 4 : 6;
    if (!new RegExp(`^\\d{${expectedLength}}$`).test(pin)) return json({ error: "Dados inválidos." }, 400);

    stage = "prepare";
    const prepareFailure = ["pin_credentials", "credential_version"].includes(injected) ? injected : null;
    const { data: preparedRows, error: prepareError } = await admin.rpc("prepare_pin_reset", {
      requested_profile: profileId, actor_auth_user: authData.user.id, requested_operation: operationId, requested_failure: prepareFailure,
    });
    if (prepareError || !preparedRows?.[0]) return failure();
    prepared = true;
    targetAuthUser = preparedRows[0].target_auth_user_id;
    const nextVersion = preparedRows[0].next_version;
    if (injected === "before_auth") throw new Error("injected_before_auth");

    stage = "auth_update";
    const password = await derivePassword(profileId, nextVersion, pin);
    const { error: updateError } = await admin.auth.admin.updateUserById(targetAuthUser, { password });
    if (updateError) throw new Error("auth_update_failed");
    authChanged = true;
    if (injected === "after_auth") throw new Error("injected_after_auth");

    stage = "session_revoke";
    if (injected === "revoke_sessions") throw new Error("injected_revoke_sessions");
    const { error: revokeError } = await admin.rpc("revoke_profile_sessions", { requested_profile: profileId });
    if (revokeError) throw new Error("session_revoke_failed");

    stage = "finalize";
    const { error: finalizeError } = await admin.rpc("finalize_pin_reset", {
      requested_operation: operationId, requested_failure: injected === "audit" ? "audit" : null,
    });
    if (finalizeError) throw new Error("finalize_failed");
    return json({ ok: true });
  } catch {
    if (prepared) {
      if (authChanged && targetAuthUser) {
        await admin.auth.admin.updateUserById(targetAuthUser, { password: `TerraRecovery!${randomSecret()}` });
        await admin.rpc("revoke_profile_sessions", { requested_profile: (await admin.from("pin_reset_operations").select("profile_id").eq("id", operationId).maybeSingle()).data?.profile_id });
      }
      await admin.rpc("abort_pin_reset", { requested_operation: operationId, auth_was_changed: authChanged, requested_stage: stage });
    }
    return failure();
  }
});
