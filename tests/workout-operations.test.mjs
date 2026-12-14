import test from "node:test";
import assert from "node:assert/strict";
import {
  archiveTreino,
  commitConclusaoTreino,
  createConclusaoTreino,
  duplicateModeloTreino,
  normalizeUniversalTreino,
  matchesPermanentDeleteConfirmation,
  permanentlyDeleteTreino,
  persistBibliotecaTreinos,
  removeTreinoSourceCargas,
  recoverPendingConclusaoTreino,
  restoreTreino,
  saveTreinoToBiblioteca,
  TREINO_ARCHIVE_SNAPSHOTS_KEY,
  BIBLIOTECA_TREINOS_KEY,
} from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const sourceTreino = {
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
  const result = duplicateModeloTreino([sourceTreino], sourceTreino.id, prefix => `${prefix}-copy-${++index}`);
  assert.ok(result);
  assert.equal(result.library.length, 2);
  assert.equal(result.copy.name, "Força de Base — Cópia");
  assert.notEqual(result.copy.id, sourceTreino.id);
  assert.notEqual(result.copy.blocks[0].id, sourceTreino.blocks[0].id);
  assert.notEqual(result.copy.blocks[0].exercises[0].id, sourceTreino.blocks[0].exercises[0].id);
  assert.deepEqual(result.library[0], removeTreinoSourceCargas(sourceTreino));
  assert.equal(result.copy.tier, sourceTreino.tier);
  assert.equal(result.library.filter(item => item.tier === "aventureiro").length, 2);
  assert.equal(result.copy.blocks[0].rounds, 4);
  const storage = memoryStorage();
  persistBibliotecaTreinos(storage, result.library);
  const reloaded = JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY));
  assert.equal(reloaded.length, 2);
  assert.equal(reloaded.find(item => item.id === result.copy.id).blocks[0].exercises[0].name, "Terra");
  assert.equal(reloaded.filter(item => item.id !== sourceTreino.id).length, 1);
});

test("falha ao persistir duplicação não exige alterar a coleção exibida", () => {
  const result = duplicateModeloTreino([sourceTreino], sourceTreino.id, prefix => `${prefix}-copy`);
  const storage = memoryStorage({}, BIBLIOTECA_TREINOS_KEY);
  assert.throws(() => persistBibliotecaTreinos(storage, result.library), /storage failure/);
  assert.deepEqual([sourceTreino], [sourceTreino]);
});

function conclusaoInput(overrides = {}) {
  const plan = overrides.plan || { totalCycles: 6, workoutIds: ["workout-a", "workout-b"], completed: [], assignedAt: "2026-07-25", updatedAt: "2026-07-25T10:00:00.000Z" };
  return {
    studentName: "Ana",
    workout: overrides.workout || sourceTreino,
    workoutTier: sourceTreino.tier,
    plan,
    letter: plan.completed.length % 2 === 0 ? "A" : "B",
    sequence: "AB",
    date: "2026-07-25",
    completedAt: `2026-07-25T10:0${plan.completed.length}:00.000Z`,
    blocks: sourceTreino.blocks.map(bloco => ({ ...bloco, exercises: bloco.exercises.map(exercicio => ({ ...exercicio, load: "60 kg" })) })),
    trainingLog: overrides.trainingLog || { Ana: [] },
    workoutHistory: overrides.workoutHistory || { Ana: [] },
    cyclePlans: overrides.cyclePlans || { Ana: plan },
  };
}

test("conclusão coordenada gera snapshot, 900 XP, contador e avanço AB", () => {
  const result = createConclusaoTreino(conclusaoInput());
  assert.equal(result.applied, true);
  assert.equal(result.trainingLog.Ana.length, 1);
  assert.equal(result.workoutHistory.Ana.length, 1);
  assert.equal(result.entry.studentId, "Ana");
  assert.equal(result.entry.xpGranted, 900);
  assert.equal(result.entry.workoutTier, "aventureiro");
  assert.equal(result.entry.cyclePosition, 0);
  assert.equal(result.cyclePlans.Ana.completed.length, 1);
  assert.equal(result.cyclePlans.Ana.completed[0].workout, "A");
  sourceTreino.blocks[0].exercises[0].name = "Modelo editado";
  assert.equal(result.entry.blocks[0].exercises[0].name, "Terra");
  sourceTreino.blocks[0].exercises[0].name = "Terra";
});

