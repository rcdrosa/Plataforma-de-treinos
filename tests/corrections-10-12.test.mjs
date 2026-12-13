import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalExercicioId,
  commitExecutedCargas,
  lastExecutedCarga,
  migrateLegacyCargasExercicio,
  practitionerMemoryId,
  stageExecutedCarga,
} from "../src/funcionalidades/exercicios/memoria-exercicio.mjs";
import {
  commitConclusaoTreino,
  saveTreinoToBiblioteca,
  snapshotTreinosPrescricao,
  sortTreinosForDisplay,
} from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const goblet = { id: "instance-a", catalogExerciseId: "catalog-goblet", name: "Agachamento Goblet" };
const gobletElsewhere = { id: "instance-b", catalogExerciseId: "catalog-goblet", name: "Agachamento Goblet" };
const similarGoblet = { id: "instance-c", catalogExerciseId: "catalog-goblet-pause", name: "Agachamento Goblet com pausa" };

test("memória de carga começa vazia, é individual e acompanha o exercício canônico entre treinos", () => {
  let memory = {};
  assert.equal(lastExecutedCarga(memory, "ana-id", goblet), "");
  assert.equal(lastExecutedCarga(memory, "pedro-id", goblet), "");

  const abandoned = stageExecutedCarga({}, goblet, "16 kg");
  assert.equal(lastExecutedCarga(memory, "ana-id", goblet), "", "digitar sem concluir não persiste");

  memory = commitExecutedCargas(memory, "ana-id", abandoned, [goblet], "2026-07-25");
  assert.equal(lastExecutedCarga(memory, "ana-id", gobletElsewhere), "16 kg");
  assert.equal(lastExecutedCarga(memory, "pedro-id", gobletElsewhere), "");
  assert.equal(lastExecutedCarga(memory, "ana-id", similarGoblet), "");

  memory = commitExecutedCargas(memory, "ana-id", stageExecutedCarga({}, gobletElsewhere, "20 kg"), [gobletElsewhere], "2026-07-26");
  assert.equal(lastExecutedCarga(memory, "ana-id", goblet), "20 kg");
  assert.deepEqual(memory["ana-id"]["catalog-goblet"].map(item => item.load), ["20 kg", "16 kg"]);
});

test("carga prescrita não cria memória executada e campo vazio não vira zero", () => {
  const prescritoOnly = { ...goblet, defaultLoad: "24 kg" };
  assert.equal(lastExecutedCarga({}, "ana-id", prescritoOnly), "");
  assert.deepEqual(stageExecutedCarga({}, prescritoOnly, ""), { "catalog-goblet": "" });
  assert.equal(canonicalExercicioId(prescritoOnly), "catalog-goblet");
});

test("migração legada é estável, usa IDs disponíveis e mantém praticantes isolados", () => {
  const legacy = {
    Ana: { "Agachamento Goblet": [{ load: "16 kg", date: "2026-07-25" }] },
    Pedro: {},
  };
  const alunos = [{ id: "ana-id", name: "Ana" }, { id: "pedro-id", name: "Pedro" }];
  const catalogo = [{ id: "catalog-goblet", name: "Agachamento Goblet" }];
  const migrated = migrateLegacyCargasExercicio(legacy, alunos, catalogo);
  assert.equal(lastExecutedCarga(migrated, "ana-id", goblet), "16 kg");
  assert.equal(lastExecutedCarga(migrated, "pedro-id", goblet), "");
  assert.deepEqual(migrateLegacyCargasExercicio(migrated, alunos, catalogo), migrated);
  assert.equal(practitionerMemoryId(alunos[0]), "ana-id");
});

test("memória só entra no mesmo commit coordenado de uma conclusão válida", () => {
  const writes = new Map();
  const storage = {
    setItem(key, value) { writes.set(key, value); },
    removeItem(key) { writes.delete(key); },
  };
  const cargas = { "ana-id": { "catalog-goblet": [{ load: "16 kg", date: "2026-07-25" }] } };
  const result = { applied: true, trainingLog: { Ana: ["2026-07-25"] }, workoutHistory: { Ana: [] }, cyclePlans: { Ana: {} } };
  assert.equal(commitConclusaoTreino(storage, result, cargas), true);
  assert.deepEqual(JSON.parse(writes.get("terra-exercicios-cargas")), cargas);
  assert.equal(writes.has("terra-pendente-conclusao-treino-v1"), false);
  assert.equal(commitConclusaoTreino(storage, { applied: false }, { contaminated: true }), false);
  assert.equal(writes.has("contaminated"), false);
});

