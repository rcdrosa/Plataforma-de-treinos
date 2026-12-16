// C2 (Ricardo): endereço de aluno inexistente, arquivado ou removido mostra "Aluno não encontrado".
// Acabam o aluno fantasma (montado a partir do endereço com PIN 0000) e o "primeiro aluno" de reserva.
import assert from "node:assert/strict";
import test from "node:test";
import { alunoAbreNaRota, resolverAlunoDaRota } from "../src/funcionalidades/alunos/rota-aluno.mjs";

const ana = { id: "practitioner-ana", name: "Ana", pin: "1234", active: true, quarantined: false };
const bia = { id: "practitioner-bia", name: "Bia", nickname: "Bi", pin: "0000", active: true, quarantined: false };
const arquivada = { id: "practitioner-caio", name: "Caio", pin: "2222", active: false, quarantined: true };
const removido = { id: "practitioner-davi", name: "Aluno removido 001", pin: "", active: false, quarantined: true, removedNumber: 1, removedAt: "2026-12-17T00:00:00.000Z" };
const alunos = [ana, bia, arquivada, removido];

test("sem aluno no endereço: nada a resolver (sem 'primeiro aluno' de reserva)", () => {
  assert.deepEqual(resolverAlunoDaRota(null, alunos), { estado: "sem-rota", aluno: null });
  assert.deepEqual(resolverAlunoDaRota({ id: "", name: "" }, alunos), { estado: "sem-rota", aluno: null });
});

test("aluno ativo pelo id abre o perfil guardado (o PIN é o dele, nunca 0000 do endereço)", () => {
  const resultado = resolverAlunoDaRota({ id: "practitioner-ana", name: "" }, alunos);
  assert.equal(resultado.estado, "encontrado");
  assert.equal(resultado.aluno, ana);
  assert.equal(resultado.aluno.pin, "1234");
});

test("id inexistente, arquivado ou removido de vez: 'nao-encontrado', sem aluno montado", () => {
  for (const id of ["practitioner-inexistente", arquivada.id, removido.id, "__proto__", "constructor"]) {
    assert.deepEqual(resolverAlunoDaRota({ id, name: "" }, alunos), { estado: "nao-encontrado", aluno: null }, id);
  }
  assert.deepEqual(resolverAlunoDaRota({ id: "practitioner-ana", name: "" }, []), { estado: "nao-encontrado", aluno: null }, "lista vazia");
  assert.deepEqual(resolverAlunoDaRota({ id: "practitioner-ana", name: "" }, null), { estado: "nao-encontrado", aluno: null });
});

test("aluno com active=false (desativado antigo) ou sem PIN válido também não abre", () => {
  assert.equal(alunoAbreNaRota({ ...ana, active: false, quarantined: false }), false);
  assert.equal(alunoAbreNaRota({ ...ana, pin: "" }), false);
  assert.equal(alunoAbreNaRota({ ...ana, pin: 1234 }), false);
  assert.equal(alunoAbreNaRota(ana), true);
  assert.equal(alunoAbreNaRota(null), false);
});

test("link antigo só com o nome (?praticante=): abre só se UM aluno ativo tem esse nome", () => {
  assert.equal(resolverAlunoDaRota({ id: "", name: "Ana" }, alunos).aluno, ana);
  assert.deepEqual(resolverAlunoDaRota({ id: "", name: "Caio" }, alunos), { estado: "nao-encontrado", aluno: null }, "arquivado pelo nome também não");
  assert.deepEqual(resolverAlunoDaRota({ id: "", name: "Ninguém" }, alunos), { estado: "nao-encontrado", aluno: null });
  const repetidos = [ana, { ...ana, id: "practitioner-ana-2", pin: "9999" }];
  assert.deepEqual(resolverAlunoDaRota({ id: "", name: "Ana" }, repetidos), { estado: "nao-encontrado", aluno: null }, "nome repetido: não adivinha");
});
