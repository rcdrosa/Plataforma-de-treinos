// Planeta Terrinha: que quadro de cada tira aparece em cada momento (motor/sprites.mjs), sem navegador.
import assert from "node:assert/strict";
import { test } from "node:test";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { arquivosDoMonstro, quadroDoMonstroNaCena, quadrosDoJokenpo, recorteDoQuadro, QUADROS } from "../src/funcionalidades/kids/motor/sprites.mjs";
import { CENAS } from "../src/funcionalidades/kids/config/temporada-1.mjs";

test("recorte: quadro i ocupa x = i*largura; fora da faixa fica no primeiro ou no último", () => {
  assert.deepEqual(recorteDoQuadro(3504, 594, 6, 0), { sx: 0, sy: 0, sw: 584, sh: 594 });
  assert.deepEqual(recorteDoQuadro(3504, 594, 6, 5), { sx: 2920, sy: 0, sw: 584, sh: 594 });
  assert.equal(recorteDoQuadro(3504, 594, 6, 9).sx, 2920);
  assert.equal(recorteDoQuadro(3504, 594, 6, -1).sx, 0);
  assert.equal(recorteDoQuadro(2170, 480, QUADROS.terrinha_base, 6).sx, 1860);
});

test("um monstro por bioma, com as 4 tiras", () => {
  const biomas = CENAS.filter((c) => c.id !== "vila").map((c) => c.id).sort();
  assert.deepEqual(biomas, ["deserto", "floresta", "gelo", "pantano"]);
  assert.deepEqual(arquivosDoMonstro("gelo"), { base: "monstro_gelo_base.png", jokenpo: "monstro_gelo_jokenpo.png", reacoes: "monstro_gelo_reacoes.png", derrotado: "monstro_gelo_derrotado.png" });
});

test("na cena: ruge ao aparecer e depois fica parado", () => {
  assert.equal(quadroDoMonstroNaCena("presente", 0, "floresta").quadro, 0);
  assert.equal(quadroDoMonstroNaCena("presente", 0.5, "floresta").quadro, 1);
  assert.equal(quadroDoMonstroNaCena("presente", 2, "floresta").quadro, 0);
  assert.equal(quadroDoMonstroNaCena("presente", 2, "floresta").tira, "base");
});

test("derrotado: a tira inteira (tonto ... acena) e some; no deserto só 0, 4, 5 com poeira entre eles", () => {
  const seq = (bioma) => [...new Set(Array.from({ length: 60 }, (_, i) => quadroDoMonstroNaCena("derrotado", i * 0.1, bioma).quadro))];
  assert.deepEqual(seq("floresta"), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(seq("deserto"), [0, 4, 5]);
  assert.ok(quadroDoMonstroNaCena("derrotado", 0.5, "deserto").poeira > 0.3, "poeira entre o tonto e a versão fofa");
  assert.equal(quadroDoMonstroNaCena("derrotado", 0.5, "floresta").poeira, 0);
  assert.equal(quadroDoMonstroNaCena("derrotado", 1, "floresta").alpha, 1);
  assert.equal(quadroDoMonstroNaCena("derrotado", 10, "floresta").alpha, 0, "depois de acenar, some");
  assert.equal(quadroDoMonstroNaCena("foi-embora", 2, "gelo").alpha, 0);
});

test("jokenpô: os dois sacodem 3 vezes (0, 1, 2) e mostram a jogada (3 pedra, 4 papel, 5 tesoura)", () => {
  const sacode = Array.from({ length: 9 }, (_, i) => quadrosDoJokenpo("balanca", i * 100 + 1, null));
  assert.deepEqual(sacode.map((q) => q.monstro.quadro), [0, 1, 2, 0, 1, 2, 0, 1, 2]);
  assert.deepEqual(sacode.map((q) => q.unicornio.quadro), [0, 1, 2, 0, 1, 2, 0, 1, 2]);
  const q = quadrosDoJokenpo("revela", 100, { crianca: "papel", monstro: "tesoura", resultado: "derrota" });
  assert.deepEqual(q, { monstro: { tira: "jokenpo", quadro: 5 }, unicornio: { tira: "jokenpo", quadro: 4 } });
});

test("jokenpô: criança ganha -> monstro triste (3..5) e unicórnio feliz (0..2); monstro ganha -> o contrário", () => {
  const ganhou = { crianca: "pedra", monstro: "tesoura", resultado: "vitoria" };
  const perdeu = { crianca: "pedra", monstro: "papel", resultado: "derrota" };
  const ao = (j, ms) => quadrosDoJokenpo("revela", ms, j);
  assert.deepEqual([ao(ganhou, 700).monstro, ao(ganhou, 700).unicornio], [{ tira: "reacoes", quadro: 3 }, { tira: "reacoes", quadro: 0 }]);
  assert.deepEqual([ao(ganhou, 1400).monstro.quadro, ao(ganhou, 1400).unicornio.quadro], [5, 2]);
  assert.deepEqual([ao(perdeu, 700).monstro.quadro, ao(perdeu, 700).unicornio.quadro], [0, 3]);
  assert.equal(ao(perdeu, 3000).unicornio.quadro, 5, "termina com o sorriso corajoso");
  const empate = { crianca: "papel", monstro: "papel", resultado: "empate" };
  assert.deepEqual(ao(empate, 1500).monstro, { tira: "jokenpo", quadro: 4 });
});

test("as regras dos quadros não tocam no navegador", () => {
  const armadilha = armarNavegador();
  try {
    quadroDoMonstroNaCena("derrotado", 1, "deserto");
    quadrosDoJokenpo("revela", 900, { crianca: "pedra", monstro: "papel", resultado: "derrota" });
    recorteDoQuadro(600, 100, 6, 2);
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});
