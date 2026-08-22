import assert from "node:assert/strict";
import test from "node:test";
import {
  commitExecutedLoads,
  isValidExecutedLoad,
  latestExecutedLoadFromHistory,
  lastExecutedLoad,
  mergeHistoricalExecutedLoads,
  recordExecutedLoad,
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

test("cada confirmação cria memória imediata, cronológica e reidratável", () => {
  const originalMemory = {};
  const with83 = recordExecutedLoad(originalMemory, "ana-id", deadlift, "83 kg", "2026-07-28T10:00:00.000Z");
  const with85 = recordExecutedLoad(with83, "ana-id", deadlift, "85 kg", "2026-07-28T10:01:00.000Z");
  const with87 = recordExecutedLoad(with85, "ana-id", deadlift, "87 kg", "2026-07-28T10:02:00.000Z");
  const entries = with87["ana-id"]["catalog-deadlift"];
  assert.deepEqual(entries.map(entry => entry.load), ["87 kg", "85 kg", "83 kg"]);
  assert.equal(lastExecutedLoad(JSON.parse(JSON.stringify(with87)), "ana-id", deadlift), "87 kg");

  const completionCommit = commitExecutedLoads(with87, "ana-id", stageExecutedLoad({}, deadlift, "87 kg"), [deadlift], "2026-07-28");
  assert.equal(completionCommit["ana-id"]["catalog-deadlift"].length, 3, "concluir não duplica a confirmação mais recente");

  const cleared = stageExecutedLoad({}, deadlift, "");
  assert.equal(Object.hasOwn(cleared, "catalog-deadlift"), true);
  assert.equal(cleared["catalog-deadlift"], "");
  assert.deepEqual(commitExecutedLoads(with87, "ana-id", cleared, [deadlift], "2026-07-29"), with87);
});

test("confirmações validam unidades e permanecem isoladas por praticante e exercício", () => {
  let memory = {};
  memory = recordExecutedLoad(memory, "ana-id", deadlift, "85 kg", "2026-07-28T10:00:00.000Z");
  memory = recordExecutedLoad(memory, "ana-id", squat, "40 s", "2026-07-28T10:01:00.000Z");
  memory = recordExecutedLoad(memory, "bia-id", deadlift, "120 m", "2026-07-28T10:02:00.000Z");
  assert.equal(lastExecutedLoad(memory, "ana-id", deadlift), "85 kg");
  assert.equal(lastExecutedLoad(memory, "ana-id", squat), "40 s");
  assert.equal(lastExecutedLoad(memory, "bia-id", deadlift), "120 m");
  assert.equal(recordExecutedLoad(memory, "ana-id", deadlift, "inválido", "2026-07-28T10:03:00.000Z"), memory);
  assert.equal(recordExecutedLoad(memory, "ana-id", deadlift, "0 kg", "2026-07-28T10:04:00.000Z"), memory);
});

test("compatibilidade incorpora 83 kg do snapshot antes de 85 e 87 sem duplicar releituras", () => {
  const snapshot83 = completion({ id: "snapshot-83", completedAt: "2026-07-28T09:00:00.000Z", load: "83 kg" });
  let memory = recordExecutedLoad({}, "ana-id", deadlift, "85 kg", "2026-07-28T10:00:00.000Z");
  memory = recordExecutedLoad(memory, "ana-id", deadlift, "87 kg", "2026-07-28T11:00:00.000Z");
  const merged = mergeHistoricalExecutedLoads(memory, "ana-id", [snapshot83], [deadlift]);
  assert.deepEqual([...merged["ana-id"]["catalog-deadlift"]].reverse().map(entry => entry.load), ["83 kg", "85 kg", "87 kg"]);
  const reloaded = JSON.parse(JSON.stringify(merged));
  assert.deepEqual(mergeHistoricalExecutedLoads(reloaded, "ana-id", [snapshot83], [deadlift]), reloaded);
  assert.equal(lastExecutedLoad(reloaded, "ana-id", deadlift), "87 kg");
});

test("mesma carga em execuções temporais distintas permanece duas vezes", () => {
  const first = completion({ id: "same-1", completedAt: "2026-07-28T09:00:00.000Z", load: "83 kg" });
  const second = completion({ id: "same-2", completedAt: "2026-07-29T09:00:00.000Z", load: "83 kg" });
  const merged = mergeHistoricalExecutedLoads({}, "ana-id", [first, second], [deadlift]);
  assert.deepEqual(merged["ana-id"]["catalog-deadlift"].map(entry => entry.load), ["83 kg", "83 kg"]);
  assert.notEqual(merged["ana-id"]["catalog-deadlift"][0].recordedAt, merged["ana-id"]["catalog-deadlift"][1].recordedAt);
});
