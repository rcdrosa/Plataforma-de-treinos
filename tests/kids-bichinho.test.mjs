// Planeta Terrinha: o bichinho que o monstro derrotado vira FICA no mapa (relato de 23/12/2026 02:36). Regras puras:
// quais paradas viram bichinho (só o monstro com resultado "derrotado"; "foi-embora" e pendente não) e o quadro dele
// (o último da tira derrotada, com uma respiração leve). E a partida salva traz isso de volta (vem de sessao.estados).
import assert from "node:assert/strict";
import test from "node:test";
import { bichinhosDaCena, confirmarDado, criarSessao, entrarParada, reservarExercicio, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";
import { QUADRO_BICHINHO, quadroDoBichinho } from "../src/funcionalidades/kids/motor/sprites.mjs";
import { partidaDoJson, partidaParaJson } from "../src/funcionalidades/kids/partida-salva.mjs";

const T0 = Date.UTC(2026, 11, 24, 9, 0, 0);
const itens = Array.from({ length: 9 }, (_, i) => ({ nome: `Ex ${i}`, medida: "repeticoes", quantidade: 5 }));
const treino = { id: "11111111-1111-4111-8111-111111111111", nome: "Treino Nove", nevoa: 15, itens };
const lia = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", nome: "Lia", personagem: "unicornio" };

function resolver(s, p, resultado) {
  let x = entrarParada(s, p.id);
  x = reservarExercicio(x);
  return terminarParada(x, resultado, T0 + 60_000);
}

test("só o monstro DERROTADO vira bichinho; foi-embora e pendente não; baú também não", () => {
  let s = confirmarDado(criarSessao({ id: "s1", praticante: lia, treino, filaItemId: null, opcoes: {}, semente: 11 }), T0);
  const monstros = s.missao.paradas.filter((p) => p.tipo === "monstro");
  assert.ok(monstros.length >= 2, "o sorteio tem pelo menos 2 monstros");
  const [m1, m2] = monstros;
  const bau = s.missao.paradas.find((p) => p.tipo === "bau");
  for (const c of ["gelo", "floresta", "deserto", "pantano", "vila"]) assert.deepEqual(bichinhosDaCena(s, c), [], "nada antes de enfrentar");
  s = resolver(s, m1, "derrotado");
  s = resolver(s, m2, "foi-embora");
  if (bau) s = resolver(s, bau, "aberto");
  assert.deepEqual(bichinhosDaCena(s, m1.bioma), [{ id: m1.id, x: m1.x, y: m1.y, bioma: m1.bioma }]);
  if (m2.bioma !== m1.bioma) assert.deepEqual(bichinhosDaCena(s, m2.bioma), [], "foi embora: não deixa bichinho");
  const outros = monstros.slice(2).filter((p) => p.bioma !== m1.bioma);
  for (const p of outros) assert.deepEqual(bichinhosDaCena(s, p.bioma).filter((b) => b.id === p.id), [], "pendente: não");
});

test("a partida salva (Continuar mais tarde, recarregar) traz o bichinho de volta", () => {
  let s = confirmarDado(criarSessao({ id: "s2", praticante: lia, treino, filaItemId: null, opcoes: {}, semente: 11 }), T0);
  const m = s.missao.paradas.find((p) => p.tipo === "monstro");
  s = resolver(s, m, "derrotado");
  const volta = partidaDoJson(JSON.parse(JSON.stringify(partidaParaJson(s, T0 + 90_000))));
  assert.deepEqual(bichinhosDaCena(volta, m.bioma).map((b) => b.id), [m.id]);
});

test("o quadro do bichinho: o último da tira derrotada (acena), com respiração leve (até 3%)", () => {
  assert.equal(QUADRO_BICHINHO, 5);
  const escalas = [0, 0.3, 0.7, 1.1, 1.6, 2.4].map((t) => quadroDoBichinho(t));
  for (const q of escalas) {
    assert.equal(q.quadro, 5);
    assert.ok(q.escala >= 0.97 && q.escala <= 1.03, `escala ${q.escala}`);
  }
  assert.ok(new Set(escalas.map((q) => q.escala.toFixed(3))).size > 1, "respira (não é parado)");
});
