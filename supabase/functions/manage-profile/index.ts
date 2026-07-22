import { adminClient, corsHeaders, derivePassword, json } from "../_shared/security.ts";

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  let createdUserId: string | null = null;
  let createdProfileId: string | null = null;
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const admin = adminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Não autorizado." }, 401);
    const { data: actor } = await admin.from("profiles").select("id,gym_id,role").eq("auth_user_id", authData.user.id).eq("active", true).maybeSingle();
    if (!actor || actor.role !== "owner") return json({ error: "Não autorizado." }, 403);

    const body = await request.json();
    const requestedProfileId = typeof body.profileId === "string" ? body.profileId : "";
    const role = body.role === "member" || body.role === "trainer" ? body.role : "";
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    const alias = typeof body.alias === "string" ? body.alias.trim().toLowerCase() : "";
    const pin = typeof body.pin === "string" ? body.pin : "";

    if (requestedProfileId) {
      if (displayName.length < 2 || !/^[a-z0-9-]{3,40}$/.test(alias)) return json({ error: "Dados inválidos." }, 400);
      const { data: target } = await admin.from("profiles").select("id,gym_id,role").eq("id", requestedProfileId).eq("active", true).maybeSingle();
      if (!target || target.gym_id !== actor.gym_id || !["member", "trainer"].includes(target.role)) {
        return json({ error: "Não autorizado." }, 403);
      }
      const { data: updated, error: updateError } = await admin.from("profiles")
        .update({ display_name: displayName, portal_alias: alias, updated_at: new Date().toISOString() })
        .eq("id", requestedProfileId).select("id,display_name,portal_alias,role").single();
      if (updateError || !updated) return json({ error: "Não foi possível concluir a operação." }, 400);
      await admin.from("audit_events").insert({
        gym_id: actor.gym_id, actor_profile_id: actor.id, event_type: "profile_updated",
        target_profile_id: requestedProfileId, details: { fields: ["display_name", "portal_alias"] },
      });
      return json({ profile: updated });
    }

    const expectedLength = role === "member" ? 4 : 6;
    if (!role || displayName.length < 2 || !/^[a-z0-9-]{3,40}$/.test(alias) || !new RegExp(`^\\d{${expectedLength}}$`).test(pin)) {
      return json({ error: "Dados inválidos." }, 400);
    }

    const profileId = crypto.randomUUID();
    createdProfileId = profileId;
    const internalEmail = `${profileId}@pin.rpg-terra.invalid`;
    const password = await derivePassword(profileId, 1, pin);
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: internalEmail, password, email_confirm: true,
      app_metadata: { terra_managed: true },
    });
    if (createError || !created.user) return json({ error: "Não foi possível concluir a operação." }, 400);
    createdUserId = created.user.id;
    const { error: profileError } = await admin.from("profiles").insert({
      id: profileId, gym_id: actor.gym_id, auth_user_id: created.user.id, role,
      display_name: displayName, portal_alias: alias,
    });
    if (profileError) throw profileError;
    const { error: credentialError } = await admin.from("pin_credentials").insert({ profile_id: profileId, auth_email: internalEmail, changed_by: actor.id });
    if (credentialError) throw credentialError;
    await admin.from("audit_events").insert({ gym_id: actor.gym_id, actor_profile_id: actor.id, event_type: "profile_created", target_profile_id: profileId, details: { role } });
    return json({ profile: { id: profileId, display_name: displayName, portal_alias: alias, role } }, 201);
  } catch {
    if (createdProfileId) await adminClient().from("profiles").delete().eq("id", createdProfileId);
    if (createdUserId) await adminClient().auth.admin.deleteUser(createdUserId);
    return json({ error: "Não foi possível concluir a operação." }, 500);
  }
});
