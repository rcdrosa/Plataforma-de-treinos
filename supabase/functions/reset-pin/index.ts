import { adminClient, corsHeaders, derivePassword, json } from "../_shared/security.ts";

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Não autorizado." }, 401);
    const admin = adminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Não autorizado." }, 401);
    const body = await request.json();
    const profileId = typeof body.profileId === "string" ? body.profileId : "";
    const pin = typeof body.pin === "string" ? body.pin : "";
    const { data: actor } = await admin.from("profiles").select("id,gym_id,role").eq("auth_user_id", authData.user.id).eq("active", true).maybeSingle();
    const { data: target } = await admin.from("profiles").select("id,gym_id,role,auth_user_id").eq("id", profileId).eq("active", true).maybeSingle();
    if (!actor || actor.role !== "owner" || !target || target.gym_id !== actor.gym_id || !["member", "trainer"].includes(target.role)) {
      return json({ error: "Não autorizado." }, 403);
    }
    const expectedLength = target.role === "member" ? 4 : 6;
    if (!new RegExp(`^\\d{${expectedLength}}$`).test(pin)) return json({ error: "Dados inválidos." }, 400);
    const { data: credential } = await admin.from("pin_credentials").select("credential_version").eq("profile_id", profileId).single();
    const nextVersion = credential.credential_version + 1;
    const password = await derivePassword(profileId, nextVersion, pin);
    const { error: updateError } = await admin.auth.admin.updateUserById(target.auth_user_id, { password });
    if (updateError) return json({ error: "Não foi possível concluir a operação." }, 500);
    const { error: revokeError } = await admin.rpc("revoke_profile_sessions", { requested_profile: profileId });
    if (revokeError) return json({ error: "Não foi possível concluir a operação." }, 500);
    await admin.from("pin_credentials").update({ credential_version: nextVersion, changed_at: new Date().toISOString(), changed_by: actor.id }).eq("profile_id", profileId);
    await admin.from("audit_events").insert({ gym_id: actor.gym_id, actor_profile_id: actor.id, event_type: "pin_reset", target_profile_id: profileId });
    return json({ ok: true });
  } catch {
    return json({ error: "Não foi possível concluir a operação." }, 500);
  }
});
