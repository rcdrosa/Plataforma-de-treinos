// Planeta Terrinha: o resumo da criança na administração › Crianças (relato de 23/12/2026 02:53). Regras puras:
// os cinco números saem das MESMAS linhas do histórico (resumoDasSessoes, regra de hoje: monstros, baús e figurinhas
// só das sessões CONCLUÍDAS; o tempo soma tempo_ativo_s de TODAS, inclusive as abandonadas) e o formato do tempo.
import assert from "node:assert/strict";
import test from "node:test";
import { resumoParaTela, textoTempoAventura } from "../src/funcionalidades/kids/registro-sessao.mjs";

const linha = (resultado, tempo, monstros, baus, figurinha) => ({ resultado, tempo_ativo_s: tempo, monstros_derrotados: monstros, baus_abertos: baus, figurinha });

test("concluídas e abandonadas misturadas: monstros, baús e figurinhas só das concluídas; o tempo de todas", () => {
  const r = resumoParaTela([
    linha("concluida", 1800, 2, 3, true),
    linha("abandonada", 900, 1, 1, false), // abandonada: só o tempo entra
    linha("concluida", 5400, 1, 2, false),
    { tempo_ativo_s: 0, monstros_derrotados: 1, baus_abertos: 1, figurinha: true }, // linha antiga sem resultado = concluída
  ]);
  assert.deepEqual(r, { jogou: true, treinos: 3, segundos: 8100, monstros: 4, baus: 6, figurinhas: 2, tempo: "2 h 15 min" });
});

test("criança sem sessão: zeros e jogou=false (a tela diz \"Ainda não jogou.\")", () => {
  assert.deepEqual(resumoParaTela([]), { jogou: false, treinos: 0, segundos: 0, monstros: 0, baus: 0, figurinhas: 0, tempo: "0 min" });
  assert.equal(resumoParaTela(undefined).jogou, false);
});

test("só abandonadas: jogou, 0 treinos concluídos, mas o tempo conta", () => {
  const r = resumoParaTela([linha("abandonada", 2700, 3, 2, true)]);
  assert.deepEqual([r.jogou, r.treinos, r.monstros, r.baus, r.figurinhas, r.tempo], [true, 0, 0, 0, 0, "45 min"]);
});

test("formato do tempo de aventura", () => {
  assert.equal(textoTempoAventura(0), "0 min");
  assert.equal(textoTempoAventura(29), "0 min");
  assert.equal(textoTempoAventura(45 * 60), "45 min");
  assert.equal(textoTempoAventura(59 * 60 + 40), "1 h");
  assert.equal(textoTempoAventura(3600), "1 h");
  assert.equal(textoTempoAventura(2 * 3600 + 15 * 60), "2 h 15 min");
  assert.equal(textoTempoAventura(-5), "0 min");
  assert.equal(textoTempoAventura(Number.NaN), "0 min");
});
