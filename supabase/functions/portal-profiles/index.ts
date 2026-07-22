import { adminClient, corsHeaders, json, randomSecret, sha256, sourceAddress } from "../_shared/security.ts";

const genericResult = (status = 200) => json({ profiles: [] }, status);

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const pepper = Deno.env.get("TERRA_PIN_PEPPER");
    if (!pepper || pepper.length < 32) return genericResult(503);
    const body = await request.json();
    const gymCode = typeof body.gymCode === "string" ? body.gymCode.trim().toLowerCase() : "";
    const role = body.role === "member" || body.role === "trainer" ? body.role : "";
    if (!gymCode || !role) return genericResult();
    const admin = adminClient();
    const originHash = await sha256(`${pepper}:${sourceAddress(request)}`);
    const { data: reserved, error: reservationError } = await admin.rpc("reserve_portal_lookup", {
      requested_origin_hash: originHash,
    });
    if (reservationError) return genericResult(503);
    if (!reserved) return genericResult(429);
    const { data, error } = await admin.from("profiles").select("id,gym_id,display_name,role,avatar_catalog(asset_path),practitioner_details(class_name,level),gyms!inner(portal_code,active)")
      .eq("role", role).eq("active", true).eq("gyms.portal_code", gymCode).eq("gyms.active", true)
      .order("display_name").limit(50);
    if (error) return genericResult(503);
    const matched = Boolean(data?.length);
    await admin.rpc("complete_portal_lookup", { requested_origin_hash: originHash, requested_matched: matched });
    const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
    const profiles = [];
    for (const profile of data ?? []) {
      const selectionToken = randomSecret();
      const tokenHash = await sha256(selectionToken);
      const { error: selectionError } = await admin.from("portal_profile_selections").insert({
        token_hash: tokenHash, profile_id: profile.id, gym_id: profile.gym_id, role: profile.role,
        origin_hash: originHash, expires_at: expiresAt,
      });
      if (selectionError) return genericResult(503);
      profiles.push({
        display_name: profile.display_name, selection_token: selectionToken,
        avatar_path: profile.avatar_catalog?.asset_path ?? null,
        class_name: profile.practitioner_details?.class_name ?? null,
        level: profile.practitioner_details?.level ?? null,
      });
    }
    return json({ profiles });
  } catch {
    return genericResult();
  }
});
