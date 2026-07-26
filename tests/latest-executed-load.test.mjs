import assert from "node:assert/strict";
import test from "node:test";
import {
  commitExecutedLoads,
  isValidExecutedLoad,
  latestExecutedLoadFromHistory,
  lastExecutedLoad,
  stageExecutedLoad,
} from "../app/exercise-memory.mjs";

const deadlift = { id: "occurrence-new", catalogExerciseId: "catalog-deadlift", name: "Levantamento terra" };
const deadliftElsewhere = { id: "occurrence-other", catalogExerciseId: "catalog-deadlift", name: "Levantamento terra" };
const squat = { id: "occurrence-squat", catalogExerciseId: "catalog-squat", name: "Agachamento livre" };

function completion({ id, studentName = "Ana", completedAt, status, exercise = deadlift, load }) {
  return {
    id,
    studentId: `${studentName.toLowerCase()}-id`,
    studentName,
    completedAt,
    ...(status ? { status } : {}),
    blocks: [{
      id: `block-${id}`,
      exercises: [{
        id: `history-${id}`,
        ...(exercise.catalogExerciseId ? { catalogExerciseId: exercise.catalogExerciseId } : {}),
        name: exercise.name,
        load,
      }],
    }],
  };
}

test("recupera a carga concluída mais recente, não a maior, e ignora rascunho posterior", () => {
  const history = [
    completion({ id: "old", completedAt: "2026-07-10T10:00:00.000Z", load: "90 kg" }),
    completion({ id: "latest", completedAt: "2026-07-15T18:00:00.000Z", load: "85 kg" }),
    completion({ id: "draft", completedAt: "2026-07-18T20:00:00.000Z", status: "draft", load: "100 kg" }),
  ];
  assert.equal(latestExecutedLoadFromHistory(history, deadlift), "85 kg");
});

test("ordena por completedAt, aceita decimal e ignora cargas vazias, zero ou inválidas", () => {
  const history = [
    completion({ id: "valid", completedAt: "2026-07-15T18:00:00.000Z", load: "87,5 kg" }),
    completion({ id: "zero", completedAt: "2026-07-16T18:00:00.000Z", load: "0 kg" }),
    completion({ id: "empty", completedAt: "2026-07-17T18:00:00.000Z", load: "—" }),
  ];
  assert.equal(latestExecutedLoadFromHistory(history, deadlift), "87,5 kg");
  assert.equal(isValidExecutedLoad("12,5 kg"), true);
  assert.equal(isValidExecutedLoad("30 segundos"), true);
  assert.equal(isValidExecutedLoad("0 kg"), false);
});

test("identidade canônica atravessa treino, bloco, prescrição e ID de ocorrência sem colisão", () => {
  const history = [completion({ id: "done", completedAt: "2026-07-15T18:00:00.000Z", load: "85 kg" })];
  assert.equal(latestExecutedLoadFromHistory(history, deadliftElsewhere), "85 kg");
  assert.equal(latestExecutedLoadFromHistory(history, squat), "");
});

test("fallback legado usa somente nome normalizado exato quando o registro não possui ID canônico", () => {
  const legacyExercise = { id: "legacy", name: "  LEVANTAMENTO   TÉRRA  " };
  const history = [completion({
    id: "legacy-done",
    completedAt: "2026-07-15T18:00:00.000Z",
    exercise: legacyExercise,
    load: "85 kg",
  })];
  assert.equal(latestExecutedLoadFromHistory(history, deadlift), "85 kg");
  assert.equal(latestExecutedLoadFromHistory(history, { ...deadlift, name: "Levantamento terra romeno" }), "");
});

test("históricos de praticantes permanecem isolados e ausência de histórico começa vazia", () => {
  const histories = {
    Ana: [completion({ id: "ana", studentName: "Ana", completedAt: "2026-07-15T18:00:00.000Z", load: "85 kg" })],
    Bia: [completion({ id: "bia", studentName: "Bia", completedAt: "2026-07-16T18:00:00.000Z", load: "60 kg" })],
    Caio: [],
  };
  assert.equal(latestExecutedLoadFromHistory(histories.Ana, deadlift), "85 kg");
  assert.equal(latestExecutedLoadFromHistory(histories.Bia, deadlift), "60 kg");
  assert.equal(latestExecutedLoadFromHistory(histories.Caio, deadlift), "");
});

test("editar ou limpar permanece pendente e só a conclusão cria a nova memória", () => {
  const originalMemory = {};
  const edited = stageExecutedLoad({}, deadlift, "87,5 kg");
  assert.equal(lastExecutedLoad(originalMemory, "ana-id", deadlift), "");
  const completedMemory = commitExecutedLoads(originalMemory, "ana-id", edited, [deadlift], "2026-07-26");
  assert.equal(lastExecutedLoad(completedMemory, "ana-id", deadlift), "87,5 kg");

  const cleared = stageExecutedLoad({}, deadlift, "");
  assert.equal(Object.hasOwn(cleared, "catalog-deadlift"), true);
  assert.equal(cleared["catalog-deadlift"], "");
  assert.deepEqual(commitExecutedLoads(completedMemory, "ana-id", cleared, [deadlift], "2026-07-27"), completedMemory);
});
