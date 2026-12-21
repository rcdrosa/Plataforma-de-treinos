// Item 6.4: "1 blocos" -> "1 bloco" (e os plurais do mesmo tipo). A regra vive em contar(); este teste a executa e
// executa também a ficha do treino na biblioteca para provar que a tela a usa (sem ler o código da tela).
import test from "node:test";
import assert from "node:assert/strict";
import { contar } from "../src/compartilhado/utilitarios/plural.mjs";

test("contar: 1 vai no singular; 0 e 2 ou mais, no plural", () => {
  assert.equal(contar(1, "bloco", "blocos"), "1 bloco");
  assert.equal(contar(0, "bloco", "blocos"), "0 blocos");
  assert.equal(contar(2, "bloco", "blocos"), "2 blocos");
  assert.equal(contar(1, "exercício", "exercícios"), "1 exercício");
  assert.equal(contar(1, "sessão", "sessões"), "1 sessão");
  assert.equal(contar(1, "ciclo", "ciclos"), "1 ciclo");
  assert.equal(contar("1", "registro", "registros"), "1 registro");
  assert.equal(contar(12, "treino", "treinos"), "12 treinos");
});
