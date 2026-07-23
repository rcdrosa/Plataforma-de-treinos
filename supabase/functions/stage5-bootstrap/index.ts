import { adminClient, corsHeaders, json } from "../_shared/security.ts";

const exercises = [
  { name: "Agachamento Goblet", category: "strength", movement_pattern: "knee_dominant", equipment: "kettlebell", primary_unit: "repetitions", muscles: ["quadriceps", "glutes"], patterns: ["knee_dominant", "unilateral"] },
  { name: "Levantamento Terra", category: "strength", movement_pattern: "hip_dominant", equipment: "barbell", primary_unit: "load", muscles: ["hamstrings", "glutes", "lower_back"], patterns: ["hip_dominant"] },
  { name: "Remada TRX", category: "auxiliary", movement_pattern: "horizontal_pull", equipment: "trx", primary_unit: "repetitions", muscles: ["lats", "biceps"], patterns: ["horizontal_pull"] },
  { name: "Prancha", category: "isometric", movement_pattern: "anti_extension", equipment: "bodyweight", primary_unit: "time", muscles: ["abs", "core_stabilizers"], patterns: ["anti_extension"] },
];

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const masterId = Deno.env.get("MASTER_AUTH_USER_ID");
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const admin = adminClient();
    const { data: auth } = await admin.auth.getUser(token);
    if (!masterId || auth?.user?.id !== masterId) return json({ error: "Não autorizado." }, 403);
    const { data: master } = await admin.from("profiles").select("id,gym_id").eq("auth_user_id", masterId).eq("role", "owner").eq("active", true).maybeSingle();
    if (!master) return json({ error: "Não autorizado." }, 403);
    const ids = new Map<string, string>();
    for (const exercise of exercises) {
      const { data, error } = await admin.from("exercise_catalog").upsert({ ...exercise, gym_id: master.gym_id, created_by: master.id, active: true }, { onConflict: "gym_id,name" }).select("id").single();
      if (error || !data) throw new Error("exercise_unavailable");
      ids.set(exercise.name, data.id);
      await admin.from("exercise_muscles").delete().eq("exercise_id", data.id);
      await admin.from("exercise_movement_patterns").delete().eq("exercise_id", data.id);
      await admin.from("exercise_muscles").insert(exercise.muscles.map((muscle, index) => ({ exercise_id: data.id, muscle, is_primary: index === 0 })));
      await admin.from("exercise_movement_patterns").insert(exercise.patterns.map(movement_pattern => ({ exercise_id: data.id, movement_pattern })));
    }
    const templates = [
      { title: "Forja A — Base", objective: "Força e técnica", tier: "adventurer", blocks: [{ type: "warmup", subtitle: "Preparação", names: ["Agachamento Goblet"] }, { type: "main", subtitle: "Força", names: ["Levantamento Terra", "Remada TRX"] }, { type: "abdominals", subtitle: "Estabilidade", names: ["Prancha"] }] },
      { title: "Forja B — Movimento", objective: "Mobilidade e controle", tier: "squire", blocks: [{ type: "mobility", subtitle: "Mobilidade", names: ["Agachamento Goblet"] }, { type: "accessories", subtitle: "Acessórios", names: ["Remada TRX", "Prancha"] }] },
    ];
    const templateIds = new Map<string, string>();
    for (const template of templates) {
      let { data: row } = await admin.from("workout_templates").select("id").eq("gym_id", master.gym_id).eq("title", template.title).maybeSingle();
      if (!row) { const created = await admin.from("workout_templates").insert({ gym_id: master.gym_id, title: template.title, objective: template.objective, tier: template.tier, status: "active", created_by: master.id }).select("id").single(); if (created.error || !created.data) throw new Error("template_unavailable"); row = created.data; }
      templateIds.set(template.title, row.id);
      const { count } = await admin.from("workout_blocks").select("id", { count: "exact", head: true }).eq("workout_template_id", row.id);
      if (!count) for (const [position, block] of template.blocks.entries()) { const created = await admin.from("workout_blocks").insert({ workout_template_id: row.id, block_type: block.type, subtitle: block.subtitle, position: position + 1 }).select("id").single(); if (created.error || !created.data) throw new Error("block_unavailable"); await admin.from("workout_block_exercises").insert(block.names.map((name, index) => ({ workout_block_id: created.data.id, exercise_id: ids.get(name), position: index + 1, repetitions: "8–12" }))); }
    }
    let { data: routine } = await admin.from("training_routines").select("id").eq("gym_id", master.gym_id).eq("title", "Rotina Terra AB").maybeSingle();
    if (!routine) { const created = await admin.from("training_routines").insert({ gym_id: master.gym_id, title: "Rotina Terra AB", status: "active", active: true, created_by: master.id }).select("id").single(); if (created.error || !created.data) throw new Error("routine_unavailable"); routine = created.data; await admin.from("training_routine_items").insert([{ routine_id: routine.id, workout_template_id: templateIds.get("Forja A — Base"), position: 1 }, { routine_id: routine.id, workout_template_id: templateIds.get("Forja B — Movimento"), position: 2 }]); }
    const { data: people } = await admin.from("profiles").select("id,portal_alias,active").eq("gym_id", master.gym_id).in("portal_alias", ["ana-forjadora", "camila-sabia", "joao-aprendiz", "isadora-forjadora", "felipe-calis"]);
    for (const person of people ?? []) {
      const routineId = person.portal_alias === "ana-forjadora" ? routine.id : null;
      const templateId = routineId ? null : templateIds.get(person.portal_alias === "isadora-forjadora" ? "Forja B — Movimento" : "Forja A — Base");
      await admin.rpc("assign_workout", { actor_auth_user: masterId, requested_practitioner: person.id, requested_template: templateId, requested_routine: routineId });
    }
    // Ana is the demonstrative history. Fixed calendar days make the seed
    // idempotent and do not depend on a browser or on credentials.
    const ana = (people ?? []).find(person => person.portal_alias === "ana-forjadora");
    if (ana) {
      const { data: assignment } = await admin.from("workout_assignments").select("id,prescription_snapshot").eq("practitioner_profile_id", ana.id).eq("active", true).is("ended_at", null).maybeSingle();
      const snapshots = Array.isArray(assignment?.prescription_snapshot?.items) ? assignment.prescription_snapshot.items.map((item: { template: unknown }) => item.template) : [];
      for (const [index, snapshot] of snapshots.slice(0, 2).entries()) {
        const day = `2026-07-${String(10 + index).padStart(2, "0")}`;
        let { data: attendance } = await admin.from("attendance_records").select("id").eq("practitioner_profile_id", ana.id).eq("attendance_day", day).maybeSingle();
        if (!attendance) {
          const insertedAttendance = await admin.from("attendance_records").insert({ gym_id: master.gym_id, practitioner_profile_id: ana.id, attendance_day: day, trained_at: `${day}T12:00:00.000Z`, origin: "training_completion" }).select("id").single();
          attendance = insertedAttendance.data;
        }
        const { data: existing } = await admin.from("workout_executions").select("id").eq("assignment_id", assignment?.id ?? "").eq("completed_at", `${day}T12:30:00.000Z`).maybeSingle();
        if (!existing && assignment && attendance) {
          const created = await admin.from("workout_executions").insert({ gym_id: master.gym_id, practitioner_profile_id: ana.id, assignment_id: assignment.id, status: "completed", started_at: `${day}T12:00:00.000Z`, completed_at: `${day}T12:30:00.000Z`, duration_seconds: 1800, workout_snapshot: snapshot, attendance_id: attendance.id }).select("id").single();
          const blocks = Array.isArray((snapshot as { blocks?: unknown[] })?.blocks) ? (snapshot as { blocks: Array<Record<string, unknown>> }).blocks : [];
          if (!created.error && created.data) await admin.from("workout_execution_blocks").insert(blocks.slice(0, Math.max(1, blocks.length - 1)).map((block, blockIndex) => ({ execution_id: created.data.id, block_snapshot: block, completed_at: `${day}T12:${String(5 + blockIndex).padStart(2, "0")}:00.000Z`, note: blockIndex === 0 ? "Técnica registrada no ritmo combinado." : "Bloco concluído na sessão demonstrativa." })));
        }
      }
    }
    return json({ ok: true });
  } catch {
    return json({ error: "Não foi possível concluir a inicialização." }, 500);
  }
});
