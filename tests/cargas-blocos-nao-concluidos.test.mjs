// C7 (regra do Ricardo): ao encerrar o treino com cargas digitadas em blocos NÃO concluídos, o app pergunta
// "Você digitou cargas em blocos não concluídos. Salvar?". Salvar guarda essas cargas na memória de cargas do aluno
// (o bloco continua não concluído); Descartar mantém o comportamento antigo (só os blocos concluídos).
import test from "node:test";
import assert from "node:assert/strict";
import { PERGUNTA_CARGAS_NAO_CONCLUIDAS, cargasDigitadasEmBlocosNaoConcluidos, cargasParaGuardarNaConclusao, conclusaoBlocoTreino } from "../src/funcionalidades/treinos/conclusao-parcial-treino.mjs";
import { canonicalExercicioId, commitExecutedCargas } from "../src/funcionalidades/exercicios/memoria-exercicio.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const remada = { id: "e1", catalogExerciseId: "cat-remada", name: "Remada" };
const agacho = { id: "e2", catalogExerciseId: "cat-agacho", name: "Agachamento" };
const prancha = { id: "e3", catalogExerciseId: "cat-prancha", name: "Prancha" };
const blocos = [
  { id: "b1", name: "Bloco 1", rounds: 3, exercises: [remada] },
  { id: "b2", name: "Bloco 2", rounds: 3, exercises: [agacho, prancha] },
];
const conclusao = conclusaoBlocoTreino(blocos, ["b1"]); // b2 ficou sem concluir
const digitadas = { "cat-remada": "20 kg", "cat-agacho": "40 kg", "cat-prancha": " " };

test("acha as cargas digitadas nos blocos não concluídos (vazias não contam)", () => {
  assert.equal(PERGUNTA_CARGAS_NAO_CONCLUIDAS, "Você digitou cargas em blocos não concluídos. Salvar?");
  assert.deepEqual(cargasDigitadasEmBlocosNaoConcluidos(conclusao, digitadas), { "cat-agacho": "40 kg" });
  assert.deepEqual(cargasDigitadasEmBlocosNaoConcluidos(conclusao, { "cat-remada": "20 kg" }), {}, "só carga de bloco concluído: não pergunta");
  assert.deepEqual(cargasDigitadasEmBlocosNaoConcluidos(conclusaoBlocoTreino(blocos, ["b1", "b2"]), digitadas), {}, "treino completo: não pergunta");
});

test("Salvar grava as cargas do bloco não concluído na memória do aluno; Descartar só as dos concluídos", () => {
  const armadilha = armarNavegador();
  let salvar, descartar;
  try {
    salvar = cargasParaGuardarNaConclusao({ conclusaoBloco: conclusao, pendingCargas: digitadas, salvarNaoConcluidos: true });
    descartar = cargasParaGuardarNaConclusao({ conclusaoBloco: conclusao, pendingCargas: digitadas, salvarNaoConcluidos: false });
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  const memoriaSalvar = commitExecutedCargas({}, "ana", salvar.pending, salvar.exercicios, "2026-12-17");
  const memoriaDescartar = commitExecutedCargas({}, "ana", descartar.pending, descartar.exercicios, "2026-12-17");
  assert.deepEqual(memoriaSalvar, { ana: { "cat-remada": [{ load: "20 kg", date: "2026-12-17" }], "cat-agacho": [{ load: "40 kg", date: "2026-12-17" }] } });
  assert.deepEqual(memoriaDescartar, { ana: { "cat-remada": [{ load: "20 kg", date: "2026-12-17" }] } }, "comportamento de antes");
  assert.deepEqual(salvar.exercicios.map(canonicalExercicioId), ["cat-remada", "cat-agacho", "cat-prancha"]);
  // o bloco não vira concluído
  assert.deepEqual(conclusao.completedBlockIds, ["b1"]);
});
