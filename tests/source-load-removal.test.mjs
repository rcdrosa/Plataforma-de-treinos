import assert from "node:assert/strict";
import test from "node:test";
import {
  duplicateModeloTreino,
  persistBibliotecaTreinos,
  removeTreinoSourceCargas,
  saveTreinoToStorage,
  snapshotTreinosPrescricao,
  BIBLIOTECA_TREINOS_KEY,
} from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import {
  commitExecutedCargas,
  lastExecutedCarga,
  stageExecutedCarga,
} from "../src/funcionalidades/exercicios/memoria-exercicio.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const legacyTreino = {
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
  const normalized = removeTreinoSourceCargas(legacyTreino);
  const exercicio = normalized.blocks[0].exercises[0];
  assert.equal(normalized.id, legacyTreino.id);
  assert.equal(exercicio.id, "legacy-exercise");
  assert.equal(exercicio.repetitions, "20");
  assert.equal(exercicio.rest, "60s");
  assert.equal(exercicio.notes, "Sugestão textual: usar kettlebell de 20 kg");
  for (const key of ["defaultLoad", "load", "weight", "carga"]) assert.equal(key in exercicio, false);
  assert.equal(legacyTreino.blocks[0].exercises[0].defaultLoad, "20 kg", "normalização é imutável");
  assert.deepEqual(removeTreinoSourceCargas(normalized), normalized, "normalização é idempotente");
});

test("salvar e duplicar um modelo legado não reintroduz nem propaga carga de origem", () => {
  const storage = memoryStorage({ [BIBLIOTECA_TREINOS_KEY]: JSON.stringify([legacyTreino]) });
  const edited = structuredClone(legacyTreino);
  edited.name = "Treino sem carga de origem";
  const saved = saveTreinoToStorage(storage, edited, () => "unused");
  const persistedExercicio = saved.workout.blocks[0].exercises[0];
  assert.equal(saved.workout.id, legacyTreino.id);
  assert.equal("defaultLoad" in persistedExercicio, false);
  assert.equal(persistedExercicio.notes, legacyTreino.blocks[0].exercises[0].notes);

  const duplicated = duplicateModeloTreino(saved.library, legacyTreino.id, prefix => `${prefix}-copy`);
  assert.ok(duplicated);
  assert.equal("defaultLoad" in duplicated.copy.blocks[0].exercises[0], false);
  persistBibliotecaTreinos(storage, duplicated.library);
  assert.equal(JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY)).some(workout =>
    workout.blocks.some(bloco => bloco.exercises.some(exercicio => "defaultLoad" in exercicio))
  ), false);
});

test("nova prescrição recebe snapshot sem carga de origem e mantém IDs e observações", () => {
  const snapshot = snapshotTreinosPrescricao([legacyTreino], [legacyTreino.id])[legacyTreino.id];
  const exercicio = snapshot.blocks[0].exercises[0];
  assert.equal(snapshot.id, legacyTreino.id);
  assert.equal(exercicio.id, "legacy-exercise");
  assert.equal("defaultLoad" in exercicio, false);
  assert.equal("load" in exercicio, false);
  assert.equal(exercicio.notes, legacyTreino.blocks[0].exercises[0].notes);
});

test("carga executada continua individual, persistente e independente do modelo", () => {
  const exercicio = removeTreinoSourceCargas(legacyTreino).blocks[0].exercises[0];
  let memory = {};
  assert.equal(lastExecutedCarga(memory, "ana", exercicio), "");
  assert.equal(lastExecutedCarga(memory, "bia", exercicio), "");
  memory = commitExecutedCargas(memory, "ana", stageExecutedCarga({}, exercicio, "22 kg"), [exercicio], "2026-07-25");
  const reloaded = JSON.parse(JSON.stringify(memory));
  assert.equal(lastExecutedCarga(reloaded, "ana", exercicio), "22 kg");
  assert.equal(lastExecutedCarga(reloaded, "bia", exercicio), "");
  assert.equal(legacyTreino.blocks[0].exercises[0].defaultLoad, "20 kg", "fixture não é usada como memória");
});

test("interface não cria, propaga ou visualiza carga estruturada no modelo", async () => {
  const page = await readAppSource();
  const catalogoStart = page.indexOf("const exercicios = [");
  const catalogoEnd = page.indexOf("];", catalogoStart);
  const catalogoSource = page.slice(catalogoStart, catalogoEnd);
  assert.ok(catalogoStart >= 0 && catalogoEnd > catalogoStart);
  assert.doesNotMatch(catalogoSource, /\bload\s*:/);
  assert.doesNotMatch(page, /defaultLoad:/);
  assert.doesNotMatch(page, /<dt>Carga<\/dt>/);
  assert.match(page, /<span className="current-load">\{current && <b className="gr-val">\{current\}<\/b>\}/);
  assert.match(page, /lastExecutedCarga\(historicoCargasExercicios, studentMemoryId, exercicio\)/);
  assert.match(page, /Registrar a carga realmente utilizada nesta execução/);
});
