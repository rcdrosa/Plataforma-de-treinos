// C16 (verificação): trocar o exercício de um aluno vale SÓ para esse aluno. As trocas ficam em
// terra-exercicios-substituicoes = { [id do aluno]: trocas[] } (Parte B), presas à prescrição atual dele;
// o treino da biblioteca e o plano não mudam. Este teste usa as MESMAS funções que o controlador usa.
import test from "node:test";
import assert from "node:assert/strict";
import { createSubstituicaoPrescricao, registrarSubstituicaoDoAluno, substituicoesDoAluno } from "../src/funcionalidades/treinos/personalizacao-prescricao.mjs";
import { lerDocumentoPorAluno, textoDocumentoPorAluno } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { prescricaoTreinoSignature } from "../src/funcionalidades/treinos/selecao-treino-livre.mjs";

const SUBSTITUICOES = "terra-exercicios-substituicoes";
const memoria = (inicial = {}) => { const dados = new Map(Object.entries(inicial)); return { getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, String(v)), removeItem: (k) => dados.delete(k) }; };
// dois alunos com o MESMO nome (Parte B: a chave é o id) e um terceiro
const alunos = [{ id: "aluno-ana-1", name: "Ana" }, { id: "aluno-ana-2", name: "Ana" }, { id: "aluno-bia", name: "Bia" }];
const plano = { totalCycles: 2, workoutIds: ["treino-a"], completed: [], assignedAt: "2026-12-01", updatedAt: "2026-12-01T10:00:00.000Z" };
const treino = { id: "treino-a", name: "A", blocks: [{ id: "b1", name: "B1", rounds: 3, exercises: [{ id: "slot-1", name: "Supino" }] }] };

test("a troca feita para um aluno não aparece para outro aluno (nem para outro com o mesmo nome)", () => {
  const storage = memoria({ "terra-alunos": JSON.stringify(alunos) });
  const treinoAntes = structuredClone(treino);
  const assinatura = (id) => prescricaoTreinoSignature(id, plano);
  const troca = createSubstituicaoPrescricao({ id: "t1", workoutId: "treino-a", blockId: "b1", exerciseId: "slot-1", previousName: "Supino", replacementName: "Flexão" }, assinatura("aluno-ana-1"));
  const mapa = registrarSubstituicaoDoAluno({}, "aluno-ana-1", troca);
  storage.setItem(SUBSTITUICOES, textoDocumentoPorAluno(storage, SUBSTITUICOES, mapa));
  const relido = lerDocumentoPorAluno(storage, SUBSTITUICOES).mapa;
  assert.deepEqual(Object.keys(relido), ["aluno-ana-1"]);
  assert.deepEqual(substituicoesDoAluno(relido, "aluno-ana-1", "treino-a", assinatura("aluno-ana-1")).map((item) => item.replacementName), ["Flexão"]);
  assert.deepEqual(substituicoesDoAluno(relido, "aluno-ana-2", "treino-a", assinatura("aluno-ana-2")), [], "outra Ana, mesmo treino: sem troca");
  assert.deepEqual(substituicoesDoAluno(relido, "aluno-bia", "treino-a", assinatura("aluno-bia")), [], "outro aluno: sem troca");
  assert.deepEqual(substituicoesDoAluno(relido, "constructor", "treino-a", "x"), [], "chave estranha não quebra");
  assert.deepEqual(treino, treinoAntes, "o treino da biblioteca não muda");
});

test("uma segunda troca do mesmo aluno se soma às dele e não mexe nas dos outros", () => {
  const t1 = { id: "t1", workoutId: "treino-a", blockId: "b1", exerciseId: "slot-1", replacementName: "Flexão" };
  const t2 = { id: "t2", workoutId: "treino-a", blockId: "b1", exerciseId: "slot-1", replacementName: "Supino inclinado" };
  const daBia = { id: "tb", workoutId: "treino-a", blockId: "b1", exerciseId: "slot-1", replacementName: "Crucifixo" };
  const inicial = { "aluno-bia": [daBia] };
  const mapa = registrarSubstituicaoDoAluno(registrarSubstituicaoDoAluno(inicial, "aluno-ana-1", t1), "aluno-ana-1", t2);
  assert.deepEqual(mapa["aluno-ana-1"].map((item) => item.id), ["t1", "t2"]);
  assert.deepEqual(mapa["aluno-bia"], [daBia]);
  assert.deepEqual(inicial, { "aluno-bia": [daBia] }, "não altera o mapa recebido");
});
