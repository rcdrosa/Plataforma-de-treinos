// Item 6.2: as abas do painel do treinador passam a escrever o próprio endereço (/treinador/<aba>), para o F5 manter a aba.
// Regra pura (enderecoComAba): só troca o trecho da aba, mantém base do site e consulta; fora do painel não mexe em nada.
import test from "node:test";
import assert from "node:assert/strict";
import { enderecoComAba, lerRota } from "../src/app/rotas.mjs";

test("troca a aba no caminho do painel e mantém a consulta (?perfil=…)", () => {
  assert.equal(enderecoComAba("/treinador/acompanhamento", "exercises"), "/treinador/exercicios");
  assert.equal(enderecoComAba("/treinador", "workouts"), "/treinador/treinos");
  assert.equal(enderecoComAba("/treinador/treinos", "security"), "/treinador/seguranca-dados");
  assert.equal(enderecoComAba("/treinador/alunos", "tracking"), "/treinador/acompanhamento");
  assert.equal(enderecoComAba("/treinador/treinos", "teachers"), "/treinador/treinadores");
});

test("no GitHub Pages (subcaminho) a base do site é preservada", () => {
  assert.equal(enderecoComAba("/Plataforma-de-treinos/treinador/acompanhamento", "avatars", "/Plataforma-de-treinos"), "/Plataforma-de-treinos/treinador/avatares");
});

test("fora do painel (aluno, criador de treino, consulta, raiz) não muda nada; aba desconhecida também não", () => {
  for (const caminho of ["/", "/aluno/ana", "/treinador/treinos/novo", "/treinador/treinos/t1/editar", "/treinador/alunos/ana/consulta", "/entrar/administrador"]) {
    assert.equal(enderecoComAba(caminho, "exercises"), null, caminho);
  }
  assert.equal(enderecoComAba("/treinador/treinos", "aba-que-nao-existe"), null);
});

test("o endereço escrito é lido de volta como a mesma aba (ida e volta com lerRota)", () => {
  for (const aba of ["tracking", "workouts", "exercises", "teachers", "practitioners", "achievements", "avatars", "security"]) {
    const caminho = enderecoComAba("/treinador/acompanhamento", aba);
    assert.equal(lerRota(caminho, "?perfil=administrador").get("aba"), caminho.split("/").pop());
  }
});
