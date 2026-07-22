import { adminClient, corsHeaders, derivePassword, json } from "../_shared/security.ts";

type AttendanceOrigin = "owner" | "trainer";
type PractitionerStatus = "active" | "inactive" | "quarantine";

function requiredPinLength(role: string) {
  return role === "trainer" ? 6 : 4;
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const admin = adminClient();
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return json({ error: "Não autorizado." }, 401);
    const { data: actor } = await admin.from("profiles")
      .select("id,role,active").eq("auth_user_id", auth.user.id).maybeSingle();
    if (!actor?.active) return json({ error: "Não autorizado." }, 403);
    const body = await request.json();
    const action = typeof body.action === "string" ? body.action : "";

    if (action === "change_initial_pin") {
      if (!['member', 'trainer'].includes(actor.role)) return json({ error: "Não autorizado." }, 403);
      const pin = typeof body.pin === "string" ? body.pin : "";
      if (!new RegExp(`^\\d{${requiredPinLength(actor.role)}$}`).test(pin)) return json({ error: "Dados inválidos." }, 400);
      const { data: credential, error: credentialError } = await admin.from("pin_credentials")
        .select("credential_version").eq("profile_id", actor.id).single();
      if (credentialError || !credential) throw new Error("credential_unavailable");
      const password = await derivePassword(actor.id, credential.credential_version, pin);
      const { error: passwordError } = await admin.auth.admin.updateUserById(auth.user.id, { password });
      if (passwordError) throw new Error("password_update_failed");
      const { error: stateError } = await admin.rpc("mark_initial_pin_changed", { actor_auth_user: auth.user.id });
      if (stateError) throw new Error("pin_change_state_failed");
      return json({ ok: true });
    }

    if (action === "record_attendance") {
      if (!['owner', 'trainer'].includes(actor.role)) return json({ error: "Não autorizado." }, 403);
      const practitionerId = typeof body.practitionerId === "string" ? body.practitionerId : "";
      const trainedAt = typeof body.trainedAt === "string" ? new Date(body.trainedAt) : new Date();
      const duplicateConfirmed = body.duplicateConfirmed === true;
      const reason = typeof body.reason === "string" ? body.reason.trim() : null;
      if (!practitionerId || Number.isNaN(trainedAt.getTime())) return json({ error: "Dados inválidos." }, 400);
      const origin: AttendanceOrigin = actor.role === "owner" ? "owner" : "trainer";
      const { error } = await admin.rpc("record_attendance", {
        actor_auth_user: auth.user.id, requested_practitioner: practitionerId, requested_at: trainedAt.toISOString(),
        requested_origin: origin, requested_duplicate: duplicateConfirmed, requested_reason: reason,
      });
      if (error) return json({ error: "Não foi possível registrar a presença." }, error.code === "23505" ? 409 : 403);
      return json({ ok: true });
    }

    if (action === "correct_attendance") {
      if (!['owner', 'trainer'].includes(actor.role)) return json({ error: "Não autorizado." }, 403);
      const attendanceId = typeof body.attendanceId === "string" ? body.attendanceId : "";
      const trainedAt = typeof body.trainedAt === "string" ? new Date(body.trainedAt) : new Date();
      const reason = typeof body.reason === "string" ? body.reason.trim() : "";
      if (!attendanceId || !reason || Number.isNaN(trainedAt.getTime())) return json({ error: "Dados inválidos." }, 400);
      const { error } = await admin.rpc("correct_attendance", {
        actor_auth_user: auth.user.id, requested_attendance: attendanceId, requested_at: trainedAt.toISOString(), requested_reason: reason,
      });
      if (error) return json({ error: "Não foi possível corrigir a presença." }, 403);
      return json({ ok: true });
    }

    if (action === "set_status") {
      if (actor.role !== "owner") return json({ error: "Não autorizado." }, 403);
      const practitionerId = typeof body.practitionerId === "string" ? body.practitionerId : "";
      const status = body.status as PractitionerStatus;
      const reason = typeof body.reason === "string" ? body.reason.trim() : null;
      if (!practitionerId || !['active', 'inactive', 'quarantine'].includes(status)) return json({ error: "Dados inválidos." }, 400);
      const { error } = await admin.rpc("set_practitioner_status", {
        actor_auth_user: auth.user.id, requested_practitioner: practitionerId, requested_status: status, requested_reason: reason,
      });
      if (error) return json({ error: "Não foi possível atualizar o status." }, 403);
      return json({ ok: true });
    }

    return json({ error: "Ação inválida." }, 400);
  } catch {
    return json({ error: "Não foi possível concluir a operação." }, 500);
  }
});
