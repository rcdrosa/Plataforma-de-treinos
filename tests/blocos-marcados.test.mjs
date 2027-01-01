// E6 (M-20270101-01): regra dos blocos marcados do treino em andamento (src/funcionalidades/treinos/blocos-marcados.mjs).
// O caminho pela tela está em navegador-treino-no-meio.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BLOCOS_MARCADOS_KEY, descartarBlocosMarcados, formaDosBlocos, guardarBlocosMarcados, lerBlocosMarcados } from "../src/funcionalidades/treinos/blocos-marcados.mjs";
import { BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { isSyncedKey } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { memoryStorage } from "./helpers/fake-cloud.mjs";

const blocos = [{ id: "b1", rounds: 3, exercises: [{ id: "e1", repetitions: "8" }] }, { id: "b2", rounds: 3, exercises: [] }];
const sessao = (extra = {}) => ({ alunoId: "p-joy", treinoId: "w1", prescricao: "p-joy|2026-12-01|4|w1|0", forma: formaDosBlocos(blocos), ...extra });

test("devolve as marcas só para o mesmo aluno, treino, prescrição e blocos", () => {
  const s = memoryStorage();
  guardarBlocosMarcados(s, sessao(), ["b1", "b2"]);
  assert.deepEqual(lerBlocosMarcados(s, sessao()), ["b1", "b2"]);
  const outros = { aluno: { alunoId: "p-lia" }, treino: { treinoId: "w2" }, prescrição: { prescricao: "p-joy|2026-12-01|4|w1|1" }, blocos: { forma: formaDosBlocos([blocos[0], { ...blocos[1], rounds: 5 }]) }, "sem id": { alunoId: undefined } };
  for (const [o, extra] of Object.entries(outros)) assert.deepEqual(lerBlocosMarcados(s, sessao(extra)), [], `outro ${o}`);
});

test("a ordem das chaves vinda da nuvem não conta como mudança; a ordem dos blocos conta", () => {
  assert.equal(formaDosBlocos([{ rounds: 3, exercises: [{ repetitions: "8", id: "e1" }], id: "b1" }]), formaDosBlocos([blocos[0]]));
  assert.notEqual(formaDosBlocos([blocos[1], blocos[0]]), formaDosBlocos(blocos));
});

test("sem marca, ou ao descartar, nada fica guardado; conteúdo estragado não devolve nada", () => {
  const s = memoryStorage();
  guardarBlocosMarcados(s, sessao(), ["b1"]); guardarBlocosMarcados(s, sessao(), []);
  assert.equal(s.getItem(BLOCOS_MARCADOS_KEY), null);
  guardarBlocosMarcados(s, sessao(), ["b1"]); descartarBlocosMarcados(s, "p-lia");
  assert.deepEqual(lerBlocosMarcados(s, sessao()), ["b1"], "outro aluno concluiu noutra aba: as marcas ficam");
  descartarBlocosMarcados(s, "p-joy"); assert.equal(s.getItem(BLOCOS_MARCADOS_KEY), null);
  s.setItem(BLOCOS_MARCADOS_KEY, "{"); descartarBlocosMarcados(s, "p-joy"); assert.equal(s.getItem(BLOCOS_MARCADOS_KEY), null);
  for (const ruim of ["{", "null", "[]", "7", JSON.stringify({ version: 1, ...sessao(), blocos: "b1" }), JSON.stringify({ version: 2, ...sessao(), blocos: ["b1"] })]) { s.setItem(BLOCOS_MARCADOS_KEY, ruim); assert.deepEqual(lerBlocosMarcados(s, sessao()), [], ruim); }
});

test("a chave é só deste navegador: fora do backup e da nuvem; o valor só tem ids e a prescrição", () => {
  assert.equal(BACKUP_STORAGE_CATALOGO[BLOCOS_MARCADOS_KEY], "exclude");
  assert.equal(isSyncedKey(BLOCOS_MARCADOS_KEY), false);
  const s = memoryStorage(); guardarBlocosMarcados(s, sessao(), ["b1"]);
  assert.deepEqual(Object.keys(JSON.parse(s.getItem(BLOCOS_MARCADOS_KEY))).sort(), ["alunoId", "blocos", "forma", "prescricao", "treinoId", "version"]);
});
