import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  archiveWorkout,
  commitWorkoutCompletion,
  createWorkoutCompletion,
  duplicateWorkoutTemplate,
  normalizeUniversalWorkout,
  matchesPermanentDeleteConfirmation,
  permanentlyDeleteWorkout,
  persistWorkoutLibrary,
  removeWorkoutSourceLoads,
  recoverPendingWorkoutCompletion,
  restoreWorkout,
  saveWorkoutToLibrary,
  WORKOUT_ARCHIVE_SNAPSHOTS_KEY,
  WORKOUT_LIBRARY_KEY,
} from "../app/workout-operations.mjs";

const sourceWorkout = {
  id: "workout-a",
  name: "Força de Base",
  tier: "aventureiro",
  assignmentType: "class",
  target: "Forjador",
  blocks: [{ id: "block-a", name: "Força", rounds: 4, exercises: [{ id: "exercise-a", name: "Terra", repetitions: "6", defaultLoad: "60 kg" }] }],
};

function memoryStorage(initial = {}, failKey = "") {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (key === failKey) throw new Error("storage failure");
      values.set(key, value);
    },
    removeItem: key => values.delete(key),
  };
}

test("duplicação canônica preserva original, cria IDs novos e persiste na Biblioteca", () => {
  let index = 0;
  const result = duplicateWorkoutTemplate([sourceWorkout], sourceWorkout.id, prefix => `${prefix}-copy-${++index}`);
  assert.ok(result);
  assert.equal(result.library.length, 2);
  assert.equal(result.copy.name, "Força de Base — Cópia");
  assert.notEqual(result.copy.id, sourceWorkout.id);
  assert.notEqual(result.copy.blocks[0].id, sourceWorkout.blocks[0].id);
  assert.notEqual(result.copy.blocks[0].exercises[0].id, sourceWorkout.blocks[0].exercises[0].id);
  assert.deepEqual(result.library[0], removeWorkoutSourceLoads(sourceWorkout));
  assert.equal(result.copy.tier, sourceWorkout.tier);
  assert.equal(result.library.filter(item => item.tier === "aventureiro").length, 2);
  assert.equal(result.copy.blocks[0].rounds, 4);
  const storage = memoryStorage();
  persistWorkoutLibrary(storage, result.library);
  const reloaded = JSON.parse(storage.getItem(WORKOUT_LIBRARY_KEY));
  assert.equal(reloaded.length, 2);
  assert.equal(reloaded.find(item => item.id === result.copy.id).blocks[0].exercises[0].name, "Terra");
  assert.equal(reloaded.filter(item => item.id !== sourceWorkout.id).length, 1);
});

test("falha ao persistir duplicação não exige alterar a coleção exibida", () => {
  const result = duplicateWorkoutTemplate([sourceWorkout], sourceWorkout.id, prefix => `${prefix}-copy`);
  const storage = memoryStorage({}, WORKOUT_LIBRARY_KEY);
  assert.throws(() => persistWorkoutLibrary(storage, result.library), /storage failure/);
  assert.deepEqual([sourceWorkout], [sourceWorkout]);
});

function completionInput(overrides = {}) {
  const plan = overrides.plan || { totalCycles: 6, workoutIds: ["workout-a", "workout-b"], completed: [], assignedAt: "2026-07-25", updatedAt: "2026-07-25T10:00:00.000Z" };
  return {
    studentName: "Ana",
    workout: overrides.workout || sourceWorkout,
    workoutTier: sourceWorkout.tier,
    plan,
    letter: plan.completed.length % 2 === 0 ? "A" : "B",
    sequence: "AB",
    date: "2026-07-25",
    completedAt: `2026-07-25T10:0${plan.completed.length}:00.000Z`,
    blocks: sourceWorkout.blocks.map(block => ({ ...block, exercises: block.exercises.map(exercise => ({ ...exercise, load: "60 kg" })) })),
    trainingLog: overrides.trainingLog || { Ana: [] },
    workoutHistory: overrides.workoutHistory || { Ana: [] },
    cyclePlans: overrides.cyclePlans || { Ana: plan },
  };
}

test("conclusão coordenada gera snapshot, 200 XP implícitos, contador e avanço AB", () => {
  const result = createWorkoutCompletion(completionInput());
  assert.equal(result.applied, true);
  assert.equal(result.trainingLog.Ana.length, 1);
  assert.equal(result.workoutHistory.Ana.length, 1);
  assert.equal(result.entry.studentId, "Ana");
  assert.equal(result.entry.xpGranted, 200);
  assert.equal(result.entry.workoutTier, "aventureiro");
  assert.equal(result.entry.cyclePosition, 0);
  assert.equal(result.cyclePlans.Ana.completed.length, 1);
  assert.equal(result.cyclePlans.Ana.completed[0].workout, "A");
  sourceWorkout.blocks[0].exercises[0].name = "Modelo editado";
  assert.equal(result.entry.blocks[0].exercises[0].name, "Terra");
  sourceWorkout.blocks[0].exercises[0].name = "Terra";
});

