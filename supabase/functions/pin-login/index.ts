import { adminClient, corsHeaders, derivePassword, json, publicClient, sha256, sourceAddress } from "../_shared/security.ts";

const genericFailure = () => json({ error: "Não foi possível entrar com os dados informados." }, 401);

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const body = await request.json();
    const gymCode = typeof body.gymCode === "string" ? body.gymCode.trim().toLowerCase() : "";
    const profileId = typeof body.profileId === "string" ? body.profileId : "";
    const role = body.role === "member" || body.role === "trainer" ? body.role : "";
    const pin = typeof body.pin === "string" ? body.pin : "";
    const expectedLength = role === "member" ? 4 : 6;
    if (!gymCode || !profileId || !role || !new RegExp(`^\\d{${expectedLength}}$`).test(pin)) return genericFailure();

    const admin = adminClient();
    const { data: profile } = await admin.from("profiles").select("id,gym_id,role,active,gyms!inner(portal_code,active)")
      .eq("id", profileId).eq("role", role).eq("gyms.portal_code", gymCode).maybeSingle();
    const pepper = Deno.env.get("TERRA_PIN_PEPPER") ?? "";
    const originHash = await sha256(`${pepper}:${sourceAddress(request)}`);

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
      .select("auth_email,credential_version").eq("profile_id", profileId).maybeSingle();
    if (!credential) return genericFailure();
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
