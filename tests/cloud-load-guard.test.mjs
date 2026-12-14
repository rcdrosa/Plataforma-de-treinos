// Carga resiliente da nuvem (bloco 0 das correções pós-design).
// Nenhuma etapa de carga pode ficar sem saída: ao estourar o limite, o app abre com os dados
// deste computador, sem apagar nada. Tudo aqui usa um Supabase FALSO e um IndexedDB FALSO.
import test from "node:test";
import assert from "node:assert/strict";
import { CLOUD_STEP_TIMEOUT_MS, SLOW_STAGE_MS, closeOnVersionChange, hydrateWithLimit, membershipWithLimit, withTimeout } from "../src/funcionalidades/nuvem/limite-carga-nuvem.mjs";
import { createCloudSync, HISTORICO_KEY, SYNC_MESSAGES } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { collectConquistasEspeciais } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { CONQUISTA_ESPECIAL_DB_NAME, createIndexedDbConquistaEspecialBackend } from "../src/funcionalidades/gamificacao/conquistas-especiais.mjs";
import { createIndexedDbActiveStore, createIndexedDbRecoveryStore } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";
const noTimers = { set: () => 0, clear: () => {} };
const never = () => new Promise(() => {});
const ana = JSON.stringify([{ id: "p-ana", name: "Ana" }]);
const history = JSON.stringify({ Ana: [{ id: "h1", date: "2026-12-01", completedAt: "2026-12-01T10:00:00.000Z" }] });
function localData() {
  const storage = memoryStorage();
  storage.setItem(ALUNOS, ana);
  storage.setItem(HISTORICO_KEY, history);
  return storage;
}

test("limites: 15 s por etapa da nuvem e aviso de demora aos 12 s", () => {
  assert.equal(CLOUD_STEP_TIMEOUT_MS, 15_000);
  assert.equal(SLOW_STAGE_MS, 12_000);
});

test("withTimeout devolve o valor quando a promessa termina a tempo e avisa o estouro quando não termina", async () => {
  assert.deepEqual(await withTimeout(Promise.resolve(7), 50), { ok: true, value: 7 });
  const started = Date.now();
  assert.deepEqual(await withTimeout(never(), 30), { ok: false, timedOut: true });
  assert.ok(Date.now() - started < 1000);
  const failed = await withTimeout(Promise.reject(new Error("quebrou")), 50);
  assert.equal(failed.ok, false);
  assert.equal(failed.timedOut, false);
  assert.equal(failed.error.message, "quebrou");
});

test("withTimeout não chama o temporizador como método (no navegador isso dá \"Illegal invocation\")", async () => {
  // imita o navegador: setTimeout/clearTimeout recusam ser chamados com outro "this"
  const browserLike = {
    set(callback, ms) { if (this !== undefined) throw new TypeError("Illegal invocation"); return setTimeout(callback, ms); },
    clear(timer) { if (this !== undefined) throw new TypeError("Illegal invocation"); clearTimeout(timer); },
  };
  assert.deepEqual(await withTimeout(Promise.resolve(1), 50, browserLike), { ok: true, value: 1 });
  assert.deepEqual(await withTimeout(never(), 20, browserLike), { ok: false, timedOut: true });
});

test("cenário (b): nuvem lenta demais na primeira carga abre com os dados locais, sem apagar nada", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-bia", name: "Bia" }] } });
  cloud.remote.listDocuments = never;
  cloud.remote.listHistory = never;
  const storage = localData();
  const before = JSON.stringify([...Array(storage.length)].map((_, index) => storage.key(index)).sort().map((key) => [key, storage.getItem(key)]));
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers });
  const result = await hydrateWithLimit(engine, 30);
  assert.equal(result.status, "timeout");
  const after = JSON.stringify([...Array(storage.length)].map((_, index) => storage.key(index)).sort().map((key) => [key, storage.getItem(key)]));
  assert.equal(after, before, "o estouro do limite não grava nem apaga nada");
  assert.deepEqual(cloud.writes(), []);
});

test("cenário (c): team_members com erro 500 tem saída (login), e team_members sem resposta conta como sem rede", async () => {
  const error500 = { auth: { getSession: async () => ({ data: { session: { user: { id: "u1" } } }, error: null }) }, from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: null, error: { message: "erro simulado", code: "500" } }) }) }) }) };
  const answered = await membershipWithLimit(error500, 50);
  assert.equal(answered.ok, false);
  assert.notEqual(answered.reason, "network");
  const hanging = { auth: { getSession: never }, from: () => { throw new Error("não chega aqui"); } };
  assert.deepEqual(await membershipWithLimit(hanging, 30), { ok: false, reason: "network", timedOut: true });
});