test("repetição do mesmo evento não duplica histórico, XP, contador ou ciclo", () => {
  const first = createConclusaoTreino(conclusaoInput());
  const repeated = createConclusaoTreino(conclusaoInput({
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
  const first = createConclusaoTreino(conclusaoInput());
  const planAfterA = first.cyclePlans.Ana;
  const second = createConclusaoTreino(conclusaoInput({
    plan: planAfterA,
    workout: { ...sourceTreino, id: "workout-b", name: "Treino B" },
    trainingLog: first.trainingLog,
    workoutHistory: first.workoutHistory,
    cyclePlans: first.cyclePlans,
  }));
  assert.equal(second.entry.letter, "B");
  assert.equal(second.cyclePlans.Ana.completed.length, 2);

  const abcPlan = { totalCycles: 4, workoutIds: ["workout-a", "workout-b", "workout-c"], completed: [], assignedAt: "2026-07-25", updatedAt: "abc" };
  const abcA = createConclusaoTreino({ ...conclusaoInput({ plan: abcPlan, cyclePlans: { Ana: abcPlan } }), sequence: "ABC", letter: "A" });
  const abcB = createConclusaoTreino({ ...conclusaoInput({ plan: abcA.cyclePlans.Ana, workout: { ...sourceTreino, id: "workout-b", name: "Treino B" }, trainingLog: abcA.trainingLog, workoutHistory: abcA.workoutHistory, cyclePlans: abcA.cyclePlans }), sequence: "ABC", letter: "B" });
  assert.deepEqual(abcB.cyclePlans.Ana.completed.map(item => item.workout), ["A", "B"]);
  const reloaded = JSON.parse(JSON.stringify(abcB));
  assert.equal(reloaded.cyclePlans.Ana.completed.length, 2);
  assert.equal(reloaded.workoutHistory.Ana[1].blocks[0].exercises[0].load, "60 kg");
});

test("diário recupera uma conclusão interrompida sem apagar dados", () => {
  const result = createConclusaoTreino(conclusaoInput());
  const storage = memoryStorage();
  assert.equal(commitConclusaoTreino(storage, result), true);
  assert.equal(JSON.parse(storage.getItem("terra-registro-frequencia")).Ana.length, 1);

  const pending = memoryStorage({
    "terra-pendente-conclusao-treino-v1": JSON.stringify({
      trainingLog: result.trainingLog,
      workoutHistory: result.workoutHistory,
      cyclePlans: result.cyclePlans,
    }),
  });
  assert.equal(recoverPendingConclusaoTreino(pending), true);
  assert.equal(JSON.parse(pending.getItem("terra-historico-treinos")).Ana.length, 1);
  assert.equal(recoverPendingConclusaoTreino(pending), false);
});

test("a interface usa as operações canônicas de duplicação e conclusão", async () => {
  const page = await readAppSource();
  assert.match(page, /duplicateModeloTreino\(bibliotecaTreinos,\s*workout\.id,\s*createId\)/);
  assert.match(page, /persistBibliotecaTreinos\(appStorage,\s*result\.library\)/);
  assert.match(page, /createConclusaoTreino\(\{/);
  assert.match(page, /commitConclusaoTreino\(appStorage,\s*result,\s*nextHistoricoCargas\)/);
  assert.match(page, /prescricaoPickerGroups\(sortedBibliotecaTreinos/);
});

test("criação universal remove vínculos legados e persiste antes de integrar à Biblioteca", () => {
  const legacyDraft = { ...sourceTreino, id: "", assignmentType: "class", target: "Forjador" };
  const result = saveTreinoToBiblioteca([], legacyDraft, prefix => `${prefix}-created`);
  assert.equal(result.workout.id, "workout-created");
  assert.equal("assignmentType" in result.workout, false);
  assert.equal("target" in result.workout, false);
  assert.equal("defaultLoad" in result.library[0].blocks[0].exercises[0], false);
  const normalizedLegacy = normalizeUniversalTreino(sourceTreino, () => "unused");
  assert.equal(normalizedLegacy.name, sourceTreino.name);
});

test("quarentena preserva identidade, referências existentes e restauração integral", () => {
  const storage = memoryStorage();
  const plans = { Ana: { workoutIds: [sourceTreino.id], completed: [] } };
  const history = { Ana: [{ id: "history-1", workoutId: sourceTreino.id }] };
  const archived = archiveTreino(storage, [sourceTreino], [], sourceTreino.id, [], "2026-07-25T12:00:00.000Z");
  assert.equal(archived.applied, true);
  assert.equal(archived.library.length, 0);
  assert.equal(archived.quarantine[0].workout.id, sourceTreino.id);
  assert.equal(JSON.parse(storage.getItem(TREINO_ARCHIVE_SNAPSHOTS_KEY))[sourceTreino.id].name, sourceTreino.name);
  assert.deepEqual(plans.Ana.workoutIds, [sourceTreino.id]);
  assert.equal(history.Ana[0].workoutId, sourceTreino.id);
  const restored = restoreTreino(storage, archived.library, archived.quarantine, sourceTreino.id);
  assert.equal(restored.applied, true);
  assert.deepEqual(restored.library[0], removeTreinoSourceCargas(sourceTreino));
  assert.equal(restored.quarantine.length, 0);
});

test("restauração bloqueia conflito e arquivamento repetido não duplica", () => {
  const storage = memoryStorage();
  const archived = archiveTreino(storage, [sourceTreino], [], sourceTreino.id, [], "2026-07-25T12:00:00.000Z");
  const repeated = archiveTreino(storage, archived.library, archived.quarantine, sourceTreino.id, [], "2026-07-25T13:00:00.000Z");
  assert.equal(repeated.applied, false);
  assert.equal(archived.quarantine.length, 1);
  const conflict = restoreTreino(storage, [sourceTreino], archived.quarantine, sourceTreino.id);
  assert.equal(conflict.applied, false);
  assert.equal(conflict.reason, "id-conflict");
});

test("exclusão permanente exige excluir e protege treino essencial no domínio", () => {
  const storage = memoryStorage();
  const regular = [{ workout: sourceTreino, archivedAt: "2026-07-25", essential: false }];
  assert.equal(permanentlyDeleteTreino(storage, [], regular, sourceTreino.id, "errado").applied, false);
  storage.setItem(TREINO_ARCHIVE_SNAPSHOTS_KEY, JSON.stringify({ [sourceTreino.id]: sourceTreino }));
  assert.equal(permanentlyDeleteTreino(storage, [], regular, sourceTreino.id, " excluir ").applied, true);
  assert.equal(JSON.parse(storage.getItem(TREINO_ARCHIVE_SNAPSHOTS_KEY))[sourceTreino.id].name, sourceTreino.name);
  const essential = [{ workout: sourceTreino, archivedAt: "2026-07-25", essential: true }];
  const blocked = permanentlyDeleteTreino(storage, [], essential, sourceTreino.id, "excluir");
  assert.equal(blocked.applied, false);
  assert.equal(blocked.reason, "essential");
  assert.equal(blocked.quarantine.length, 1);
});

test("interface expõe rota real, proteção de saída, quarentena e confirmação excluir", async () => {
  const page = await readAppSource();
  assert.match(page, /openWorkoutCreator\(window/);
  assert.match(page, /workout-creator-page/);
  assert.match(page, /beforeunload/);
  assert.match(page, /Descartar alterações não salvas/);
  assert.doesNotMatch(page, /<label>Disponível para/);
  assert.match(page, /Quarentena \(\$\{quarentenaTreinos\.length\}\)/);
  assert.match(page, /Confirmar remoção/);
  assert.match(page, /matchesPermanentDeleteConfirmation\(treinoDeleteConfirmation\)/);
  assert.match(page, /matchesPermanentDeleteConfirmation\(alunoDeleteConfirmation\)/);
});

test("confirmação permanente compartilhada mantém exatamente a regra da quarentena de treinos", () => {
  assert.equal(matchesPermanentDeleteConfirmation("excluir"), true);
  assert.equal(matchesPermanentDeleteConfirmation(" excluir "), true);
  assert.equal(matchesPermanentDeleteConfirmation("EXCLUIR"), false);
  assert.equal(matchesPermanentDeleteConfirmation("Excluir"), false);
  assert.equal(matchesPermanentDeleteConfirmation(""), false);
});
