// F9(c) (segundo lote regras-ricardo-lgpd): o campo «Número de ciclos» começa vazio (não mais 6) e exige um valor
// de 1 a 20 antes de prescrever. Aluno que já tem plano mostra os ciclos do plano.
import test from "node:test";
import assert from "node:assert/strict";
import { MENSAGEM_CICLOS_PRESCRICAO, buildPrescricaoConfirmation, ciclosIniciaisPrescricao, ciclosPrescricaoValidos } from "../src/funcionalidades/treinos/confirmacao-prescricao.mjs";

const biblioteca = [{ id: "w1", name: "Treino A", blocks: [] }];

test("sem plano o campo começa vazio; com plano, os ciclos do plano", () => {
  assert.equal(ciclosIniciaisPrescricao(undefined), 0);
  assert.equal(ciclosIniciaisPrescricao({ totalCycles: 0 }), 0);
  assert.equal(ciclosIniciaisPrescricao({ totalCycles: 4 }), 4);
  assert.equal(ciclosIniciaisPrescricao({ totalCycles: "x" }), 0);
});

test("prescrever exige o número de ciclos (1 a 20), com a frase do motivo", () => {
  for (const vazio of [0, NaN, 21, 2.5]) {
    assert.equal(ciclosPrescricaoValidos(vazio), false, String(vazio));
    assert.equal(buildPrescricaoConfirmation({ studentId: "p1", studentName: "Ana", totalCycles: vazio, workoutIds: ["w1"], workoutLibrary: biblioteca }), null);
  }
  assert.equal(ciclosPrescricaoValidos(3), true);
  assert.equal(buildPrescricaoConfirmation({ studentId: "p1", studentName: "Ana", totalCycles: 3, workoutIds: ["w1"], workoutLibrary: biblioteca }).totalCycles, 3);
  assert.equal(MENSAGEM_CICLOS_PRESCRICAO, "Informe o número de ciclos (de 1 a 20).");
  assert.doesNotMatch(MENSAGEM_CICLOS_PRESCRICAO, /Mestre|Conselheir|Praticante|XP|Quest|Hall/);
});
