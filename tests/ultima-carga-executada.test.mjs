import assert from "node:assert/strict";
import test from "node:test";
import {
  commitExecutedCargas,
  isValidExecutedCarga,
  latestExecutedCargaFromHistorico,
  lastExecutedCarga,
  mergeHistoricalExecutedCargas,
  registroExecutedCarga,
  stageExecutedCarga,
} from "../src/funcionalidades/exercicios/memoria-exercicio.mjs";

const deadlift = { id: "occurrence-new", catalogExerciseId: "catalog-deadlift", name: "Levantamento terra" };
const deadliftElsewhere = { id: "occurrence-other", catalogExerciseId: "catalog-deadlift", name: "Levantamento terra" };
const squat = { id: "occurrence-squat", catalogExerciseId: "catalog-squat", name: "Agachamento livre" };

function conclusao({ id, studentName = "Ana", completedAt, status, exercise: exercicio = deadlift, load }) {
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
        ...(exercicio.catalogExerciseId ? { catalogExerciseId: exercicio.catalogExerciseId } : {}),
        name: exercicio.name,
        load,
      }],
    }],
  };
}

test("recupera a carga concluída mais recente, não a maior, e ignora rascunho posterior", () => {
  const history = [
    conclusao({ id: "old", completedAt: "2026-07-10T10:00:00.000Z", load: "90 kg" }),
    conclusao({ id: "latest", completedAt: "2026-07-15T18:00:00.000Z", load: "85 kg" }),
    conclusao({ id: "draft", completedAt: "2026-07-18T20:00:00.000Z", status: "draft", load: "100 kg" }),
  ];
  assert.equal(latestExecutedCargaFromHistorico(history, deadlift), "85 kg");
});

test("ordena por completedAt, aceita decimal e ignora cargas vazias, zero ou inválidas", () => {
  const history = [
    conclusao({ id: "valid", completedAt: "2026-07-15T18:00:00.000Z", load: "87,5 kg" }),
    conclusao({ id: "zero", completedAt: "2026-07-16T18:00:00.000Z", load: "0 kg" }),
    conclusao({ id: "empty", completedAt: "2026-07-17T18:00:00.000Z", load: "—" }),
  ];
  assert.equal(latestExecutedCargaFromHistorico(history, deadlift), "87,5 kg");
  assert.equal(isValidExecutedCarga("12,5 kg"), true);
  assert.equal(isValidExecutedCarga("30 segundos"), true);
  assert.equal(isValidExecutedCarga("0 kg"), false);
});

test("identidade canônica atravessa treino, bloco, prescrição e ID de ocorrência sem colisão", () => {
  const history = [conclusao({ id: "done", completedAt: "2026-07-15T18:00:00.000Z", load: "85 kg" })];
  assert.equal(latestExecutedCargaFromHistorico(history, deadliftElsewhere), "85 kg");
  assert.equal(latestExecutedCargaFromHistorico(history, squat), "");
});

test("fallback legado usa somente nome normalizado exato quando o registro não possui ID canônico", () => {
  const legacyExercicio = { id: "legacy", name: "  LEVANTAMENTO   TÉRRA  " };
  const history = [conclusao({
    id: "legacy-done",
    completedAt: "2026-07-15T18:00:00.000Z",
    exercise: legacyExercicio,
    load: "85 kg",
  })];
  assert.equal(latestExecutedCargaFromHistorico(history, deadlift), "85 kg");
  assert.equal(latestExecutedCargaFromHistorico(history, { ...deadlift, name: "Levantamento terra romeno" }), "");
});

test("históricos de praticantes permanecem isolados e ausência de histórico começa vazia", () => {
  const historicos = {
    Ana: [conclusao({ id: "ana", studentName: "Ana", completedAt: "2026-07-15T18:00:00.000Z", load: "85 kg" })],
    Bia: [conclusao({ id: "bia", studentName: "Bia", completedAt: "2026-07-16T18:00:00.000Z", load: "60 kg" })],
    Caio: [],
  };
  assert.equal(latestExecutedCargaFromHistorico(historicos.Ana, deadlift), "85 kg");
  assert.equal(latestExecutedCargaFromHistorico(historicos.Bia, deadlift), "60 kg");
  assert.equal(latestExecutedCargaFromHistorico(historicos.Caio, deadlift), "");
});

