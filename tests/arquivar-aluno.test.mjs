// C11 (regras do Ricardo): para alunos existe um só estado fora da lista, "Arquivado".
// Ele substitui "desativar" e "quarentena" na tela. Internamente o arquivado continua sendo
// { active: false, quarantined: true } (mesmos campos de antes, sem chave nova).
import test from "node:test";
import assert from "node:assert/strict";
import {
  alunoArquivado,
  alunoExcluido,
  alunosArquivados,
  arquivarAluno,
  arquivarDesativados,
  restaurarAluno,
} from "../src/funcionalidades/alunos/arquivo-aluno.mjs";

const aluno = (id, extra = {}) => ({ id, name: `Aluno ${id}`, role: "practitioner", pin: "1234", active: true, quarantined: false, avatarVariant: "a", ...extra });

test("migração: aluno desativado (active=false, fora da quarentena) vira arquivado; o resto não muda", () => {
  const lista = [
    aluno("ativo"),
    aluno("desativado", { active: false }),
    aluno("quarentena", { active: false, quarantined: true }),
  ];
  const copia = JSON.parse(JSON.stringify(lista));
  const { lista: migrada, mudou } = arquivarDesativados(lista);
  assert.equal(mudou, true);
  assert.deepEqual(migrada.map((item) => [item.id, item.active, item.quarantined]), [
    ["ativo", true, false],
    ["desativado", false, true],
    ["quarentena", false, true],
  ]);
  assert.equal(migrada[1].name, "Aluno desativado", "arquivar guarda tudo, com nome");
  assert.equal(migrada[1].pin, "1234");
  assert.deepEqual(lista, copia, "a lista recebida não é alterada");
  const deNovo = arquivarDesativados(migrada);
  assert.equal(deNovo.mudou, false, "idempotente");
  assert.deepEqual(deNovo.lista, migrada);
});

test("arquivar e restaurar pelo id; arquivado some da escolha (active=false) e volta igual", () => {
  const lista = [aluno("a", { nickname: "Dé" }), aluno("b")];
  const arquivada = arquivarAluno(lista, "a");
  assert.equal(alunoArquivado(arquivada[0]), true);
  assert.equal(arquivada[0].active, false);
  assert.equal(arquivada[0].nickname, "Dé", "arquivar não apaga dado");
  assert.deepEqual(arquivada[1], lista[1]);
  assert.deepEqual(alunosArquivados(arquivada).map((item) => item.id), ["a"]);
  const restaurada = restaurarAluno(arquivada, "a");
  assert.deepEqual(restaurada, lista, "restaurar devolve o aluno como estava");
  assert.deepEqual(arquivarAluno(lista, "nao-existe"), lista);
});

test("aluno excluído de vez não aparece nos arquivados e não pode ser restaurado", () => {
  const removido = aluno("r", { name: "Aluno removido 001", active: false, quarantined: true, pin: "", removedNumber: 1, removedAt: "2026-12-17T00:00:00.000Z" });
  const lista = [removido, aluno("x", { active: false, quarantined: true })];
  assert.equal(alunoExcluido(removido), true);
  assert.equal(alunoArquivado(removido), false);
  assert.deepEqual(alunosArquivados(lista).map((item) => item.id), ["x"]);
  assert.deepEqual(restaurarAluno(lista, "r"), lista);
  assert.deepEqual(arquivarDesativados(lista).mudou, false);
});
