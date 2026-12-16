// C6 (regra do Ricardo): no fim da prescrição o aluno vê "Fale com seu professor para uma nova prescrição"
// e o professor recebe um alerta no Acompanhamento.
import test from "node:test";
import assert from "node:assert/strict";
import { MENSAGEM_FIM_PRESCRICAO, situacaoPrescricaoAluno } from "../src/funcionalidades/treinos/situacao-prescricao.mjs";
import { buildAcompanhamentoAlerts } from "../src/funcionalidades/acompanhamento/alertas-acompanhamento.mjs";
import { buildAlunoDashboard } from "../src/funcionalidades/alunos/painel-aluno.mjs";

const conclusao = (letra) => ({ workout: letra, workoutId: `w-${letra}`, date: "2026-12-10" });
const plano = (feitos) => ({ totalCycles: 2, workoutIds: ["w-A", "w-B"], completed: feitos, assignedAt: "2026-12-01" });

test("prescrição cumprida: o aluno vê Fale com seu professor para uma nova prescrição", () => {
  assert.equal(MENSAGEM_FIM_PRESCRICAO, "Fale com seu professor para uma nova prescrição");
  const fim = situacaoPrescricaoAluno(plano(["A", "B", "A", "B"].map(conclusao)));
  assert.deepEqual(fim, { estado: "encerrada", mensagem: MENSAGEM_FIM_PRESCRICAO });
  assert.equal(situacaoPrescricaoAluno(plano(["A", "B", "A"].map(conclusao))).estado, "ativa", "falta um treino: continua ativa");
});

test("perfil de teste que pode repetir o ciclo continua com treino", () => {
  assert.equal(situacaoPrescricaoAluno(plano(["A", "B", "A", "B"].map(conclusao)), { permiteRepetir: true }).estado, "ativa");
});

test("o professor recebe o alerta Prescrição encerrada no Acompanhamento", () => {
  const profile = { id: "ana", name: "Ana", active: true, quarantined: false, level: 1 };
  const item = buildAlunoDashboard({ profile, history: [], plan: plano(["A", "B", "A", "B"].map(conclusao)), workouts: [], teachers: [], evaluationDate: "2026-12-17" });
  const alertas = buildAcompanhamentoAlerts([item], "2026-12-17");
  assert.deepEqual(alertas.map((alerta) => alerta.reasons.map((reason) => [reason.code, reason.label])), [[["completed", "Prescrição encerrada"]]]);
});
