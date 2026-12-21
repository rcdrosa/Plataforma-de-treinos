// C5 (regra do Ricardo): aluno sem prescrição não ganha plano padrão de 6 ciclos.
// A aba do aluno mostra "Aguardando a prescrição do seu professor" e o professor vê "Aguardando prescrição"
// no Acompanhamento. Plano já gravado continua valendo.
import test from "node:test";
import assert from "node:assert/strict";
import { MENSAGEM_AGUARDANDO_PRESCRICAO, baseDoPlanoGuardado, situacaoPrescricaoAluno } from "../src/funcionalidades/treinos/situacao-prescricao.mjs";
import { createConclusaoTreino } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { buildAcompanhamentoAlerts } from "../src/funcionalidades/acompanhamento/alertas-acompanhamento.mjs";
import { buildAlunoDashboard } from "../src/funcionalidades/alunos/painel-aluno.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const LEGADO = ["w-a", "w-b", "w-c"];

test("sem plano gravado não se inventa plano: nenhum treino e nenhum ciclo", () => {
  for (const ausente of [undefined, null, "texto", 7]) {
    assert.deepEqual(baseDoPlanoGuardado(ausente, LEGADO), { totalCycles: 0, workoutIds: [] }, String(ausente));
  }
});

test("plano gravado mantém os treinos e os ciclos dele", () => {
  assert.deepEqual(baseDoPlanoGuardado({ totalCycles: 3, workoutIds: ["x", "y"] }, LEGADO), { totalCycles: 3, workoutIds: ["x", "y"] });
  assert.deepEqual(baseDoPlanoGuardado({ totalCycles: 2, workoutIds: ["1", "2", "3", "4", "5"] }, LEGADO).workoutIds, ["1", "2", "3", "4"], "no máximo 4, como antes");
  // lista vazia gravada = sem treino (antes virava a sequência padrão)
  assert.deepEqual(baseDoPlanoGuardado({ totalCycles: 4, workoutIds: [] }, LEGADO).workoutIds, []);
  // formato antigo, sem o campo workoutIds: era a sequência padrão da época, e o aluno mantém esse plano
  assert.deepEqual(baseDoPlanoGuardado({ totalCycles: 5, completed: [] }, LEGADO), { totalCycles: 5, workoutIds: LEGADO });
  assert.equal(baseDoPlanoGuardado({ workoutIds: ["x"] }, LEGADO).totalCycles, 6, "plano gravado sem número de ciclos continua lendo 6, como antes");
});

test("situação da prescrição: aguardando quando não há treino prescrito", () => {
  const armadilha = armarNavegador();
  let semPlano, vazio, ativa;
  try {
    semPlano = situacaoPrescricaoAluno(undefined);
    vazio = situacaoPrescricaoAluno({ totalCycles: 0, workoutIds: [], completed: [] });
    ativa = situacaoPrescricaoAluno({ totalCycles: 2, workoutIds: ["x"], completed: [] });
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.equal(MENSAGEM_AGUARDANDO_PRESCRICAO, "Aguardando a prescrição do seu treinador");
  assert.deepEqual(semPlano, { estado: "aguardando", mensagem: MENSAGEM_AGUARDANDO_PRESCRICAO });
  assert.deepEqual(vazio, { estado: "aguardando", mensagem: MENSAGEM_AGUARDANDO_PRESCRICAO });
  assert.equal(ativa.estado, "ativa");
});

test("sem prescrição a conclusão do treino é recusada e nada é gravado", () => {
  const workout = { id: "w-a", name: "A", blocks: [{ id: "b1", name: "B1", rounds: 1, exercises: [] }] };
  const plan = { totalCycles: 0, workoutIds: [], completed: [], assignedAt: "2026-12-17" };
  const result = createConclusaoTreino({ studentName: "Ana", practitionerId: "ana", workout, plan, letter: "A", sequence: "A", date: "2026-12-17", completedAt: "2026-12-17T10:00:00.000Z", blocks: workout.blocks, trainingLog: {}, workoutHistory: {}, cyclePlans: {}, executionId: "exec" });
  assert.equal(result.applied, false);
  assert.equal(result.reason, "no-prescription");
  assert.deepEqual(result.cyclePlans, {});
  assert.deepEqual(result.trainingLog, {});
});

test("o professor vê o aviso Aguardando prescrição no Acompanhamento", () => {
  const profile = { id: "ana", name: "Ana", active: true, quarantined: false, level: 1 };
  const item = buildAlunoDashboard({ profile, history: [], plan: undefined, workouts: [], teachers: [], evaluationDate: "2026-12-17" });
  const alertas = buildAcompanhamentoAlerts([item], "2026-12-17");
  assert.equal(alertas.length, 1);
  assert.deepEqual(alertas[0].reasons.map((reason) => [reason.code, reason.label]), [["missing", "Aguardando prescrição"]]);
});
