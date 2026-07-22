import { adminClient, corsHeaders, derivePassword, json } from "../_shared/security.ts";

type DemoPerson = {
  alias: string;
  name: string;
  role: "member" | "trainer";
  className?: string;
  level?: number;
  status?: "active" | "inactive" | "quarantine";
  avatarId: string;
  assigned?: boolean;
  pinChanged?: boolean;
};

const initialBan = "876000h";
const demoPeople: DemoPerson[] = [
  { alias: "conselheiro-forja", name: "Dario da Forja", role: "trainer", avatarId: "conselheiro-forja", pinChanged: false },
  { alias: "ana-forjadora", name: "Ana", role: "member", className: "Forjador", level: 12, avatarId: "forjador-01", assigned: true, pinChanged: true },
  { alias: "bruno-aprendiz", name: "Bruno", role: "member", className: "Aprendiz", level: 2, avatarId: "aprendiz-01", assigned: true, pinChanged: false },
  { alias: "camila-sabia", name: "Camila", role: "member", className: "Sábio", level: 8, avatarId: "sabio-01", assigned: true, pinChanged: true },
  { alias: "diego-tank", name: "Diego", role: "member", className: "Tank", level: 7, avatarId: "tank-01", assigned: true, pinChanged: true },
  { alias: "elisa-corredora", name: "Elisa", role: "member", className: "Corredor", level: 19, avatarId: "corredor-01", assigned: true, pinChanged: true },
  { alias: "felipe-calis", name: "Felipe", role: "member", className: "Calis", level: 1, avatarId: "calis-01", assigned: true, pinChanged: false },
  { alias: "gabriela-lutadora", name: "Gabriela", role: "member", className: "Lutador", level: 9, status: "inactive", avatarId: "lutador-01", assigned: true, pinChanged: true },
  { alias: "henrique-quarentena", name: "Henrique", role: "member", className: "Tank", level: 6, status: "quarantine", avatarId: "tank-01", assigned: true, pinChanged: true },
  { alias: "isadora-forjadora", name: "Isadora", role: "member", className: "Forjador", level: 5, avatarId: "forjador-01", pinChanged: true },
  { alias: "joao-aprendiz", name: "João", role: "member", className: "Aprendiz", level: 4, avatarId: "aprendiz-01", assigned: true, pinChanged: true },
];

