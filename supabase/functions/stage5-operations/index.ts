import { adminClient, corsHeaders, json } from "../_shared/security.ts";

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const admin = adminClient();
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return json({ error: "Não autorizado." }, 401);
    const { data: actor } = await admin.from("profiles").select("id,gym_id,role,active").eq("auth_user_id", auth.user.id).maybeSingle();
    if (!actor?.active) return json({ error: "Não autorizado." }, 403);
    const body = await request.json();
    const action = typeof body.action === "string" ? body.action : "";

    if (action === "save_exercise") {
      if (!['owner', 'trainer'].includes(actor.role)) return json({ error: "Não autorizado." }, 403);
      const id = typeof body.exerciseId === "string" ? body.exerciseId : null;
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const category = typeof body.category === "string" ? body.category : "";
      const movementPattern = typeof body.movementPattern === "string" ? body.movementPattern : "";
      const equipment = typeof body.equipment === "string" ? body.equipment : "";
      const primaryUnit = typeof body.primaryUnit === "string" ? body.primaryUnit : "";
      const muscles = Array.isArray(body.muscles) ? body.muscles.filter((item): item is { name: string; primary: boolean } => typeof item?.name === "string" && typeof item?.primary === "boolean") : [];
      const patterns = Array.isArray(body.movementPatterns) ? body.movementPatterns.filter((item): item is string => typeof item === "string") : [];
      if (name.length < 2 || !category || !movementPattern || !equipment || !primaryUnit) return json({ error: "Dados inválidos." }, 400);
      if (id && actor.role === "trainer") {
        const { data: existing } = await admin.from("exercise_catalog").select("created_by,gym_id").eq("id", id).maybeSingle();
        if (!existing || existing.gym_id !== actor.gym_id || existing.created_by !== actor.id) return json({ error: "Não autorizado." }, 403);
      }
      const payload = { gym_id: actor.gym_id, name, category, movement_pattern: movementPattern, equipment, primary_unit: primaryUnit, instructions: typeof body.instructions === "string" ? body.instructions.trim() || null : null, active: body.active !== false, created_by: actor.id };
      const result = id ? await admin.from("exercise_catalog").update(payload).eq("id", id).eq("gym_id", actor.gym_id).select("id").single() : await admin.from("exercise_catalog").insert(payload).select("id").single();
      if (result.error || !result.data) return json({ error: "Não foi possível salvar o exercício." }, 409);
      await admin.from("exercise_muscles").delete().eq("exercise_id", result.data.id);
      await admin.from("exercise_movement_patterns").delete().eq("exercise_id", result.data.id);
      if (muscles.length) await admin.from("exercise_muscles").insert(muscles.map(item => ({ exercise_id: result.data.id, muscle: item.name, is_primary: item.primary })));
      const uniquePatterns = [...new Set([movementPattern, ...patterns])];
      await admin.from("exercise_movement_patterns").insert(uniquePatterns.map(item => ({ exercise_id: result.data.id, movement_pattern: item })));
      return json({ exerciseId: result.data.id });
    }
    if (action === "archive_exercise") {
      if (!['owner', 'trainer'].includes(actor.role)) return json({ error: "Não autorizado." }, 403);
      const exerciseId = typeof body.exerciseId === "string" ? body.exerciseId : "";
      if (!exerciseId) return json({ error: "Dados inválidos." }, 400);
      const { data: existing } = await admin.from("exercise_catalog").select("created_by,gym_id").eq("id", exerciseId).maybeSingle();
      if (!existing || existing.gym_id !== actor.gym_id || (actor.role === "trainer" && existing.created_by !== actor.id)) return json({ error: "Não autorizado." }, 403);
      const { error } = await admin.from("exercise_catalog").update({ active: false, updated_at: new Date().toISOString() }).eq("id", exerciseId);
      if (error) return json({ error: "Não foi possível arquivar o exercício." }, 409);
      return json({ ok: true });
    }

    if (action === "save_template" || action === "save_routine") {
      if (!['owner', 'trainer'].includes(actor.role)) return json({ error: "NÃ£o autorizado." }, 403);
      const draft = body.draft && typeof body.draft === "object" && !Array.isArray(body.draft) ? body.draft : null;
      const requestedId = typeof body.id === "string" ? body.id : null;
      if (!draft) return json({ error: "Dados invÃ¡lidos." }, 400);
      const rpc = action === "save_template" ? "save_workout_template" : "save_training_routine";
      const argument = action === "save_template" ? "requested_template" : "requested_routine";
      const { data, error } = await admin.rpc(rpc, { actor_auth_user: auth.user.id, [argument]: requestedId, draft });
      if (error) return json({ error: "NÃ£o foi possÃ­vel salvar a Forja." }, 409);
      return json({ id: data });
    }

    if (action === "assign") {
      if (!['owner', 'trainer'].includes(actor.role)) return json({ error: "Não autorizado." }, 403);
      const practitionerId = typeof body.practitionerId === "string" ? body.practitionerId : "";
      const templateId = typeof body.templateId === "string" ? body.templateId : null;
      const routineId = typeof body.routineId === "string" ? body.routineId : null;
      if (!practitionerId || (Boolean(templateId) === Boolean(routineId))) return json({ error: "Dados inválidos." }, 400);
      const { data, error } = await admin.rpc("assign_workout", { actor_auth_user: auth.user.id, requested_practitioner: practitionerId, requested_template: templateId, requested_routine: routineId, requested_starts: body.startsOn ?? null, requested_ends: body.endsOn ?? null });
      if (error) return json({ error: "Não foi possível atribuir o treino." }, 403);
      return json({ assignmentId: data });
    }
    if (action === "start") {
      if (actor.role !== "member") return json({ error: "Não autorizado." }, 403);
      const { data, error } = await admin.rpc("start_workout_execution", { actor_auth_user: auth.user.id });
      if (error) return json({ error: "Não foi possível iniciar o treino." }, 409);
      return json({ executionId: data });
    }
    if (action === "complete_block") {
      if (actor.role !== "member") return json({ error: "Não autorizado." }, 403);
      const executionId = typeof body.executionId === "string" ? body.executionId : "";
      const blockId = typeof body.blockId === "string" ? body.blockId : "";
      if (!executionId || !blockId) return json({ error: "Dados inválidos." }, 400);
      const { error } = await admin.rpc("complete_workout_block", { actor_auth_user: auth.user.id, requested_execution: executionId, requested_block: blockId, requested_note: typeof body.note === "string" ? body.note : null });
      if (error) return json({ error: "Não foi possível concluir o bloco." }, 403);
      return json({ ok: true });
    }
    if (action === "finish") {
      if (actor.role !== "member") return json({ error: "Não autorizado." }, 403);
      const executionId = typeof body.executionId === "string" ? body.executionId : "";
      if (!executionId) return json({ error: "Dados inválidos." }, 400);
      const { data, error } = await admin.rpc("complete_workout_execution", { actor_auth_user: auth.user.id, requested_execution: executionId });
      if (error) return json({ error: "Não foi possível encerrar o treino." }, 409);
      return json({ attendanceId: data });
    }
    return json({ error: "Ação inválida." }, 400);
  } catch {
    return json({ error: "Não foi possível concluir a operação." }, 500);
  }
});
