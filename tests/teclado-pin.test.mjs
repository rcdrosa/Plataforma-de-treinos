// Relato R3 (21/12/2026): regras puras de qual tecla vira número nos campos de PIN (src/compartilhado/ui/teclado-pin.mjs).
import assert from "node:assert/strict";
import { test } from "node:test";
import { campoDeTexto, digitoDaTecla } from "../src/compartilhado/ui/teclado-pin.mjs";

test("linha de cima e teclado numérico (com e sem NumLock) viram número; com Ctrl, Alt ou Meta, não", () => {
  for (let n = 0; n <= 9; n += 1) {
    assert.equal(digitoDaTecla({ key: String(n), code: `Digit${n}` }), String(n));
    assert.equal(digitoDaTecla({ key: String(n), code: `Numpad${n}` }), String(n), "NumLock ligado");
  }
  assert.equal(digitoDaTecla({ key: "Insert", code: "Numpad0" }), "0", "NumLock desligado: a tecla 0 do numérico");
  assert.equal(digitoDaTecla({ key: "End", code: "Numpad1" }), "1");
  assert.equal(digitoDaTecla({ key: "1", code: "Digit1", ctrlKey: true }), null);
  assert.equal(digitoDaTecla({ key: "1", code: "Digit1", altKey: true }), null);
  assert.equal(digitoDaTecla({ key: "1", code: "Digit1", metaKey: true }), null);
  assert.equal(digitoDaTecla({ key: "!", code: "Digit1" }), null, "Shift+1 no teclado americano");
  assert.equal(digitoDaTecla({ key: "a", code: "KeyA" }), null);
  assert.equal(digitoDaTecla({ key: "Unidentified", code: "" }), null, "teclado virtual do Android: fica com o onChange");
  assert.equal(digitoDaTecla(null), null);
});

test("campo de texto: caixa, área de texto, lista e editável; botão, caixa de marcar e fundo da página não", () => {
  assert.equal(campoDeTexto({ tagName: "TEXTAREA" }), true);
  assert.equal(campoDeTexto({ tagName: "SELECT" }), true);
  assert.equal(campoDeTexto({ tagName: "INPUT", type: "text" }), true);
  assert.equal(campoDeTexto({ tagName: "INPUT", type: "password" }), true);
  assert.equal(campoDeTexto({ tagName: "INPUT" }), true, "input sem tipo é texto");
  assert.equal(campoDeTexto({ tagName: "DIV", isContentEditable: true }), true);
  assert.equal(campoDeTexto({ tagName: "INPUT", type: "checkbox" }), false);
  assert.equal(campoDeTexto({ tagName: "BUTTON" }), false);
  assert.equal(campoDeTexto({ tagName: "BODY" }), false);
  assert.equal(campoDeTexto(null), false);
});
