import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { duplicateWorkoutTemplate, saveWorkoutToStorage, snapshotPrescriptionWorkouts, WORKOUT_LIBRARY_KEY } from "../app/workout-operations.mjs";

const workout = tier => ({ id: `workout-${tier}`, name: `Treino ${tier}`, tier, blocks: [{ id: `block-${tier}`, name: "Bloco", rounds: 3, exercises: [{ id: `slot-${tier}`, catalogExerciseId: "agachamento", name: "Agachamento", repetitions: "8 rep", laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "rep", exactValue: 8 }] }] });

function storage(initial) {
  const values = new Map(Object.entries(initial));
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}

test("Criador standalone exclui estruturalmente o Painel do Treinador", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /!workoutCreatorStandalone && mountAdministrativePanel/);
  assert.match(page, /workoutCreatorStandalone \? "workout-creator-page page-enter"/);
  assert.match(page, /Fechar criador/);
});

test("validação de prescrição espera blur ou tentativa de salvar", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /const \[touched, setTouched\] = useState\(false\)/);
  assert.match(page, /onBlur=\{\(\) => setTouched\(true\)\}/);
  assert.match(page, /\(touched \|\| showValidation\) && !validation\.valid/);
  assert.match(page, /showValidation=\{workoutSaveAttempted\}/);
});

test("visualização traduz a configuração sem enumerar chaves internas", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const preview = page.slice(page.indexOf("workout-preview-blocks"), page.indexOf("editingAdminExercise &&"));
  assert.match(preview, /exercisePrescriptionSummary\(exercise\)/);
  assert.doesNotMatch(preview, /Object\.entries\(exercise\)/);
});

test("duplicação das três categorias preserva estrutura sem alterar filtros da interface", async () => {
  for (const tier of ["escudeiro", "aventureiro", "lendario"]) {
    const source = workout(tier);
    const result = duplicateWorkoutTemplate([source], source.id, prefix => `${prefix}-novo`);
    assert.notEqual(result.copy.id, source.id);
    assert.match(result.copy.name, /cópia/i);
    const { id: copyExerciseId, ...copyExercise } = result.copy.blocks[0].exercises[0];
    const { id: sourceExerciseId, ...sourceExercise } = source.blocks[0].exercises[0];
    assert.notEqual(copyExerciseId, sourceExerciseId);
    assert.deepEqual(copyExercise, sourceExercise);
  }
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const duplicateHandler = page.slice(page.indexOf("function duplicateWorkout"), page.indexOf("function closeWorkoutBuilder"));
  assert.doesNotMatch(duplicateHandler, /setWorkoutTierFilter/);
});

test("edição preserva ID e snapshots anteriores enquanto atualiza a Biblioteca", () => {
  const original = workout("escudeiro");
  const oldSnapshots = snapshotPrescriptionWorkouts([original], [original.id]);
  const edited = structuredClone(original);
  edited.name = "Treino editado";
  edited.blocks[0].rounds = 5;
  const local = storage({ [WORKOUT_LIBRARY_KEY]: JSON.stringify([original]) });
  const result = saveWorkoutToStorage(local, edited, prefix => `${prefix}-inesperado`);
  assert.equal(result.workout.id, original.id);
  assert.equal(result.library.length, 1);
  assert.equal(result.library[0].blocks[0].rounds, 5);
  assert.equal(oldSnapshots[original.id].name, original.name);
  assert.equal(oldSnapshots[original.id].blocks[0].rounds, 3);
});