function provisionalPassword() {
  const entropy = crypto.getRandomValues(new Uint8Array(32));
  const encoded = btoa(String.fromCharCode(...entropy)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  return `Tp!${encoded}`;
}

function initialPin(role: DemoPerson["role"]) {
  // Kept only in process memory to derive the bcrypt-backed Auth password.
  return "0".repeat(role === "trainer" ? 6 : 4);
}

async function createManagedDemo(admin: ReturnType<typeof adminClient>, masterAuthId: string, person: DemoPerson) {
  const profileId = crypto.randomUUID();
  const internalEmail = `${profileId}@pin.rpg-terra.invalid`;
  let authUserId: string | null = null;
  try {
    const { data: created, error: authError } = await admin.auth.admin.createUser({
      email: internalEmail, password: provisionalPassword(), ban_duration: initialBan, email_confirm: true,
      app_metadata: { terra_managed: true, terra_demo: true },
    });
    if (authError || !created.user) throw new Error("auth_create_failed");
    authUserId = created.user.id;
    const { error: profileError } = await admin.rpc("create_managed_profile", {
      actor_auth_user: masterAuthId, requested_profile: profileId, requested_auth_user: authUserId,
      requested_email: internalEmail, requested_role: person.role, requested_display_name: person.name, requested_alias: person.alias,
    });
    if (profileError) throw new Error("profile_create_failed");
    const password = await derivePassword(profileId, 1, initialPin(person.role));
    const { error: passwordError } = await admin.auth.admin.updateUserById(authUserId, { password, ban_duration: initialBan });
    if (passwordError) throw new Error("password_prepare_failed");
    const { error: activateError } = await admin.rpc("activate_managed_profile", { actor_auth_user: masterAuthId, requested_profile: profileId });
    if (activateError) throw new Error("profile_activate_failed");
    const { error: unbanError } = await admin.auth.admin.updateUserById(authUserId, { ban_duration: "none" });
    if (unbanError) throw new Error("auth_unban_failed");
    return profileId;
  } catch {
    if (authUserId) {
      await admin.auth.admin.updateUserById(authUserId, { ban_duration: initialBan });
      await admin.auth.admin.deleteUser(authUserId);
    }
    throw new Error("demo_identity_failed");
  }
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const configuredMaster = Deno.env.get("MASTER_AUTH_USER_ID");
    if (!configuredMaster) return json({ error: "Não autorizado." }, 403);
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const admin = adminClient();
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user || auth.user.id !== configuredMaster) return json({ error: "Não autorizado." }, 403);

    const { data: gym, error: gymError } = await admin.from("gyms")
      .upsert({ name: "TERRA — Escola da Força", portal_code: "terra-demo", active: true }, { onConflict: "portal_code" })
      .select("id").single();
    if (gymError || !gym) throw new Error("gym_unavailable");
    const { data: master, error: masterError } = await admin.from("profiles")
      .upsert({ auth_user_id: configuredMaster, gym_id: gym.id, role: "owner", display_name: "Ricardo Rosa", portal_alias: "ricardo-rosa", active: true, avatar_id: "mestre-ricardo" }, { onConflict: "auth_user_id" })
      .select("id").single();
    if (masterError || !master) throw new Error("master_unavailable");

    const ids = new Map<string, string>();
    for (const person of demoPeople) {
      const { data: existing } = await admin.from("profiles").select("id").eq("gym_id", gym.id).eq("portal_alias", person.alias).maybeSingle();
      ids.set(person.alias, existing?.id ?? await createManagedDemo(admin, configuredMaster, person));
    }
    for (const person of demoPeople) {
      const profileId = ids.get(person.alias)!;
      await admin.from("profile_access_state").update({ pin_change_required: !person.pinChanged }).eq("profile_id", profileId);
      if (person.role === "trainer") continue;
      const status = person.status ?? "active";
      const { error } = await admin.from("practitioner_details").upsert({
        profile_id: profileId, gym_id: gym.id, class_name: person.className, level: person.level,
        operational_status: status,
        status_reason: status === "active" ? null : "Estado demonstrativo preservado.",
      });
      if (error) throw new Error("details_unavailable");
      if (status !== "active") {
        await admin.from("profiles").update({ active: false }).eq("id", profileId);
      }
    }
    const trainerId = ids.get("conselheiro-forja")!;
    for (const person of demoPeople) {
      await admin.from("profiles").update({ avatar_id: person.avatarId }).eq("id", ids.get(person.alias)!);
    }
    for (const person of demoPeople.filter(item => item.role === "member" && item.assigned)) {
      const memberId = ids.get(person.alias)!;
      const { data: current } = await admin.from("trainer_assignments").select("id").eq("member_profile_id", memberId).is("ended_at", null).maybeSingle();
      if (!current) await admin.from("trainer_assignments").insert({ gym_id: gym.id, member_profile_id: memberId, trainer_profile_id: trainerId, assigned_by: master.id });
    }
    const attendanceDemo = [
      ["ana-forjadora", "trainer", "2026-07-01T18:30:00-03:00"], ["ana-forjadora", "trainer", "2026-07-03T18:30:00-03:00"],
      ["camila-sabia", "trainer", "2026-07-02T18:30:00-03:00"], ["diego-tank", "owner", "2026-07-04T09:00:00-03:00"],
      ["elisa-corredora", "trainer", "2026-07-02T07:00:00-03:00"], ["elisa-corredora", "trainer", "2026-07-05T07:00:00-03:00"],
    ] as const;
    for (const [alias, origin, timestamp] of attendanceDemo) {
      const trainedAt = new Date(timestamp);
      const { data: existingAttendance } = await admin.from("attendance_records").select("id").eq("practitioner_profile_id", ids.get(alias)!)
        .eq("attendance_day", trainedAt.toISOString().slice(0, 10)).maybeSingle();
      if (!existingAttendance) {
        const recorder = origin === "owner" ? master.id : trainerId;
        await admin.from("attendance_records").insert({
        gym_id: gym.id, practitioner_profile_id: ids.get(alias)!, attendance_day: trainedAt.toISOString().slice(0, 10), trained_at: trainedAt.toISOString(),
          origin, recorded_by_profile_id: recorder,
        });
        await admin.from("audit_events").insert({ gym_id: gym.id, actor_profile_id: recorder, event_type: "attendance_recorded", target_profile_id: ids.get(alias)!, details: { origin } });
      }
    }
    const anaId = ids.get("ana-forjadora")!;
    const { data: anaAttendance } = await admin.from("attendance_records").select("id,corrected_at").eq("practitioner_profile_id", anaId)
      .eq("attendance_day", "2026-07-01").maybeSingle();
    if (anaAttendance && !anaAttendance.corrected_at) {
      await admin.from("attendance_records").update({ corrected_at: "2026-07-02T12:00:00-03:00", corrected_by_profile_id: trainerId, correction_reason: "Horário demonstrativo corrigido." }).eq("id", anaAttendance.id);
      await admin.from("audit_events").insert({ gym_id: gym.id, actor_profile_id: trainerId, event_type: "attendance_corrected", target_profile_id: anaId, details: { demonstration: true } });
    }
    const { data: anaEditAudit } = await admin.from("audit_events").select("id").eq("gym_id", gym.id).eq("event_type", "profile_updated").eq("target_profile_id", anaId).maybeSingle();
    if (!anaEditAudit) await admin.from("audit_events").insert({ gym_id: gym.id, actor_profile_id: master.id, event_type: "profile_updated", target_profile_id: anaId, details: { fields: ["class_name", "level", "avatar"] } });
    const { data: bootstrapAudit } = await admin.from("audit_events").select("id").eq("gym_id", gym.id)
      .eq("event_type", "stage4_demo_bootstrapped").maybeSingle();
    if (!bootstrapAudit) await admin.from("audit_events").insert({ gym_id: gym.id, actor_profile_id: master.id, event_type: "stage4_demo_bootstrapped", target_profile_id: master.id });
    return json({ ok: true });
  } catch {
    return json({ error: "Não foi possível concluir a inicialização." }, 500);
  }
});
