import assert from "node:assert/strict";
import test from "node:test";
import { executionCargaSubmissionAllowed, prescricaoProgressLabel, recentTreinoStatus, semanalChartDensity } from "../src/funcionalidades/alunos/clareza-experiencia-aluno.mjs";
import { validateCargaExercicioNumber } from "../src/funcionalidades/exercicios/carga-exercicio.mjs";

test("progresso da prescrição descreve zero, parcial, completo e singular",()=>{
  assert.equal(prescricaoProgressLabel(0,18),"0 de 18 sessões concluídas");
  assert.equal(prescricaoProgressLabel(1,18),"1 de 18 sessões concluídas");
  assert.equal(prescricaoProgressLabel(18,18),"18 de 18 sessões concluídas");
  assert.equal(prescricaoProgressLabel(1,1),"1 de 1 sessão concluída");
});

test("densidade semanal é determinística para zero, poucos e muitos treinos",()=>{
  assert.equal(semanalChartDensity(0),"empty");
  assert.equal(semanalChartDensity(1),"sparse");
  assert.equal(semanalChartDensity(4),"sparse");
  assert.equal(semanalChartDensity(5),"regular");
});

test("últimos treinos distinguem parcial sem poluir o completo",()=>{
  assert.equal(recentTreinoStatus({}, {kind:"complete"}),"Treino concluído");
  assert.equal(recentTreinoStatus({}, {kind:"partial",completedBlockIds:["a"],totalBlockCount:2}),"Parcial · 1 de 2 blocos");
});


test("submissão de carga aceita válida e decimal, rejeita inválida e bloqueia repetição",()=>{
  assert.equal(executionCargaSubmissionAllowed("80",validateCargaExercicioNumber("80")),true);
  assert.equal(executionCargaSubmissionAllowed("80.5",validateCargaExercicioNumber("80.5")),true);
  assert.equal(executionCargaSubmissionAllowed("-1",validateCargaExercicioNumber("-1")),false);
  assert.equal(executionCargaSubmissionAllowed("abc",validateCargaExercicioNumber("abc")),false);
  assert.equal(executionCargaSubmissionAllowed("80",validateCargaExercicioNumber("80"),true),false);
});
