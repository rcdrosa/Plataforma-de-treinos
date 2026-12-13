import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { MAPA_CHAVES, MAPA_FORMATO_BACKUP, MAPA_NOMES_TECNICOS, MARCA_MIGRACAO } from "../app/mapa-legado.mjs";

const doc = await readFile(new URL("../docs/NOMENCLATURA.md", import.meta.url), "utf8");
/** Linhas "| `antigo` | `novo` | ... |" de uma seção (do título até o próximo "## "). */
function pares(titulo) {
  const inicio = doc.indexOf(`## ${titulo}`);
  assert.ok(inicio >= 0, `seção "${titulo}" existe`);
  const fim = doc.indexOf("\n## ", inicio + 3);
  const secao = doc.slice(inicio, fim < 0 ? undefined : fim);
  return [...secao.matchAll(/^\| `([^`]+)` \| `([^`]+)` \|/gm)].map((m) => [m[1], m[2]]);
}

test("docs/NOMENCLATURA.md lista exatamente o mapa de chaves, na mesma ordem", () => {
  assert.deepEqual(pares("Chaves do navegador (localStorage)"), Object.entries(MAPA_CHAVES));
});

test("docs/NOMENCLATURA.md lista exatamente os nomes técnicos e o formato do backup", () => {
  assert.deepEqual(pares("Nomes técnicos (eventos, canais entre abas, chaves de sessão)"), Object.entries(MAPA_NOMES_TECNICOS));
  assert.deepEqual(pares("Formato do backup"), Object.entries(MAPA_FORMATO_BACKUP));
});

test("docs/NOMENCLATURA.md cita a marca da migração", () => {
  assert.match(doc, new RegExp("`" + MARCA_MIGRACAO + "`"));
});