test("cada confirmação cria memória imediata, cronológica e reidratável", () => {
  const originalMemory = {};
  const with83 = registroExecutedCarga(originalMemory, "ana-id", deadlift, "83 kg", "2026-07-28T10:00:00.000Z");
  const with85 = registroExecutedCarga(with83, "ana-id", deadlift, "85 kg", "2026-07-28T10:01:00.000Z");
  const with87 = registroExecutedCarga(with85, "ana-id", deadlift, "87 kg", "2026-07-28T10:02:00.000Z");
  const entries = with87["ana-id"]["catalog-deadlift"];
  assert.deepEqual(entries.map(entry => entry.load), ["87 kg", "85 kg", "83 kg"]);
  assert.equal(lastExecutedCarga(JSON.parse(JSON.stringify(with87)), "ana-id", deadlift), "87 kg");

  const conclusaoCommit = commitExecutedCargas(with87, "ana-id", stageExecutedCarga({}, deadlift, "87 kg"), [deadlift], "2026-07-28");
  assert.equal(conclusaoCommit["ana-id"]["catalog-deadlift"].length, 3, "concluir não duplica a confirmação mais recente");

  const cleared = stageExecutedCarga({}, deadlift, "");
  assert.equal(Object.hasOwn(cleared, "catalog-deadlift"), true);
  assert.equal(cleared["catalog-deadlift"], "");
  assert.deepEqual(commitExecutedCargas(with87, "ana-id", cleared, [deadlift], "2026-07-29"), with87);
});

test("confirmações validam unidades e permanecem isoladas por praticante e exercício", () => {
  let memory = {};
  memory = registroExecutedCarga(memory, "ana-id", deadlift, "85 kg", "2026-07-28T10:00:00.000Z");
  memory = registroExecutedCarga(memory, "ana-id", squat, "40 s", "2026-07-28T10:01:00.000Z");
  memory = registroExecutedCarga(memory, "bia-id", deadlift, "120 m", "2026-07-28T10:02:00.000Z");
  assert.equal(lastExecutedCarga(memory, "ana-id", deadlift), "85 kg");
  assert.equal(lastExecutedCarga(memory, "ana-id", squat), "40 s");
  assert.equal(lastExecutedCarga(memory, "bia-id", deadlift), "120 m");
  assert.equal(registroExecutedCarga(memory, "ana-id", deadlift, "inválido", "2026-07-28T10:03:00.000Z"), memory);
  assert.equal(registroExecutedCarga(memory, "ana-id", deadlift, "0 kg", "2026-07-28T10:04:00.000Z"), memory);
});

test("compatibilidade incorpora 83 kg do snapshot antes de 85 e 87 sem duplicar releituras", () => {
  const snapshot83 = conclusao({ id: "snapshot-83", completedAt: "2026-07-28T09:00:00.000Z", load: "83 kg" });
  let memory = registroExecutedCarga({}, "ana-id", deadlift, "85 kg", "2026-07-28T10:00:00.000Z");
  memory = registroExecutedCarga(memory, "ana-id", deadlift, "87 kg", "2026-07-28T11:00:00.000Z");
  const merged = mergeHistoricalExecutedCargas(memory, "ana-id", [snapshot83], [deadlift]);
  assert.deepEqual([...merged["ana-id"]["catalog-deadlift"]].reverse().map(entry => entry.load), ["83 kg", "85 kg", "87 kg"]);
  const reloaded = JSON.parse(JSON.stringify(merged));
  assert.deepEqual(mergeHistoricalExecutedCargas(reloaded, "ana-id", [snapshot83], [deadlift]), reloaded);
  assert.equal(lastExecutedCarga(reloaded, "ana-id", deadlift), "87 kg");
});

test("mesma carga em execuções temporais distintas permanece duas vezes", () => {
  const first = conclusao({ id: "same-1", completedAt: "2026-07-28T09:00:00.000Z", load: "83 kg" });
  const second = conclusao({ id: "same-2", completedAt: "2026-07-29T09:00:00.000Z", load: "83 kg" });
  const merged = mergeHistoricalExecutedCargas({}, "ana-id", [first, second], [deadlift]);
  assert.deepEqual(merged["ana-id"]["catalog-deadlift"].map(entry => entry.load), ["83 kg", "83 kg"]);
  assert.notEqual(merged["ana-id"]["catalog-deadlift"][0].recordedAt, merged["ana-id"]["catalog-deadlift"][1].recordedAt);
});
