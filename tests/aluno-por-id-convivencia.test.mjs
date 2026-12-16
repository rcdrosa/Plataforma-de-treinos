// Achados da revisão do lote regras-ricardo-lgpd (Parte B e C12) que perdiam dado. Testa EXECUTANDO as funções.
//  1. Uma aba com a versão antiga do site grava o plano padrão pelo NOME (com data de hoje) por cima de um documento
//     já guardado pelo id: a migração não pode trocar a prescrição do professor pelo plano padrão.
//  2. Histórico guardado como LISTA (formato que a versão antiga aceitava) não pode ser trocado pela demonstração.
//  3. "Arquivar" / "Excluir de vez" escolhe o aluno pelo id guardado na janela, não pela posição na lista.
import test from "node:test";
import assert from "node:assert/strict";
import { PENDENTES_POR_NOME, lerHistoricoGuardado, migrarDocumentoPorAluno } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { alunoDaRemocao } from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const aluno = (id, name, extra = {}) => ({ id, name, role: "practitioner", active: true, quarantined: false, ...extra });
const ana = aluno("practitioner-ana", "Ana"), bia = aluno("practitioner-bia", "Bia");

function memoria(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    get length() { return dados.size; },
    key: (i) => [...dados.keys()][i] ?? null,
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => { dados.set(k, String(v)); },
    removeItem: (k) => { dados.delete(k); },
    ler: (k) => JSON.parse(dados.get(k)),
  };
}

test("plano já guardado pelo id não é trocado pelo plano padrão que uma aba antiga gravou pelo nome", () => {
  const prescrito = { totalCycles: 3, workoutIds: ["w9", "w8"], completed: [{ workoutId: "w9" }], assignedAt: "2026-11-01", updatedAt: "2026-11-20" };
  const padraoDaAbaAntiga = { totalCycles: 6, workoutIds: ["a", "b", "c"], completed: [], assignedAt: "2026-12-17", updatedAt: "2026-12-17" };
  const { documento, conflitos } = migrarDocumentoPorAluno("terra-planos-ciclo", { "practitioner-ana": prescrito, Ana: padraoDaAbaAntiga }, [ana, bia]);
  assert.deepEqual(documento["practitioner-ana"], prescrito, "a prescrição do professor continua valendo");
  assert.deepEqual(documento[PENDENTES_POR_NOME]?.Ana, padraoDaAbaAntiga, "o que veio pelo nome fica guardado de lado, sem apagar");
  assert.equal(conflitos.length, 1);
  assert.equal(conflitos[0].nome, "Ana");
});

test("plano só pelo nome (primeira migração) continua indo para o id", () => {
  const antigo = { totalCycles: 2, workoutIds: ["w1"], completed: [], assignedAt: "2026-10-01", updatedAt: "2026-10-01" };
  const { documento, conflitos } = migrarDocumentoPorAluno("terra-planos-ciclo", { Ana: antigo }, [ana, bia]);
  assert.deepEqual(documento["practitioner-ana"], antigo);
  assert.equal(documento[PENDENTES_POR_NOME], undefined);
  assert.equal(conflitos.length, 0);
});

test("plano igual pelo nome e pelo id não vira pendente", () => {
  const mesmo = { totalCycles: 2, workoutIds: ["w1"], completed: [], updatedAt: "2026-10-01" };
  const { documento, conflitos } = migrarDocumentoPorAluno("terra-planos-ciclo", { "practitioner-ana": mesmo, Ana: { ...mesmo } }, [ana]);
  assert.deepEqual(documento, { "practitioner-ana": mesmo });
  assert.equal(conflitos.length, 0);
});

test("histórico guardado como lista é lido como lista (não vira a demonstração)", () => {
  const lista = [{ id: "h1", studentId: "Ana", studentName: "Ana", date: "2026-12-01", workoutId: "w1" }];
  const storage = memoria({ "terra-alunos": JSON.stringify([ana]), "terra-historico-treinos": JSON.stringify(lista) });
  const armadilha = armarNavegador();
  let lido;
  try { lido = lerHistoricoGuardado(storage); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.deepEqual(lido.valor, lista);
});

test("histórico guardado como objeto continua migrando pelo id; ausente ou inválido devolve null", () => {
  const storage = memoria({ "terra-alunos": JSON.stringify([ana]), "terra-historico-treinos": JSON.stringify({ Ana: [{ id: "h1", date: "2026-12-01" }] }) });
  const lido = lerHistoricoGuardado(storage);
  assert.deepEqual(Object.keys(lido.valor), ["practitioner-ana"]);
  assert.equal(lerHistoricoGuardado(memoria()).valor, null);
  assert.equal(lerHistoricoGuardado(memoria({ "terra-historico-treinos": "{quebrado" })).valor, null);
});

test("a janela de remoção acha o aluno pelo id, mesmo se a lista mudou de ordem", () => {
  const arquivadaAna = aluno("practitioner-ana", "Ana", { active: false, quarantined: true });
  const arquivadaBia = aluno("practitioner-bia", "Bia", { active: false, quarantined: true });
  const pendente = { index: 0, alunoId: "practitioner-ana", step: "initial", action: "permanent" };
  assert.equal(alunoDaRemocao([arquivadaBia, arquivadaAna], pendente)?.id, "practitioner-ana");
  assert.equal(alunoDaRemocao([arquivadaBia], pendente), null, "aluno que sumiu da lista: nada é removido");
  assert.equal(alunoDaRemocao([arquivadaAna, arquivadaBia], { index: 1, step: "initial", action: "permanent" })?.id, "practitioner-bia", "sem id (janela antiga) usa a posição");
  assert.equal(alunoDaRemocao([arquivadaAna], null), null);
});