test("cenário (d): a rede cai depois do login: a carga termina offline e os dados locais ficam intactos", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-bia", name: "Bia" }] } });
  cloud.state.offline = true;
  const storage = localData();
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers });
  const result = await hydrateWithLimit(engine, 1000);
  assert.equal(result.status, "offline");
  assert.equal(storage.getItem(ALUNOS), ana);
  assert.equal(storage.getItem(HISTORICO_KEY), history);
  assert.equal(engine.status().state, "offline");
  assert.equal(SYNC_MESSAGES.offline.length > 0, true);
});

function blockedIndexedDb({ fireBlocked }) {
  // outra aba segura a conexão antiga: o pedido de abertura dispara "blocked" (ou nada) e nunca conclui
  return {
    databases: async () => [{ name: CONQUISTA_ESPECIAL_DB_NAME, version: 2 }],
    open() {
      const request = {};
      if (fireBlocked) setTimeout(() => request.onblocked?.({ oldVersion: 1, newVersion: 2 }), 5);
      return request;
    },
  };
}

test("cenário (e): IndexedDB bloqueado por outra aba não prende a coleta de conquistas especiais", async () => {
  await assert.rejects(collectConquistasEspeciais(blockedIndexedDb({ fireBlocked: true })), /blocked/i);
  const silent = await withTimeout(collectConquistasEspeciais(blockedIndexedDb({ fireBlocked: false })), 30);
  assert.deepEqual(silent, { ok: false, timedOut: true });
});

test("cenário (e): com a nuvem cheia, uma coleta de conquistas especiais presa não impede a carga de terminar", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-ana", name: "Ana" }] } });
  const storage = memoryStorage();
  const especial = { snapshot: never, apply: never };
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers, special: especial });
  const result = await hydrateWithLimit(engine, 50);
  assert.equal(result.status, "timeout", "a etapa estoura o limite em vez de ficar parada");
});

// Cada abertura de banco do app (backup, conquistas especiais, recuperação e banco ativo da restauração),
// executada com um IndexedDB falso: a conexão fecha quando outra aba pede versão nova e "blocked" vira erro, não espera.
function recordingIndexedDb({ blocked = false, withDatabases = true } = {}) {
  const opened = [];
  const factory = {
    open(name) {
      const request = {};
      setTimeout(() => {
        if (blocked) { request.onblocked?.({ oldVersion: 1, newVersion: 2 }); return; }
        const db = { name, version: 2, closed: false, objectStoreNames: { contains: () => true }, transaction() { throw new Error("fim-do-teste"); }, close() { this.closed = true; } };
        opened.push(db);
        Object.defineProperty(request, "result", { value: db });
        request.onsuccess?.();
      }, 1);
      return request;
    },
  };
  if (withDatabases) factory.databases = async () => [{ name: CONQUISTA_ESPECIAL_DB_NAME, version: 2 }];
  return { factory, opened };
}
const aberturas = {
  "backup: coleta de conquistas especiais": (factory) => collectConquistasEspeciais(factory),
  "conquistas especiais: leitura": (factory) => createIndexedDbConquistaEspecialBackend(factory).readAll(),
  "conquistas especiais: gravação": (factory) => createIndexedDbConquistaEspecialBackend(factory).mutate(() => {}),
  "restauração: banco de recuperação": (factory) => createIndexedDbRecoveryStore(factory).get("x"),
  "restauração: banco ativo": (factory) => createIndexedDbActiveStore(factory).replace({ definitions: [], grants: [] }),
};

test("toda conexão IndexedDB do app fecha quando outra aba pede versão nova", async () => {
  const db = { closed: false, close() { this.closed = true; } };
  assert.equal(closeOnVersionChange(db), db);
  db.onversionchange();
  assert.equal(db.closed, true);
  const casos = [...Object.entries(aberturas), ["conquistas especiais: descoberta sem databases()", (factory) => createIndexedDbConquistaEspecialBackend(factory).readAll(), { withDatabases: false }]];
  for (const [nome, abrir, opcoes] of casos) {
    const { factory, opened } = recordingIndexedDb(opcoes);
    await abrir(factory).catch(() => {});
    assert.ok(opened.length > 0, `${nome}: abriu o banco`);
    for (const aberto of opened) {
      assert.equal(typeof aberto.onversionchange, "function", `${nome}: onversionchange`);
      aberto.closed = false;
      aberto.onversionchange();
      assert.equal(aberto.closed, true, `${nome}: fecha na versão nova`);
    }
  }
});

test("toda abertura de IndexedDB do app trata \"blocked\" como erro em vez de esperar para sempre", async () => {
  for (const [nome, abrir] of Object.entries(aberturas)) {
    const { factory } = recordingIndexedDb({ blocked: true });
    const result = await withTimeout(abrir(factory).then(() => "resolveu", (error) => error), 200);
    assert.equal(result.ok, true, `${nome}: não pode ficar esperando`);
    assert.match(String(result.value?.message ?? result.value), /blocked/i, nome);
  }
});
