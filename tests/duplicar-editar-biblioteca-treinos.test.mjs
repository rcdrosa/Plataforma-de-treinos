import assert from "node:assert/strict";
import test from "node:test";
import { duplicateModeloTreino, saveTreinoToStorage, snapshotTreinosPrescricao, BIBLIOTECA_TREINOS_KEY } from "../src/funcionalidades/treinos/operacoes-treino.mjs";

const workout = tier => ({ id: `workout-${tier}`, name: `Treino ${tier}`, tier, blocks: [{ id: `block-${tier}`, name: "Bloco", rounds: 3, exercises: [{ id: `slot-${tier}`, catalogExerciseId: "agachamento", name: "Agachamento", repetitions: "8 rep", laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "rep", exactValue: 8 }] }] });

function storage(initial) {
  const values = new Map(Object.entries(initial));
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}

test("duplicação das três categorias preserva estrutura sem alterar filtros da interface", () => {
  for (const tier of ["escudeiro", "aventureiro", "lendario"]) {
    const source = workout(tier);
    const result = duplicateModeloTreino([source], source.id, prefix => `${prefix}-novo`);
    assert.notEqual(result.copy.id, source.id);
    assert.match(result.copy.name, /cópia/i);
    const { id: copyExercicioId, ...copyExercicio } = result.copy.blocks[0].exercises[0];
    const { id: sourceExercicioId, ...sourceExercicio } = source.blocks[0].exercises[0];
    assert.notEqual(copyExercicioId, sourceExercicioId);
    assert.deepEqual(copyExercicio, sourceExercicio);
  }
});

test("edição preserva ID e snapshots anteriores enquanto atualiza a Biblioteca", () => {
  const original = workout("escudeiro");
  const oldSnapshots = snapshotTreinosPrescricao([original], [original.id]);
  const edited = structuredClone(original);
  edited.name = "Treino editado";
  edited.blocks[0].rounds = 5;
  const local = storage({ [BIBLIOTECA_TREINOS_KEY]: JSON.stringify([original]) });
  const result = saveTreinoToStorage(local, edited, prefix => `${prefix}-inesperado`);
  assert.equal(result.workout.id, original.id);
  assert.equal(result.library.length, 1);
  assert.equal(result.library[0].blocks[0].rounds, 5);
  assert.equal(oldSnapshots[original.id].name, original.name);
  assert.equal(oldSnapshots[original.id].blocks[0].rounds, 3);
});
