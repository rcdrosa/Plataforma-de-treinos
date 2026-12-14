import assert from "node:assert/strict";
import test from "node:test";
import { propriaDe, temPropria } from "../src/compartilhado/utilitarios/propriedade-propria.mjs";

const NOMES_DO_OBJECT = ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "__defineGetter__"];

test("devolve o valor de chave que existe no próprio objeto", () => {
  const mapa = { a: 1, b: undefined, c: null };
  assert.equal(propriaDe(mapa, "a"), 1);
  assert.equal(propriaDe(mapa, "c"), null);
  assert.equal(temPropria(mapa, "b"), true);
});

test("nomes herdados de todo objeto não contam como chave", () => {
  const mapa = { a: 1 };
  for (const nome of NOMES_DO_OBJECT) {
    assert.equal(temPropria(mapa, nome), false, nome);
    assert.equal(propriaDe(mapa, nome), undefined, nome);
  }
});

test("nome do Object conta quando o objeto o define de verdade", () => {
  const mapa = Object.fromEntries([["constructor", "meu"]]);
  assert.equal(propriaDe(mapa, "constructor"), "meu");
});

test("chave que não é texto ou mapa inválido é recusado sem erro", () => {
  const mapa = { 1: "x", a: 1 };
  for (const chave of [null, undefined, 1, [], {}, true]) assert.equal(propriaDe(mapa, chave), undefined);
  for (const invalido of [null, undefined, 5, "texto"]) assert.equal(propriaDe(invalido, "a"), undefined);
});
