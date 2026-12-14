/** API do histórico de treinos (GET lista, POST grava, DELETE apaga um registro por `id`). Fica em módulo próprio para ser testada sem o servidor. */
import type { D1Binding } from "../db";
import { deleteWorkoutHistory, isValidWorkoutHistoryEntry, listWorkoutHistory, saveWorkoutHistory, type WorkoutHistoryPayload } from "../db/workout-history";

function apiError(error: unknown) {
  return error instanceof Error ? error.message : "Não foi possível acessar o registro de treinos.";
}

export async function handleWorkoutHistoryApi(request: Request, database: D1Binding) {
  try {
    if (request.method === "GET") {
      return Response.json({ entries: await listWorkoutHistory(database) });
    }

    if (request.method === "POST") {
      const payload = await request.json() as { entries?: WorkoutHistoryPayload[] };
      const entries = Array.isArray(payload.entries) ? payload.entries.filter(isValidWorkoutHistoryEntry) : [];
      if (!entries.length) return Response.json({ error: "Nenhum registro válido foi informado." }, { status: 400 });
      await saveWorkoutHistory(database, entries);
      return Response.json({ saved: entries.length }, { status: 201 });
    }

    if (request.method === "DELETE") {
      const id = new URL(request.url).searchParams.get("id")?.trim();
      if (!id) return Response.json({ error: "O registro é obrigatório." }, { status: 400 });
      
      await deleteWorkoutHistory(database, id);
      return Response.json({ deleted: id });
    }

    return Response.json({ error: "Método não permitido." }, { status: 405, headers: { allow: "GET, POST, DELETE" } });
  } catch (error) {
    return Response.json({ error: apiError(error) }, { status: 500 });
  }
}
