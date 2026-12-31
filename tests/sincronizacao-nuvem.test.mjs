// Sincronização com a nuvem, testada com um Supabase FALSO em memória (sem rede).
// O Supabase real não é tocado por estes testes.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import {
  createCloudSync, documentHash, HISTORICO_KEY, historicoRow, LOCAL_BEFORE_CLOUD_KEY, SYNC_BASE_KEY, SYNC_QUEUE_KEY,
  SYNCED_DOCUMENT_KEYS, syncStatusMessage, SYNC_MESSAGES,
  AVISO_ALTERACOES_GUARDADAS,
} from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { createConquistasEspeciaisAdapter, createSupabaseRemote } from "../src/funcionalidades/nuvem/remoto-nuvem.mjs";
import { especialDocumentsFromDatabase } from "../src/funcionalidades/nuvem/importacao-nuvem.mjs";
import { BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { createBackupPayload } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { registrarExclusoesHistorico } from "../src/funcionalidades/nuvem/exclusoes-historico.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";
const ADMINISTRADOR = "terra-perfil-administrador-v1";
const NOTAS = "terra-exercicios-notas";
const noTimers = { set: () => 0, clear: () => {} };
function engineFor(storage, cloud, extra = {}) {
  const notified = [];
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers, notify: (key, oldValue, newValue) => notified.push({ key, oldValue, newValue }), ...extra });
  return { engine, notified };
}
const entry = (id, name = "Ana", day = "01") => ({ id, date: `2026-03-${day}`, completedAt: `2026-03-${day}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A", letter: "A", studentId: `p-${name.toLowerCase()}`, studentName: name });
const row = (item) => historicoRow(item.studentName, item, new Map());
const ana = [{ id: "p-ana", name: "Ana" }];

test("primeira abertura numa máquina vazia carrega tudo da nuvem e não envia nada", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana, [ADMINISTRADOR]: { __raw: "texto solto, não é JSON" } }, history: [row(entry("h1"))] });
  const storage = memoryStorage();
  const { engine, notified } = engineFor(storage, cloud);
  const result = await engine.hydrate();
  assert.equal(result.status, "ok");
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), ana);
  assert.equal(storage.getItem(ADMINISTRADOR), "texto solto, não é JSON", "texto puro volta exatamente igual ({__raw})");
  assert.deepEqual(JSON.parse(storage.getItem(HISTORICO_KEY)), { "p-ana": [entry("h1")] }, "registro da nuvem entra pelo id do aluno (Parte B)");
  assert.deepEqual(cloud.writes(), []);
  assert.equal(engine.status().state, "synced");
  assert.ok(notified.some((item) => item.key === ALUNOS));
  assert.equal(storage.getItem(LOCAL_BEFORE_CLOUD_KEY), null, "sem dado local, não há cópia a guardar");
});

test("nuvem vazia e navegador vazio: o que for criado aqui (até restaurar um backup) não sobe sozinho", async () => {
  const cloud = fakeCloud();
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "needs-initial-upload");
  storage.setItem(ALUNOS, JSON.stringify(ana));
  engine.markDirty(ALUNOS);
  await engine.flush();
  await engine.refresh();
  assert.deepEqual(cloud.writes(), []);
  assert.equal(engine.status().state, "initial-upload");
});

test("nuvem vazia e dados neste computador: não envia nada sozinho e não mexe no local", async () => {
  const cloud = fakeCloud();
  const before = { [ALUNOS]: JSON.stringify(ana), [HISTORICO_KEY]: JSON.stringify({ Ana: [entry("h1")] }) };
  const storage = memoryStorage(before);
  const { engine } = engineFor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "needs-initial-upload");
  storage.setItem(ALUNOS, JSON.stringify([...ana, { id: "p-bia", name: "Bia" }]));
  engine.markDirty(ALUNOS);
  await engine.flush();
  await engine.refresh();
  assert.deepEqual(cloud.writes(), []);
  assert.equal(storage.getItem(HISTORICO_KEY), before[HISTORICO_KEY]);
  assert.equal(engine.status().state, "initial-upload");
  assert.equal(syncStatusMessage(engine.status()), SYNC_MESSAGES["initial-upload"]);
});

test("primeiro contato com dados diferentes: guarda a cópia local antes de aplicar a nuvem, e a cópia nunca é sobrescrita", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana }, history: [row(entry("h1"))] });
  const localOnly = JSON.stringify([{ id: "p-velho", name: "Velho" }]);
  const storage = memoryStorage({ [ALUNOS]: localOnly, [NOTAS]: JSON.stringify({ supino: "cotovelo" }), [HISTORICO_KEY]: JSON.stringify({ "p-ana": [entry("h-local", "Ana", "02")] }) });
  const { engine } = engineFor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "ok");
  const copy = JSON.parse(storage.getItem(LOCAL_BEFORE_CLOUD_KEY));
  assert.equal(copy.documents[ALUNOS], localOnly, "a versão daqui ficou guardada");
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), ana);
  assert.deepEqual(cloud.state.docs.get(NOTAS).value, { supino: "cotovelo" }, "chave que só existia aqui subiu para a nuvem");
  const merged = JSON.parse(storage.getItem(HISTORICO_KEY))["p-ana"].map((item) => item.id).sort();
  assert.deepEqual(merged, ["h-local", "h1"], "histórico é somado, nada some");
  assert.ok(cloud.state.history.has("h-local"));
  const savedAt = copy.savedAt;
  await engineFor(storage, cloud).engine.hydrate();
  assert.equal(JSON.parse(storage.getItem(LOCAL_BEFORE_CLOUD_KEY)).savedAt, savedAt);
});

test("navegador sem espaço para a cópia e para a fila: o valor daqui é mantido e o app abre", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana }, history: [row(entry("h1"))] });
  const localNow = JSON.stringify([{ id: "p-novo", name: "Novo" }]);
  const localHistorico = JSON.stringify({ Ana: [{ ...entry("h1"), workoutName: "editado aqui" }] });
  const inner = memoryStorage({ [ALUNOS]: localNow, [HISTORICO_KEY]: localHistorico });
  const full = new Set([LOCAL_BEFORE_CLOUD_KEY, SYNC_QUEUE_KEY]);
  const storage = { ...inner, get length() { return inner.length; }, setItem(key, value) { if (full.has(key)) throw new Error("QuotaExceededError"); inner.setItem(key, value); } };
  const { engine } = engineFor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "ok");
  assert.equal(storage.getItem(ALUNOS), localNow);
  assert.equal(storage.getItem(HISTORICO_KEY), localHistorico, "registro diferente e sem cópia: mantido");
  assert.equal(engine.status().state, "conflict");
});

test("primeiro contato com uma cópia antiga de outra vez: o valor daqui vai para a fila antes de ser trocado", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const localNow = JSON.stringify([{ id: "p-novo", name: "Novo" }]);
  const storage = memoryStorage({ [ALUNOS]: localNow, [LOCAL_BEFORE_CLOUD_KEY]: JSON.stringify({ savedAt: "2025-01-01T00:00:00.000Z", documents: { [ALUNOS]: "[]" } }) });
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  const queue = JSON.parse(storage.getItem(SYNC_QUEUE_KEY));
  assert.ok(queue.conflicts.some((item) => item.key === ALUNOS && item.localValue === localNow));
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), ana);
});

test("gravação otimista: envia só o que mudou, com a versão que leu", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  const next = [...ana, { id: "p-bia", name: "Bia" }];
  storage.setItem(ALUNOS, JSON.stringify(next));
  engine.markDirty(ALUNOS);
  assert.equal(engine.status().state, "pending");
  await engine.flush();
  assert.deepEqual(cloud.state.docs.get(ALUNOS), { key: ALUNOS, value: next, version: 2 });
  assert.equal(JSON.parse(storage.getItem(SYNC_BASE_KEY)).docs[ALUNOS].version, 2);
  engine.markDirty(ALUNOS);
  await engine.flush();
  assert.deepEqual(cloud.writes(), [`update:${ALUNOS}`], "a segunda marcação sem mudança não envia nada");
  assert.equal(engine.status().state, "synced");
});

// Item 1 (D1): a outra pessoa mudou a Ana; daqui, a Bia foi acrescentada (parte diferente): junta, nada se perde
test("outra pessoa salvou antes, numa parte diferente: junta (a nuvem fica com as duas mudanças)", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const storage = memoryStorage();
  await engineFor(storage, cloud).engine.hydrate();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  cloud.other.setDoc(ALUNOS, [{ id: "p-ana", name: "Ana Maria" }]);
  storage.setItem(ALUNOS, JSON.stringify([...ana, { id: "p-bia", name: "Bia" }]));
  engine.markDirty(ALUNOS);
  await engine.flush();
  const juntos = [{ id: "p-ana", name: "Ana Maria" }, { id: "p-bia", name: "Bia" }];
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value, juntos, "a nuvem tem a mudança da outra pessoa e a daqui");
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), juntos);
  assert.equal(engine.status().state, "synced");
  assert.equal(engine.status().savedConflicts, 0);
});

test("conflito: outra pessoa salvou antes, na MESMA parte; a nuvem não é sobrescrita e o valor daqui fica na fila", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const storage = memoryStorage();
  await engineFor(storage, cloud).engine.hydrate();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  const theirs = [{ id: "p-ana", name: "Ana Maria" }];
  cloud.other.setDoc(ALUNOS, theirs);
  const mine = JSON.stringify([{ id: "p-ana", name: "Ana Paula" }]);
  storage.setItem(ALUNOS, mine);
  engine.markDirty(ALUNOS);
  await engine.flush();
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value, theirs, "a nuvem ficou com a versão da outra pessoa");
  // D1: naquela parte a nuvem fica (também aqui) e o valor daqui vai para a fila, com aviso
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), theirs);
  const queue = JSON.parse(storage.getItem(SYNC_QUEUE_KEY));
  assert.ok(queue.conflicts.some((item) => item.key === ALUNOS && item.id === "p-ana" && JSON.parse(item.localValue).name === "Ana Paula"), "o valor daqui ficou guardado");
  assert.equal(engine.status().savedConflicts, 1);
  assert.equal(syncStatusMessage(engine.status()), AVISO_ALTERACOES_GUARDADAS);
  // ao recarregar: a versão mais nova é mostrada e a daqui continua guardada na fila
  const reopened = engineFor(storage, cloud).engine;
  await reopened.hydrate();
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), theirs);
  assert.ok(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).conflicts.some((item) => item.id === "p-ana" && JSON.parse(item.localValue).name === "Ana Paula"));
  assert.equal(syncStatusMessage(reopened.status()), AVISO_ALTERACOES_GUARDADAS, "o aviso continua depois de recarregar");
});

test("sem eco: o que chega da nuvem não é reenviado, mesmo se o app regravar o mesmo valor", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const storage = memoryStorage();
  let engine;
  const notify = (key, _old, value) => { storage.setItem(key, value); engine.markDirty(key); };
  engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers, notify });
  await engine.hydrate();
  cloud.other.setDoc(ALUNOS, [{ id: "p-ana", name: "Ana Maria" }]);
  await engine.refresh();
  await engine.flush();
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), [{ id: "p-ana", name: "Ana Maria" }]);
  assert.deepEqual(cloud.writes(), []);
  assert.equal(engine.status().state, "synced");
});

test("sem internet: a mudança fica na fila guardada e sobe quando a conexão volta (mesmo depois de recarregar)", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  cloud.state.offline = true;
  const next = [...ana, { id: "p-bia", name: "Bia" }];
  storage.setItem(ALUNOS, JSON.stringify(next));
  engine.markDirty(ALUNOS);
  await engine.flush();
  assert.equal(engine.status().state, "offline");
  assert.equal(syncStatusMessage(engine.status()), SYNC_MESSAGES.offline);
  assert.deepEqual(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).pending, [ALUNOS]);
  cloud.state.offline = false;
  const reopened = engineFor(storage, cloud).engine;
  await reopened.hydrate();
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value, next);
  assert.deepEqual(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).pending, []);
});

// A1 (M-20261230-02): remover só vira deleted_at com exclusão explícita (sem ela, o registro volta da nuvem:
// tests/nuvem-exclusao-explicita.test.mjs e tests/nuvem-exclusoes-legitimas.test.mjs).
test("histórico vai registro a registro; remover (exclusão explícita) vira deleted_at e nada é apagado de verdade", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana }, history: [row(entry("h1"))] });
  const storage = memoryStorage();
  const { engine, notified } = engineFor(storage, cloud);
  await engine.hydrate();
  storage.setItem(HISTORICO_KEY, JSON.stringify({ "p-ana": [entry("h1"), entry("h2", "Ana", "02")] }));
  engine.markDirty(HISTORICO_KEY);
  await engine.flush();
  assert.deepEqual(cloud.writes(), ["upsert:h2"], "só o registro novo sobe");
  registrarExclusoesHistorico(storage, ["h1"]);
  storage.setItem(HISTORICO_KEY, JSON.stringify({ "p-ana": [entry("h2", "Ana", "02")] }));
  engine.markDirty(HISTORICO_KEY);
  await engine.flush();
  assert.ok(cloud.state.history.get("h1").deleted_at, "h1 ficou marcado como removido");
  assert.ok(cloud.state.history.has("h1"), "a linha continua no banco");
  // outra máquina remove h2 e registra h3
  cloud.other.deleteHistory("h2");
  cloud.other.putHistory(row(entry("h3", "Ana", "03")));
  await engine.refresh();
  assert.deepEqual(JSON.parse(storage.getItem(HISTORICO_KEY))["p-ana"].map((item) => item.id), ["h3"]);
  assert.ok(notified.some((item) => item.key === HISTORICO_KEY));
});

test("histórico local ilegível não é trocado nem enviado", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana }, history: [row(entry("h1"))] });
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  storage.setItem(HISTORICO_KEY, "{quebrado");
  engine.markDirty(HISTORICO_KEY);
  await engine.flush();
  await engine.refresh();
  assert.equal(storage.getItem(HISTORICO_KEY), "{quebrado");
  assert.deepEqual(cloud.writes(), []);
});

test("chave que não é dado do usuário fica só neste computador; remover uma chave aqui não apaga a nuvem", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  storage.setItem("terra-sessao-acesso-v1", "{}");
  engine.markDirty("terra-sessao-acesso-v1");
  storage.removeItem(ALUNOS);
  engine.markDirty(ALUNOS);
  await engine.flush();
  assert.deepEqual(cloud.writes(), []);
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value, ana);
  await engineFor(storage, cloud).engine.hydrate();
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), ana, "ao reabrir, o documento volta da nuvem");
});

test("hash do documento não depende da ordem das chaves (o jsonb reordena)", () => {
  assert.equal(documentHash('{"b":1,"a":{"d":2,"c":3}}'), documentHash('{"a":{"c":3,"d":2},"b":1}'));
  assert.notEqual(documentHash("texto"), documentHash('"texto"'));
  assert.ok(SYNCED_DOCUMENT_KEYS.includes(ALUNOS) && !SYNCED_DOCUMENT_KEYS.includes(HISTORICO_KEY));
});

test("as chaves novas da sincronização estão classificadas e o backup continua funcionando", async () => {
  for (const key of [SYNC_QUEUE_KEY, SYNC_BASE_KEY, LOCAL_BEFORE_CLOUD_KEY]) assert.equal(BACKUP_STORAGE_CATALOGO[key], "exclude");
  const data = { [ALUNOS]: JSON.stringify(ana), [SYNC_QUEUE_KEY]: "{}", [SYNC_BASE_KEY]: "{}", [LOCAL_BEFORE_CLOUD_KEY]: "{}" };
  const storage = { get length() { return Object.keys(data).length; }, key: (index) => Object.keys(data)[index] ?? null, getItem: (key) => data[key] ?? null, setItem() { throw new Error("o backup não grava"); }, removeItem() { throw new Error("o backup não grava"); } };
  const payload = await createBackupPayload({ storage, indexedDB: { databases: async () => [] }, now: () => new Date("2026-12-12T12:00:00.000Z"), randomUUID: () => "teste-nuvem" });
  const keys = payload.localStorage.documents.map((item) => item.key);
  assert.ok(keys.includes(ALUNOS));
  for (const key of [SYNC_QUEUE_KEY, SYNC_BASE_KEY, LOCAL_BEFORE_CLOUD_KEY]) assert.ok(!keys.includes(key));
});

const PNG = Buffer.from("imagem-de-teste");
const PNG_SHA = (await import("node:crypto")).createHash("sha256").update(PNG).digest("hex");
const especialDatabase = () => ({
  stores: { definitions: [{ id: "special:1", name: "Maratona", imageBinaryId: "special-achievement-image:special:1", imageMime: "image/png", imageSha256: PNG_SHA }], grants: [{ id: "g1", achievementId: "special:1", practitionerId: "p-ana" }] },
  binaries: [{ id: "special-achievement-image:special:1", mime: "image/png", data: PNG.toString("base64"), sha256: PNG_SHA }],
});

test("conquistas especiais: mesmo formato do envio de backup; só troca aqui se todas as imagens conferem", async () => {
  let replaced = null;
  const adapter = createConquistasEspeciaisAdapter({ collect: async () => especialDatabase(), replace: async (state) => { replaced = state; } });
  const snapshot = await adapter.snapshot();
  assert.deepEqual(snapshot.definitions, especialDocumentsFromDatabase(especialDatabase()).definitions);
  assert.equal(snapshot.definitions[0].imagePath, "special_3A1.png");
  await assert.rejects(adapter.apply({ definitions: snapshot.definitions, grants: snapshot.grants }, async () => Uint8Array.from(Buffer.from("outra imagem"))));
  assert.equal(replaced, null, "imagem que não confere: nada muda aqui");
  await assert.rejects(adapter.apply({ definitions: [{ id: "x" }], grants: [] }, async () => new Uint8Array()));
  assert.equal(replaced, null, "definição sem imagem: nada muda aqui");
  await adapter.apply({ definitions: snapshot.definitions, grants: snapshot.grants }, async () => Uint8Array.from(PNG));
  assert.equal(replaced.definitions[0].imagePath, undefined);
  assert.ok(replaced.definitions[0].imageBlob instanceof Blob);
  assert.equal(replaced.definitions[0].imageBlob.size, PNG.length);
  assert.deepEqual(replaced.grants, snapshot.grants);
});

test("conquistas especiais sobem (imagem + documentos) e, se diferentes nos dois lados, nada é trocado", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const storage = memoryStorage();
  const adapter = createConquistasEspeciaisAdapter({ collect: async () => especialDatabase(), replace: async () => { throw new Error("não deveria trocar"); } });
  const { engine } = engineFor(storage, cloud, { special: adapter });
  await engine.hydrate();
  assert.ok(cloud.state.images.has("special_3A1.png"));
  assert.equal(cloud.state.docs.get("special-achievements/definitions").value[0].id, "special:1");
  // outra máquina muda as concessões; aqui também mudou
  cloud.other.setDoc("special-achievements/grants", []);
  const changed = createConquistasEspeciaisAdapter({ collect: async () => { const db = especialDatabase(); db.stores.grants.push({ id: "g2", achievementId: "special:1", practitionerId: "p-bia" }); return db; }, replace: async () => { throw new Error("não deveria trocar"); } });
  const reopened = engineFor(storage, cloud, { special: changed }).engine;
  await reopened.hydrate();
  assert.ok(reopened.status().conflicts.includes("special-achievements"));
  assert.deepEqual(cloud.state.docs.get("special-achievements/grants").value, [], "a nuvem não foi sobrescrita");
});

/** supabase-js falso: guarda a cadeia de chamadas e devolve a resposta configurada. */
function fakeSupabase(answer) {
  const log = [];
  const criador = (table, ops) => new Proxy({}, {
    get(_target, prop) {
      if (prop === "then") return (resolve, reject) => Promise.resolve().then(() => answer(table, ops)).then(resolve, reject);
      return (...args) => { ops.push([prop, ...args]); return criador(table, ops); };
    },
  });
  return { log, from(table) { const ops = []; log.push({ table, ops }); return criador(table, ops); }, storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), download: async () => ({ data: new Blob([PNG]), error: null }) }) } };
}

test("adaptador supabase-js: versão otimista, conflito, falta de rede e histórico paginado", async () => {
  const conflict = createSupabaseRemote(fakeSupabase(() => ({ data: [], error: null })));
  assert.deepEqual(await conflict.updateDocument(ALUNOS, ana, 3), { conflict: true }, "nenhuma linha com aquela versão = outra pessoa salvou antes");
  const client = fakeSupabase(() => ({ data: [{ version: 4 }], error: null }));
  assert.deepEqual(await createSupabaseRemote(client).updateDocument(ALUNOS, ana, 3), { version: 4 });
  assert.deepEqual(client.log[0].ops, [["update", { value: ana, version: 4 }], ["eq", "key", ALUNOS], ["eq", "version", 3], ["select", "version"]]);
  assert.deepEqual(await createSupabaseRemote(fakeSupabase(() => ({ data: null, error: { code: "23505", message: "duplicate key" } }))).insertDocument(ALUNOS, ana), { conflict: true });
  const offline = createSupabaseRemote(fakeSupabase(() => ({ data: null, error: { message: "TypeError: Failed to fetch", code: "" } })));
  await assert.rejects(offline.listDocuments(), (error) => error.offline === true);
  const rls = createSupabaseRemote(fakeSupabase(() => ({ data: null, error: { code: "42501", message: "permission denied" } })));
  await assert.rejects(rls.listDocuments(), (error) => error.offline === false);
  let pages = 0;
  const paged = createSupabaseRemote(fakeSupabase((table, ops) => {
    const [, from] = ops.find((op) => op[0] === "range");
    pages += 1;
    return { data: Array.from({ length: from === 0 ? 1000 : 5 }, (_, index) => ({ id: `h${from + index}` })), error: null };
  }));
  assert.equal((await paged.listHistory({ since: null })).length, 1005);
  assert.equal(pages, 2);
  const soft = fakeSupabase(() => ({ data: null, error: null }));
  await createSupabaseRemote(soft).softDeleteHistory(["h1"]);
  assert.equal(soft.log[0].ops[0][0], "update", "remover histórico é update de deleted_at, nunca delete");
  assert.ok(soft.log.every((call) => call.ops.every((op) => op[0] !== "delete")));
});

test("o app só grava no localStorage pela porta única (appStorage)", async () => {
  const offenders = [];
  async function walk(dir) {
    for (const item of await readdir(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true })) {
      const path = `${dir}/${item.name}`;
      if (item.isDirectory()) await walk(path);
      else if (/\.(tsx?|mjs)$/.test(item.name) && !/\.d\.mts$/.test(item.name)) {
        const text = await readFile(new URL(`../${path}`, import.meta.url), "utf8");
        if (/window\.localStorage|(^|[^.\w"'-])localStorage[.,)]/m.test(text.replace(/^\s*\/\/.*$/gm, ""))) offenders.push(path);
      }
    }
  }
  await walk("src"); // Etapa 5: app/, components/ e lib/ moram em src/
  const allowed = new Set(["src/compartilhado/armazenamento/app-storage.ts", "src/funcionalidades/nuvem/cliente-sincronizacao.ts"]);
  assert.deepEqual([...new Set(offenders)].filter((path) => !allowed.has(path) && !/\.mjs$/.test(path)), []);
});

test("aviso do topo só aparece quando algo não está sincronizado", () => {
  assert.equal(syncStatusMessage({ state: "synced", notices: [] }), "");
  assert.equal(syncStatusMessage({ state: "pending", notices: [] }), "");
  assert.equal(syncStatusMessage({ state: "offline", notices: [] }), SYNC_MESSAGES.offline);
  assert.equal(syncStatusMessage({ state: "error", notices: [] }), SYNC_MESSAGES.error);
  assert.match(syncStatusMessage({ state: "synced", notices: ["Os dados deste computador foram guardados numa cópia de segurança local antes de carregar os da nuvem."] }), /cópia de segurança local/);
});