test("edição atualiza o modelo original por ID, preserva metadados e não aumenta a contagem", () => {
  const original = {
    id: "workout-a",
    name: "Versão A",
    tier: "escudeiro",
    assignmentType: "class",
    target: "Forjador",
    legacyMetadata: { keep: true },
    blocks: [{ id: "block-a", name: "Bloco", rounds: 2, exercises: [{ id: "exercise-a", name: "Goblet", repetitions: "8", custom: "keep" }] }],
  };
  const edited = structuredClone(original);
  edited.name = "Versão B";
  edited.blocks[0].rounds = 3;
  const result = saveTreinoToBiblioteca([original], edited, () => { throw new Error("não deve gerar ID"); });
  assert.equal(result.library.length, 1);
  assert.equal(result.workout.id, "workout-a");
  assert.equal(result.workout.name, "Versão B");
  assert.equal(result.workout.blocks[0].rounds, 3);
  assert.deepEqual(result.workout.legacyMetadata, { keep: true });
  assert.equal(result.workout.assignmentType, "class");
  assert.equal(result.workout.target, "Forjador");
  assert.equal(result.workout.blocks[0].exercises[0].custom, "keep");
});

test("snapshot de prescrição mantém versão A enquanto novas prescrições recebem versão B", () => {
  const versionA = { id: "workout-a", name: "A", tier: "escudeiro", blocks: [{ id: "b", name: "Original", rounds: 1, exercises: [] }] };
  const oldSnapshots = snapshotTreinosPrescricao([versionA], ["workout-a"]);
  const versionB = structuredClone(versionA);
  versionB.name = "B";
  versionB.blocks[0].name = "Editado";
  const newSnapshots = snapshotTreinosPrescricao([versionB], ["workout-a"]);
  assert.equal(oldSnapshots["workout-a"].name, "A");
  assert.equal(oldSnapshots["workout-a"].blocks[0].name, "Original");
  assert.equal(newSnapshots["workout-a"].name, "B");
  assert.equal(newSnapshots["workout-a"].id, "workout-a");
});

test("ordenação pt-BR é imutável, determinística e preserva nomes repetidos", () => {
  const biblioteca = [
    { id: "z", name: "Único", tier: "escudeiro" },
    { id: "b", name: "Árvore", tier: "escudeiro" },
    { id: "c", name: "abacate", tier: "escudeiro" },
    { id: "a", name: "Árvore", tier: "escudeiro" },
  ];
  const originalIds = biblioteca.map(item => item.id);
  const sorted = sortTreinosForDisplay(biblioteca);
  assert.deepEqual(biblioteca.map(item => item.id), originalIds);
  assert.deepEqual(sorted.filter(item => item.name === "Árvore").map(item => item.id), ["a", "b"]);
  assert.deepEqual(sorted.map(item => item.id), ["c", "a", "b", "z"]);
});

test("interface conecta edição em nova aba, snapshots, memória pendente e lista ordenada", async () => {
  const page = await readAppSource();
  assert.match(page, /workoutId: workout\?\.id \|\| null/);
  assert.match(page, /openWorkoutCreator\(window/);
  assert.match(page, /route\.workoutEditId/);
  assert.match(page, /snapshotTreinosPrescricao\(confirmation\.workouts, treinoIds\)/);
  assert.match(page, /setPendingCargas\(current => stageExecutedCarga/);
  assert.match(page, /commitConclusaoTreino\(appStorage, result, nextHistoricoCargas\)/);
  assert.match(page, /prescricaoPickerGroups\(sortedBibliotecaTreinos/);
  assert.doesNotMatch(page, /alunoDeleteConfirmation\.trim\(\) !== "excluir"[\s\S]{0,150}setDuplicatingTreinoNome/);
  assert.doesNotMatch(page, /CARGA PRESCRITA/);
  assert.match(page, /<span className="current-load">\{current && <b className="gr-val">\{current\}<\/b>\}/);
});
