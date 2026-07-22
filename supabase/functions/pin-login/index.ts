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
    const { data: reservations, error: reservationError } = await admin.rpc("reserve_pin_login", {
      requested_token_hash: tokenHash, requested_gym_code: gymCode,
      requested_role: role, requested_origin_hash: originHash,
    });
    const reservation = reservations?.[0];
    if (reservationError || !reservation) return genericFailure();
    if (!reservation.allowed) {
      if (reservation.reason === "rate_limited" && reservation.profile_id && reservation.gym_id) {
        await admin.from("audit_events").insert({
          gym_id: reservation.gym_id, event_type: "pin_login_rate_limited", target_profile_id: reservation.profile_id,
        });
        return json({ error: "Não foi possível entrar com os dados informados." }, 429);
      }
      return genericFailure();
    }
    const profileId = reservation.profile_id;
    const attemptId = reservation.attempt_id;
    const { data: profile } = await admin.from("profiles").select("id,gym_id,role,active")
      .eq("id", profileId).eq("role", role).maybeSingle();

    if (!profile || !profile.active) return genericFailure();
    const { data: credential } = await admin.from("pin_credentials")
      .select("auth_email,credential_version,reset_state").eq("profile_id", profileId).maybeSingle();
    if (!credential || credential.reset_state !== "active") return genericFailure();
    const password = await derivePassword(profileId, credential.credential_version, pin);
    const { data, error } = await publicClient().auth.signInWithPassword({ email: credential.auth_email, password });
    await admin.rpc("complete_pin_login", { requested_attempt: attemptId, was_successful: !error && Boolean(data.session) });
    if (error || !data.session) return genericFailure();
    await admin.from("audit_events").insert({ gym_id: profile.gym_id, actor_profile_id: profileId, event_type: "pin_login_succeeded", target_profile_id: profileId });
    return json({ session: data.session });
  } catch {
    return genericFailure();
  }
});
