// Carga resiliente da nuvem (bloco 0 das correções pós-design).
// Nenhuma etapa de carga pode ficar sem saída: ao estourar o limite, o app abre com os dados
// deste computador, sem apagar nada. Tudo aqui usa um Supabase FALSO e um IndexedDB FALSO.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { CLOUD_STEP_TIMEOUT_MS, SLOW_STAGE_MS, closeOnVersionChange, hydrateWithLimit, membershipWithLimit, withTimeout } from "../app/cloud-load-guard.mjs";
import { createCloudSync, HISTORY_KEY, SYNC_MESSAGES } from "../app/cloud-sync.mjs";
import { collectSpecialAchievements } from "../app/backup-export.mjs";
import { SPECIAL_ACHIEVEMENT_DB_NAME } from "../app/special-achievements.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const PRACTITIONERS = "terra-alunos";
const noTimers = { set: () => 0, clear: () => {} };
const never = () => new Promise(() => {});
const ana = JSON.stringify([{ id: "p-ana", name: "Ana" }]);
const history = JSON.stringify({ Ana: [{ id: "h1", date: "2026-12-01", completedAt: "2026-12-01T10:00:00.000Z" }] });
function localData() {
  const storage = memoryStorage();
  storage.setItem(PRACTITIONERS, ana);
  storage.setItem(HISTORY_KEY, history);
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
  const source = await readFile(new URL("../app/cloud-load-guard.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /set: setTimeout|clear: clearTimeout|timers\.set\(|timers\.clear\(/);
});

test("cenário (b): nuvem lenta demais na primeira carga abre com os dados locais, sem apagar nada", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: [{ id: "p-bia", name: "Bia" }] } });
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
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: [{ id: "p-bia", name: "Bia" }] } });
  cloud.state.offline = true;
  const storage = localData();
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers });
  const result = await hydrateWithLimit(engine, 1000);
  assert.equal(result.status, "offline");
  assert.equal(storage.getItem(PRACTITIONERS), ana);
  assert.equal(storage.getItem(HISTORY_KEY), history);
  assert.equal(engine.status().state, "offline");
  assert.equal(SYNC_MESSAGES.offline.length > 0, true);
});

function blockedIndexedDb({ fireBlocked }) {
  // outra aba segura a conexão antiga: o pedido de abertura dispara "blocked" (ou nada) e nunca conclui
  return {
    databases: async () => [{ name: SPECIAL_ACHIEVEMENT_DB_NAME, version: 2 }],
    open() {
      const request = {};
      if (fireBlocked) setTimeout(() => request.onblocked?.({ oldVersion: 1, newVersion: 2 }), 5);
      return request;
    },
  };
}

test("cenário (e): IndexedDB bloqueado por outra aba não prende a coleta de conquistas especiais", async () => {
  await assert.rejects(collectSpecialAchievements(blockedIndexedDb({ fireBlocked: true })), /blocked/i);
  const silent = await withTimeout(collectSpecialAchievements(blockedIndexedDb({ fireBlocked: false })), 30);
  assert.deepEqual(silent, { ok: false, timedOut: true });
});

test("cenário (e): com a nuvem cheia, uma coleta de conquistas especiais presa não impede a carga de terminar", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: [{ id: "p-ana", name: "Ana" }] } });
  const storage = memoryStorage();
  const special = { snapshot: never, apply: never };
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers, special });
  const result = await hydrateWithLimit(engine, 50);
  assert.equal(result.status, "timeout", "a etapa estoura o limite em vez de ficar parada");
});

test("toda conexão IndexedDB do app fecha quando outra aba pede versão nova", async () => {
  const db = { closed: false, close() { this.closed = true; } };
  assert.equal(closeOnVersionChange(db), db);
  db.onversionchange();
  assert.equal(db.closed, true);
  const sources = await Promise.all(["../app/backup-export.mjs", "../app/special-achievements.mjs", "../app/backup-restoration.mjs"].map((path) => readFile(new URL(path, import.meta.url), "utf8")));
  const opens = sources.join("\n").match(/\.open\(/g).length;
  const guarded = sources.join("\n").match(/closeOnVersionChange\(re(?:q|quest)\.result\)/g)?.length || 0;
  assert.ok(guarded >= opens, `cada abertura de banco precisa de closeOnVersionChange (${guarded} de ${opens})`);
  const onblocked = sources.join("\n").match(/onblocked=/g)?.length || 0;
  assert.ok(onblocked >= opens, `toda abertura trata "blocked" (${onblocked} de ${opens})`);
});

test("portão: as três telas de carga oferecem saída depois de 12 s e registram cada etapa", async () => {
  const [gate, page, client, slow] = await Promise.all([
    readFile(new URL("../components/cloud/CloudGate.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../lib/cloud-sync-client.ts", import.meta.url), "utf8"),
    readFile(new URL("../components/cloud/SlowLoadingActions.tsx", import.meta.url), "utf8"),
  ]);
  // o aviso é um componente só, ligado ao limite SLOW_STAGE_MS, com as duas saídas
  assert.match(slow, /setTimeout\(\(\) => setSlow\(true\), SLOW_STAGE_MS\)/);
  assert.match(slow, /<p>Está demorando mais que o normal\.<\/p>/);
  assert.match(slow, /onClick=\{onRetry\}>Tentar de novo</);
  assert.match(slow, /onClick=\{onLocal\}>Abrir com os dados deste computador</);
  // as três telas de carga usam o aviso: as duas do portão da nuvem e a do portão de restauração
  assert.match(gate, /<p>Conectando à nuvem…<\/p><SlowLoadingActions key="checking" onRetry=\{retry\} onLocal=\{openLocal\} \/>/);
  assert.match(gate, /<p>Carregando os dados da equipe…<\/p><SlowLoadingActions key="syncing" onRetry=\{retry\} onLocal=\{openLocal\} \/>/);
  assert.match(page, /<p>Verificando a integridade dos dados locais…<\/p><SlowLoadingActions onRetry=/);
  // restauração pela metade: não oferece abrir sem terminá-la (misturaria dados)
  assert.match(page, /onLocal=\{pendingRestoration\|\|pendingMigration\?undefined:/);
  // migração dos nomes antigos sem a marca: também não oferece abrir (leria chaves novas pela metade)
  assert.match(page, /const pendingMigration=gate==="checking"&&typeof window!=="undefined"&&!migracaoConcluida\(appStorage\);/);
  assert.match(gate, /console\.info\(`\[nuvem\] etapa \$\{[^}]+\} concluída em \$\{[^}]+\} ms`\)/);
  for (const stage of ["checking", "syncing", "ready"]) assert.match(gate, new RegExp(`logStage\\("${stage}"`));
  assert.match(gate, /console\.error\("\[nuvem\]/);
  assert.doesNotMatch(gate, /\.catch\(\(\) => undefined\)/);
  assert.match(gate, /membershipWithLimit\(/);
  assert.match(client, /hydrateWithLimit\(/);
  assert.match(client, /rejectAfter\(collectSpecialAchievements\(/);
});
