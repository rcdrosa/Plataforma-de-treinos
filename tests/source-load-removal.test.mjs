import assert from "node:assert/strict";
import test from "node:test";
import {
  duplicateWorkoutTemplate,
  persistWorkoutLibrary,
  removeWorkoutSourceLoads,
  saveWorkoutToStorage,
  snapshotPrescriptionWorkouts,
  WORKOUT_LIBRARY_KEY,
} from "../app/workout-operations.mjs";
import {
  commitExecutedLoads,
  lastExecutedLoad,
  stageExecutedLoad,
} from "../app/exercise-memory.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const legacyWorkout = {
  id: "legacy-workout",
  name: "Treino legado",
  tier: "escudeiro",
  blocks: [{
    id: "legacy-block",
    name: "Bloco",
    rounds: 3,
    exercises: [{
      id: "legacy-exercise",
      catalogExerciseId: "catalog-swing",
      name: "Kettlebell swing",
      repetitions: "20",
      defaultLoad: "20 kg",
      load: "18 kg",
      weight: 16,
      carga: "14 kg",
      notes: "Sugestão textual: usar kettlebell de 20 kg",
      rest: "60s",
    }],
  }],
};

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}

test("normalização remove somente cargas estruturadas de origem e preserva estrutura válida", () => {
  const normalized = removeWorkoutSourceLoads(legacyWorkout);
  const exercise = normalized.blocks[0].exercises[0];
  assert.equal(normalized.id, legacyWorkout.id);
  assert.equal(exercise.id, "legacy-exercise");
  assert.equal(exercise.repetitions, "20");
  assert.equal(exercise.rest, "60s");
  assert.equal(exercise.notes, "Sugestão textual: usar kettlebell de 20 kg");
  for (const key of ["defaultLoad", "load", "weight", "carga"]) assert.equal(key in exercise, false);
  assert.equal(legacyWorkout.blocks[0].exercises[0].defaultLoad, "20 kg", "normalização é imutável");
  assert.deepEqual(removeWorkoutSourceLoads(normalized), normalized, "normalização é idempotente");
});

test("salvar e duplicar um modelo legado não reintroduz nem propaga carga de origem", () => {
  const storage = memoryStorage({ [WORKOUT_LIBRARY_KEY]: JSON.stringify([legacyWorkout]) });
  const edited = structuredClone(legacyWorkout);
  edited.name = "Treino sem carga de origem";
  const saved = saveWorkoutToStorage(storage, edited, () => "unused");
  const persistedExercise = saved.workout.blocks[0].exercises[0];
  assert.equal(saved.workout.id, legacyWorkout.id);
  assert.equal("defaultLoad" in persistedExercise, false);
  assert.equal(persistedExercise.notes, legacyWorkout.blocks[0].exercises[0].notes);

  const duplicated = duplicateWorkoutTemplate(saved.library, legacyWorkout.id, prefix => `${prefix}-copy`);
  assert.ok(duplicated);
  assert.equal("defaultLoad" in duplicated.copy.blocks[0].exercises[0], false);
  persistWorkoutLibrary(storage, duplicated.library);
  assert.equal(JSON.parse(storage.getItem(WORKOUT_LIBRARY_KEY)).some(workout =>
    workout.blocks.some(block => block.exercises.some(exercise => "defaultLoad" in exercise))
  ), false);
});

test("nova prescrição recebe snapshot sem carga de origem e mantém IDs e observações", () => {
  const snapshot = snapshotPrescriptionWorkouts([legacyWorkout], [legacyWorkout.id])[legacyWorkout.id];
  const exercise = snapshot.blocks[0].exercises[0];
  assert.equal(snapshot.id, legacyWorkout.id);
  assert.equal(exercise.id, "legacy-exercise");
  assert.equal("defaultLoad" in exercise, false);
  assert.equal("load" in exercise, false);
  assert.equal(exercise.notes, legacyWorkout.blocks[0].exercises[0].notes);
});

test("carga executada continua individual, persistente e independente do modelo", () => {
  const exercise = removeWorkoutSourceLoads(legacyWorkout).blocks[0].exercises[0];
  let memory = {};
  assert.equal(lastExecutedLoad(memory, "ana", exercise), "");
  assert.equal(lastExecutedLoad(memory, "bia", exercise), "");
  memory = commitExecutedLoads(memory, "ana", stageExecutedLoad({}, exercise, "22 kg"), [exercise], "2026-07-25");
  const reloaded = JSON.parse(JSON.stringify(memory));
  assert.equal(lastExecutedLoad(reloaded, "ana", exercise), "22 kg");
  assert.equal(lastExecutedLoad(reloaded, "bia", exercise), "");
  assert.equal(legacyWorkout.blocks[0].exercises[0].defaultLoad, "20 kg", "fixture não é usada como memória");
});

test("interface não cria, propaga ou visualiza carga estruturada no modelo", async () => {
  const page = await readAppSource();
  const catalogStart = page.indexOf("const exercises = [");
  const catalogEnd = page.indexOf("];", catalogStart);
  const catalogSource = page.slice(catalogStart, catalogEnd);
  assert.ok(catalogStart >= 0 && catalogEnd > catalogStart);
  assert.doesNotMatch(catalogSource, /\bload\s*:/);
  assert.doesNotMatch(page, /defaultLoad:/);
  assert.doesNotMatch(page, /<dt>Carga<\/dt>/);
  assert.match(page, /<span className="current-load">\{current && <b className="gr-val">\{current\}<\/b>\}/);
  assert.match(page, /lastExecutedLoad\(exerciseLoadHistory, studentMemoryId, exercise\)/);
  assert.match(page, /Registrar a carga realmente utilizada nesta execução/);
});