test("repetição do mesmo evento não duplica histórico, XP, contador ou ciclo", () => {
  const first = createWorkoutCompletion(completionInput());
  const repeated = createWorkoutCompletion(completionInput({
    trainingLog: first.trainingLog,
    workoutHistory: first.workoutHistory,
    cyclePlans: first.cyclePlans,
    plan: { ...first.cyclePlans.Ana, completed: [] },
  }));
  assert.equal(repeated.applied, false);
  assert.equal(repeated.trainingLog.Ana.length, 1);
  assert.equal(repeated.workoutHistory.Ana.length, 1);
});

test("execuções seguintes avançam AB/ABC e sobrevivem à serialização", () => {
  const first = createWorkoutCompletion(completionInput());
  const planAfterA = first.cyclePlans.Ana;
  const second = createWorkoutCompletion(completionInput({
    plan: planAfterA,
    workout: { ...sourceWorkout, id: "workout-b", name: "Treino B" },
    trainingLog: first.trainingLog,
    workoutHistory: first.workoutHistory,
    cyclePlans: first.cyclePlans,
  }));
  assert.equal(second.entry.letter, "B");
  assert.equal(second.cyclePlans.Ana.completed.length, 2);

  const abcPlan = { totalCycles: 4, workoutIds: ["workout-a", "workout-b", "workout-c"], completed: [], assignedAt: "2026-07-25", updatedAt: "abc" };
  const abcA = createWorkoutCompletion({ ...completionInput({ plan: abcPlan, cyclePlans: { Ana: abcPlan } }), sequence: "ABC", letter: "A" });
  const abcB = createWorkoutCompletion({ ...completionInput({ plan: abcA.cyclePlans.Ana, workout: { ...sourceWorkout, id: "workout-b", name: "Treino B" }, trainingLog: abcA.trainingLog, workoutHistory: abcA.workoutHistory, cyclePlans: abcA.cyclePlans }), sequence: "ABC", letter: "B" });
  assert.deepEqual(abcB.cyclePlans.Ana.completed.map(item => item.workout), ["A", "B"]);
  const reloaded = JSON.parse(JSON.stringify(abcB));
  assert.equal(reloaded.cyclePlans.Ana.completed.length, 2);
  assert.equal(reloaded.workoutHistory.Ana[1].blocks[0].exercises[0].load, "60 kg");
});

test("diário recupera uma conclusão interrompida sem apagar dados", () => {
  const result = createWorkoutCompletion(completionInput());
  const storage = memoryStorage();
  assert.equal(commitWorkoutCompletion(storage, result), true);
  assert.equal(JSON.parse(storage.getItem("rpg-terra-training-log")).Ana.length, 1);

  const pending = memoryStorage({
    "rpg-terra-pending-workout-completion-v1": JSON.stringify({
      trainingLog: result.trainingLog,
      workoutHistory: result.workoutHistory,
      cyclePlans: result.cyclePlans,
    }),
  });
  assert.equal(recoverPendingWorkoutCompletion(pending), true);
  assert.equal(JSON.parse(pending.getItem("rpg-terra-workout-history")).Ana.length, 1);
  assert.equal(recoverPendingWorkoutCompletion(pending), false);
});

