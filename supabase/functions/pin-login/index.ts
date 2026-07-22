import { adminClient, corsHeaders, derivePassword, json, publicClient, sha256, sourceAddress } from "../_shared/security.ts";

const genericFailure = () => json({ error: "Não foi possível entrar com os dados informados." }, 401);

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const body = await request.json();
    const gymCode = typeof body.gymCode === "string" ? body.gymCode.trim().toLowerCase() : "";
    const selectionToken = typeof body.selectionToken === "string" ? body.selectionToken : "";
    const role = body.role === "member" || body.role === "trainer" ? body.role : "";
    const pin = typeof body.pin === "string" ? body.pin : "";
    const expectedLength = role === "member" ? 4 : 6;
    if (!gymCode || !selectionToken || !role || !new RegExp(`^\\d{${expectedLength}}$`).test(pin)) return genericFailure();

    const admin = adminClient();
    const pepper = Deno.env.get("TERRA_PIN_PEPPER") ?? "";
    const originHash = await sha256(`${pepper}:${sourceAddress(request)}`);
    const tokenHash = await sha256(selectionToken);
    const { data: selection } = await admin.from("portal_profile_selections")
      .select("profile_id,gym_id,role,origin_hash,expires_at,gyms!inner(portal_code,active)")
      .eq("token_hash", tokenHash).eq("role", role).eq("origin_hash", originHash)
      .eq("gyms.portal_code", gymCode).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (!selection) return genericFailure();
    const profileId = selection.profile_id;
    const { data: profile } = await admin.from("profiles").select("id,gym_id,role,active")
      .eq("id", profileId).eq("role", role).maybeSingle();

    if (!profile || !profile.active) return genericFailure();
    const cutoff = new Date(Date.now() - 15 * 60_000).toISOString();
    const [profileOriginAttempts, profileAttempts, originAttempts] = await Promise.all([
      admin.from("pin_login_attempts").select("id", { count: "exact", head: true })
        .eq("profile_id", profileId).eq("origin_hash", originHash).eq("succeeded", false).gte("attempted_at", cutoff),
      admin.from("pin_login_attempts").select("id", { count: "exact", head: true })
        .eq("profile_id", profileId).eq("succeeded", false).gte("attempted_at", cutoff),
      admin.from("pin_login_attempts").select("id", { count: "exact", head: true })
        .eq("origin_hash", originHash).eq("succeeded", false).gte("attempted_at", cutoff),
    ]);
    if ((profileOriginAttempts.count ?? 0) >= 5 || (profileAttempts.count ?? 0) >= 10 || (originAttempts.count ?? 0) >= 20) {
      await admin.from("audit_events").insert({ gym_id: profile.gym_id, event_type: "pin_login_rate_limited", target_profile_id: profileId });
      return json({ error: "Não foi possível entrar com os dados informados." }, 429);
    }

    const { data: credential } = await admin.from("pin_credentials")
      .select("auth_email,credential_version,reset_state").eq("profile_id", profileId).maybeSingle();
    if (!credential || credential.reset_state !== "active") return genericFailure();
    const password = await derivePassword(profileId, credential.credential_version, pin);
    const { data, error } = await publicClient().auth.signInWithPassword({ email: credential.auth_email, password });
    await admin.from("pin_login_attempts").insert({ gym_id: profile.gym_id, profile_id: profileId, origin_hash: originHash, succeeded: !error });
    if (error || !data.session) return genericFailure();
    await admin.from("audit_events").insert({ gym_id: profile.gym_id, actor_profile_id: profileId, event_type: "pin_login_succeeded", target_profile_id: profileId });
    return json({ session: data.session });
  } catch {
    return genericFailure();
  }
});
