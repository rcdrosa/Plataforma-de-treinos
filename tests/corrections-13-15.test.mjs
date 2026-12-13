import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  persistBibliotecaTreinos,
  saveTreinoToBiblioteca,
  snapshotTreinosPrescricao,
  BIBLIOTECA_TREINOS_KEY,
} from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { lastExecutedCarga } from "../src/funcionalidades/exercicios/memoria-exercicio.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const versionA = {
  id: "workout-persistent",
  name: "Modelo A",
  tier: "escudeiro",
  metadata: { legacy: true },
  blocks: [{
    id: "block-a",
    name: "Força",
    rounds: 2,
    exercises: [{ id: "exercise-a", catalogExerciseId: "squat", name: "Agachamento", repetitions: "8", defaultLoad: "24 kg" }],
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

test("Treino de hoje oculta a apresentação prescrita sem apagar o dado do modelo e criador", async () => {
  const page = await readAppSource();
  const css = await readFile(new URL("../src/app/globals.css", import.meta.url), "utf8");
  assert.doesNotMatch(page, /CARGA PRESCRITA/);
  assert.doesNotMatch(page, /className="prescribed-load"/);
  assert.doesNotMatch(css, /\.prescribed-load/);
  assert.match(page, /<span className="current-load">\{current && <b className="gr-val">\{current\}<\/b>\}/);
  assert.match(page, /updateExercicioBloco/);
  assert.equal("defaultLoad" in versionA.blocks[0].exercises[0], true, "fixture legado continua legível");
});

test("carga executada fica vazia sem histórico e recupera somente a memória do praticante", () => {
  const exercicio = versionA.blocks[0].exercises[0];
  const memory = {
    ana: { squat: [{ load: "20 kg", date: "2026-07-24" }] },
    bia: { squat: [{ load: "18 kg", date: "2026-07-24" }] },
  };
  assert.equal(lastExecutedCarga({}, "ana", exercicio), "");
  assert.notEqual(lastExecutedCarga({}, "ana", exercicio), "0");
  assert.notEqual(lastExecutedCarga({}, "ana", exercicio), exercicio.defaultLoad);
  assert.equal(lastExecutedCarga(memory, "ana", exercicio), "20 kg");
  assert.equal(lastExecutedCarga(memory, "bia", exercicio), "18 kg");
});

test("edição persiste por ID na fonte canônica e sobrevive a uma store totalmente nova", () => {
  const storage = memoryStorage({ [BIBLIOTECA_TREINOS_KEY]: JSON.stringify([versionA]) });
  const oldPrescricao = snapshotTreinosPrescricao([versionA], [versionA.id]);
  const draft = structuredClone(versionA);
  draft.name = "Modelo B";
  draft.blocks[0].rounds = 4;
  const result = saveTreinoToBiblioteca(JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY)), draft, () => {
    throw new Error("edição não pode criar ID");
  });
  persistBibliotecaTreinos(storage, result.library);

  const restartedStore = JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY));
  assert.equal(restartedStore.length, 1);
  assert.equal(restartedStore[0].id, versionA.id);
  assert.equal(restartedStore[0].name, "Modelo B");
  assert.equal(restartedStore[0].blocks[0].rounds, 4);
  assert.equal("defaultLoad" in restartedStore[0].blocks[0].exercises[0], false);
  assert.deepEqual(restartedStore[0].metadata, { legacy: true });
  assert.equal(oldPrescricao[versionA.id].name, "Modelo A");
  assert.equal(snapshotTreinosPrescricao(restartedStore, [versionA.id])[versionA.id].name, "Modelo B");
});

test("persistência só confirma sucesso quando a leitura canônica devolve a gravação", () => {
  const brokenStorage = { setItem() {}, getItem() { return JSON.stringify([versionA]); } };
  assert.throws(() => persistBibliotecaTreinos(brokenStorage, [{ ...versionA, name: "Modelo B" }]), /persistence-not-confirmed/);
});

test("interface protege duplo clique e mantém confirmação aberta em falha relacionada", async () => {
  const page = await readAppSource();
  assert.match(page, /if \(!pendingRemocaoAluno \|\| removingAluno\) return/);
  assert.match(page, /remoteDeletes\.some\(result => result\.status === "rejected"\)/);
  assert.match(page, /Nenhum dado local foi alterado/);
  assert.match(page, /Trajetória de \{pendingAlunoRemocao\.name\}/);
  assert.match(page, /Esta ação não poderá ser desfeita/);
});