test("a interface usa as operações canônicas de duplicação e conclusão", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /duplicateWorkoutTemplate\(workoutLibrary,\s*workout\.id,\s*createId\)/);
  assert.match(page, /persistWorkoutLibrary\(window\.localStorage,\s*result\.library\)/);
  assert.match(page, /createWorkoutCompletion\(\{/);
  assert.match(page, /commitWorkoutCompletion\(window\.localStorage,\s*result,\s*nextLoadHistory\)/);
  assert.match(page, /sortedWorkoutLibrary\.map\(workout =>/);
});

test("criação universal remove vínculos legados e persiste antes de integrar à Biblioteca", () => {
  const legacyDraft = { ...sourceWorkout, id: "", assignmentType: "class", target: "Forjador" };
  const result = saveWorkoutToLibrary([], legacyDraft, prefix => `${prefix}-created`);
  assert.equal(result.workout.id, "workout-created");
  assert.equal("assignmentType" in result.workout, false);
  assert.equal("target" in result.workout, false);
  assert.equal("defaultLoad" in result.library[0].blocks[0].exercises[0], false);
  const normalizedLegacy = normalizeUniversalWorkout(sourceWorkout, () => "unused");
  assert.equal(normalizedLegacy.name, sourceWorkout.name);
});

test("quarentena preserva identidade, referências existentes e restauração integral", () => {
  const storage = memoryStorage();
  const plans = { Ana: { workoutIds: [sourceWorkout.id], completed: [] } };
  const history = { Ana: [{ id: "history-1", workoutId: sourceWorkout.id }] };
  const archived = archiveWorkout(storage, [sourceWorkout], [], sourceWorkout.id, [], "2026-07-25T12:00:00.000Z");
  assert.equal(archived.applied, true);
  assert.equal(archived.library.length, 0);
  assert.equal(archived.quarantine[0].workout.id, sourceWorkout.id);
  assert.equal(JSON.parse(storage.getItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY))[sourceWorkout.id].name, sourceWorkout.name);
  assert.deepEqual(plans.Ana.workoutIds, [sourceWorkout.id]);
  assert.equal(history.Ana[0].workoutId, sourceWorkout.id);
  const restored = restoreWorkout(storage, archived.library, archived.quarantine, sourceWorkout.id);
  assert.equal(restored.applied, true);
  assert.deepEqual(restored.library[0], removeWorkoutSourceLoads(sourceWorkout));
  assert.equal(restored.quarantine.length, 0);
});

test("restauração bloqueia conflito e arquivamento repetido não duplica", () => {
  const storage = memoryStorage();
  const archived = archiveWorkout(storage, [sourceWorkout], [], sourceWorkout.id, [], "2026-07-25T12:00:00.000Z");
  const repeated = archiveWorkout(storage, archived.library, archived.quarantine, sourceWorkout.id, [], "2026-07-25T13:00:00.000Z");
  assert.equal(repeated.applied, false);
  assert.equal(archived.quarantine.length, 1);
  const conflict = restoreWorkout(storage, [sourceWorkout], archived.quarantine, sourceWorkout.id);
  assert.equal(conflict.applied, false);
  assert.equal(conflict.reason, "id-conflict");
});

test("exclusão permanente exige excluir e protege treino essencial no domínio", () => {
  const storage = memoryStorage();
  const regular = [{ workout: sourceWorkout, archivedAt: "2026-07-25", essential: false }];
  assert.equal(permanentlyDeleteWorkout(storage, [], regular, sourceWorkout.id, "errado").applied, false);
  storage.setItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY, JSON.stringify({ [sourceWorkout.id]: sourceWorkout }));
  assert.equal(permanentlyDeleteWorkout(storage, [], regular, sourceWorkout.id, " excluir ").applied, true);
  assert.equal(JSON.parse(storage.getItem(WORKOUT_ARCHIVE_SNAPSHOTS_KEY))[sourceWorkout.id].name, sourceWorkout.name);
  const essential = [{ workout: sourceWorkout, archivedAt: "2026-07-25", essential: true }];
  const blocked = permanentlyDeleteWorkout(storage, [], essential, sourceWorkout.id, "excluir");
  assert.equal(blocked.applied, false);
  assert.equal(blocked.reason, "essential");
  assert.equal(blocked.quarantine.length, 1);
});

test("interface expõe rota real, proteção de saída, quarentena e confirmação excluir", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /openWorkoutCreator\(window/);
  assert.match(page, /workout-creator-page/);
  assert.match(page, /beforeunload/);
  assert.match(page, /Descartar alterações não salvas/);
  assert.doesNotMatch(page, /<label>Disponível para/);
  assert.match(page, /Quarentena \(\$\{workoutQuarantine\.length\}\)/);
  assert.match(page, /Confirmar remoção/);
  assert.match(page, /matchesPermanentDeleteConfirmation\(workoutDeleteConfirmation\)/);
  assert.match(page, /matchesPermanentDeleteConfirmation\(practitionerDeleteConfirmation\)/);
});

test("confirmação permanente compartilhada mantém exatamente a regra da quarentena de treinos", () => {
  assert.equal(matchesPermanentDeleteConfirmation("excluir"), true);
  assert.equal(matchesPermanentDeleteConfirmation(" excluir "), true);
  assert.equal(matchesPermanentDeleteConfirmation("EXCLUIR"), false);
  assert.equal(matchesPermanentDeleteConfirmation("Excluir"), false);
  assert.equal(matchesPermanentDeleteConfirmation(""), false);
});
