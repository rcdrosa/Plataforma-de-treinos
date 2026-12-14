import assert from "node:assert/strict";
import test from "node:test";
import {
  saveTreinoToStorage,
  BIBLIOTECA_TREINOS_KEY,
} from "../src/funcionalidades/treinos/operacoes-treino.mjs";

const original = {
  id: "workout-original",
  name: "Treino Original",
  tier: "escudeiro",
  description: "Informação geral preservada",
  blocks: [{
    id: "block-original",
    name: "Bloco Original",
    rounds: 2,
    exercises: [{
      id: "exercise-original",
      name: "Agachamento",
      repetitions: "8",
      defaultLoad: "20 kg",
      rest: "60s",
      notes: "Movimento controlado",
    }],
  }],
};

function memoryStorage(initial = {}, failWrite = false) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (failWrite) throw new Error("storage failure");
      values.set(key, value);
    },
  };
}

test("fluxo canônico edita nome, bloco, exercício e parâmetros sem trocar ID ou duplicar", () => {
  const storage = memoryStorage({ [BIBLIOTECA_TREINOS_KEY]: JSON.stringify([original]) });
  const draft = structuredClone(original);
  draft.name = "Treino Atualizado";
  draft.blocks[0].name = "Bloco Atualizado";
  draft.blocks[0].rounds = 4;
  draft.blocks[0].exercises[0].name = "Agachamento frontal";
  draft.blocks[0].exercises[0].repetitions = "10";
  draft.blocks[0].exercises[0].rest = "90s";

  const result = saveTreinoToStorage(storage, draft, () => {
    throw new Error("edição não deve criar IDs");
  });
  const restartedBiblioteca = JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY));

  assert.equal(result.workout.id, original.id);
  assert.equal(restartedBiblioteca.length, 1);
  assert.equal(restartedBiblioteca[0].name, "Treino Atualizado");
  assert.equal(restartedBiblioteca[0].blocks[0].name, "Bloco Atualizado");
  assert.equal(restartedBiblioteca[0].blocks[0].rounds, 4);
  assert.equal(restartedBiblioteca[0].blocks[0].exercises[0].name, "Agachamento frontal");
  assert.equal(restartedBiblioteca[0].blocks[0].exercises[0].repetitions, "10");
  assert.equal(restartedBiblioteca[0].blocks[0].exercises[0].rest, "90s");
  assert.equal("defaultLoad" in restartedBiblioteca[0].blocks[0].exercises[0], false);
  assert.equal(restartedBiblioteca[0].description, original.description);
});

test("falha de persistência propaga erro e mantém o modelo canônico anterior", () => {
  const storage = memoryStorage({ [BIBLIOTECA_TREINOS_KEY]: JSON.stringify([original]) }, true);
  const draft = { ...structuredClone(original), name: "Não deve persistir" };
  assert.throws(() => saveTreinoToStorage(storage, draft, () => "unused"), /storage failure/);
  assert.deepEqual(JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY)), [original]);
});

test("edição de ID ausente é recusada sem criar uma cópia", () => {
  const storage = memoryStorage({ [BIBLIOTECA_TREINOS_KEY]: JSON.stringify([original]) });
  const missing = { ...structuredClone(original), id: "workout-arquivado" };
  assert.throws(() => saveTreinoToStorage(storage, missing, () => "copy"), /archived-or-missing/);
  assert.deepEqual(JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY)), [original]);
});
