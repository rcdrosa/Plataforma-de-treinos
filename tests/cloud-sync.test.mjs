// Sincronização com a nuvem, testada com um Supabase FALSO em memória (sem rede).
// O Supabase real não é tocado por estes testes.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import {
  createCloudSync, documentHash, HISTORY_KEY, historyRow, LOCAL_BEFORE_CLOUD_KEY, SYNC_BASE_KEY, SYNC_QUEUE_KEY,
  SYNCED_DOCUMENT_KEYS, syncStatusMessage, SYNC_MESSAGES,
} from "../app/cloud-sync.mjs";
import { createSpecialAchievementsAdapter, createSupabaseRemote } from "../app/cloud-remote.mjs";
import { specialDocumentsFromDatabase } from "../app/cloud-import.mjs";
import { BACKUP_STORAGE_CATALOG } from "../app/backup-contract.mjs";
import { createBackupPayload } from "../app/backup-export.mjs";

const PRACTITIONERS = "rpg-terra-practitioners";
const MASTER = "rpg-terra-master-profile-v1";
const NOTES = "rpg-terra-exercise-notes";
const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() { return data.size; },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
    dump: () => Object.fromEntries(data),
  };
}

/** Supabase falso: mesmas regras do banco real (versão otimista, histórico com updated_at, nada é apagado). */
function fakeCloud({ docs = {}, history = [] } = {}) {
  let clock = 0;
  const tick = () => new Date(Date.UTC(2026, 0, 1, 0, 0, clock++)).toISOString();
  const state = {
    docs: new Map(Object.entries(docs).map(([key, value]) => [key, { key, value: clone(value), version: 1 }])),
    history: new Map(history.map((row) => [row.id, { ...clone(row), deleted_at: row.deleted_at ?? null, updated_at: tick() }])),
    images: new Map(),
    calls: [],
    offline: false,
  };
  const call = (name, detail) => {
    state.calls.push(detail === undefined ? name : `${name}:${detail}`);
    if (state.offline) throw Object.assign(new Error("TypeError: Failed to fetch"), { offline: true });
  };
  const writes = () => state.calls.filter((item) => /^(insert|update|upsert|softDelete|upload)/.test(item));
  const remote = {
    async listDocuments() { call("listDocuments"); return [...state.docs.values()].map(clone); },
    async listVersions() { call("listVersions"); return [...state.docs.values()].map(({ key, version }) => ({ key, version })); },
    async getDocument(key) { call("getDocument", key); return clone(state.docs.get(key) ?? null); },
    async insertDocument(key, value) {
      call("insert", key);
      if (state.docs.has(key)) return { conflict: true };
      state.docs.set(key, { key, value: clone(value), version: 1 });
      return { version: 1 };
    },
    async updateDocument(key, value, version) {
      call("update", key);
      const doc = state.docs.get(key);
      if (!doc || doc.version !== version) return { conflict: true };
      doc.value = clone(value); doc.version += 1;
      return { version: doc.version };
    },
    async listHistory({ since }) {
      call("listHistory");
      return [...state.history.values()].filter((row) => !since || row.updated_at >= since).map(clone);
    },
    async upsertHistory(rows) {
      call("upsert", rows.map((row) => row.id).join(","));
      for (const row of rows) state.history.set(row.id, { ...clone(row), updated_at: tick() });
    },
    async softDeleteHistory(ids) {
      call("softDelete", ids.join(","));
      for (const id of ids) { const row = state.history.get(id); if (row) Object.assign(row, { deleted_at: tick(), updated_at: tick() }); }
    },
    async uploadImage(path, base64) { call("upload", path); state.images.set(path, base64); },
    async downloadImage(path) { call("download", path); return Uint8Array.from(Buffer.from(state.images.get(path) || "", "base64")); },
  };
  /** Outra máquina da equipe gravando direto na nuvem. */
  const other = {
    setDoc(key, value) { const doc = state.docs.get(key); if (doc) { doc.value = clone(value); doc.version += 1; } else state.docs.set(key, { key, value: clone(value), version: 1 }); },
    putHistory(row) { state.history.set(row.id, { ...clone(row), deleted_at: null, updated_at: tick() }); },
    deleteHistory(id) { Object.assign(state.history.get(id), { deleted_at: tick(), updated_at: tick() }); },
  };
  return { state, remote, other, writes };
}

const noTimers = { set: () => 0, clear: () => {} };
function engineFor(storage, cloud, extra = {}) {
  const notified = [];
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers, notify: (key, oldValue, newValue) => notified.push({ key, oldValue, newValue }), ...extra });
  return { engine, notified };
}
const entry = (id, name = "Ana", day = "01") => ({ id, date: `2026-03-${day}`, completedAt: `2026-03-${day}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A", letter: "A", studentId: `p-${name.toLowerCase()}`, studentName: name });
const row = (item) => historyRow(item.studentName, item, new Map());
const ana = [{ id: "p-ana", name: "Ana" }];

test("primeira abertura numa máquina vazia carrega tudo da nuvem e não envia nada", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana, [MASTER]: { __raw: "texto solto, não é JSON" } }, history: [row(entry("h1"))] });
  const storage = memoryStorage();
  const { engine, notified } = engineFor(storage, cloud);
  const result = await engine.hydrate();
  assert.equal(result.status, "ok");
  assert.deepEqual(JSON.parse(storage.getItem(PRACTITIONERS)), ana);
  assert.equal(storage.getItem(MASTER), "texto solto, não é JSON", "texto puro volta exatamente igual ({__raw})");
  assert.deepEqual(JSON.parse(storage.getItem(HISTORY_KEY)), { Ana: [entry("h1")] });
  assert.deepEqual(cloud.writes(), []);
  assert.equal(engine.status().state, "synced");
  assert.ok(notified.some((item) => item.key === PRACTITIONERS));
  assert.equal(storage.getItem(LOCAL_BEFORE_CLOUD_KEY), null, "sem dado local, não há cópia a guardar");
});

test("nuvem vazia e dados neste computador: não envia nada sozinho e não mexe no local", async () => {
  const cloud = fakeCloud();
  const before = { [PRACTITIONERS]: JSON.stringify(ana), [HISTORY_KEY]: JSON.stringify({ Ana: [entry("h1")] }) };
  const storage = memoryStorage(before);
  const { engine } = engineFor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "needs-initial-upload");
  storage.setItem(PRACTITIONERS, JSON.stringify([...ana, { id: "p-bia", name: "Bia" }]));
  engine.markDirty(PRACTITIONERS);
  await engine.flush();
  await engine.refresh();
  assert.deepEqual(cloud.writes(), []);
  assert.equal(storage.getItem(HISTORY_KEY), before[HISTORY_KEY]);
  assert.equal(engine.status().state, "initial-upload");
  assert.equal(syncStatusMessage(engine.status()), SYNC_MESSAGES["initial-upload"]);
});

test("primeiro contato com dados diferentes: guarda a cópia local antes de aplicar a nuvem, e a cópia nunca é sobrescrita", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana }, history: [row(entry("h1"))] });
  const localOnly = JSON.stringify([{ id: "p-velho", name: "Velho" }]);
  const storage = memoryStorage({ [PRACTITIONERS]: localOnly, [NOTES]: JSON.stringify({ supino: "cotovelo" }), [HISTORY_KEY]: JSON.stringify({ Ana: [entry("h-local", "Ana", "02")] }) });
  const { engine } = engineFor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "ok");
  const copy = JSON.parse(storage.getItem(LOCAL_BEFORE_CLOUD_KEY));
  assert.equal(copy.documents[PRACTITIONERS], localOnly, "a versão daqui ficou guardada");
  assert.deepEqual(JSON.parse(storage.getItem(PRACTITIONERS)), ana);
  assert.deepEqual(cloud.state.docs.get(NOTES).value, { supino: "cotovelo" }, "chave que só existia aqui subiu para a nuvem");
  const merged = JSON.parse(storage.getItem(HISTORY_KEY)).Ana.map((item) => item.id).sort();
  assert.deepEqual(merged, ["h-local", "h1"], "histórico é somado, nada some");
  assert.ok(cloud.state.history.has("h-local"));
  const savedAt = copy.savedAt;
  await engineFor(storage, cloud).engine.hydrate();
  assert.equal(JSON.parse(storage.getItem(LOCAL_BEFORE_CLOUD_KEY)).savedAt, savedAt);
});

test("primeiro contato com uma cópia antiga de outra vez: o valor daqui vai para a fila antes de ser trocado", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const localNow = JSON.stringify([{ id: "p-novo", name: "Novo" }]);
  const storage = memoryStorage({ [PRACTITIONERS]: localNow, [LOCAL_BEFORE_CLOUD_KEY]: JSON.stringify({ savedAt: "2025-01-01T00:00:00.000Z", documents: { [PRACTITIONERS]: "[]" } }) });
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  const queue = JSON.parse(storage.getItem(SYNC_QUEUE_KEY));
  assert.ok(queue.conflicts.some((item) => item.key === PRACTITIONERS && item.localValue === localNow));
  assert.deepEqual(JSON.parse(storage.getItem(PRACTITIONERS)), ana);
});

test("gravação otimista: envia só o que mudou, com a versão que leu", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  const next = [...ana, { id: "p-bia", name: "Bia" }];
  storage.setItem(PRACTITIONERS, JSON.stringify(next));
  engine.markDirty(PRACTITIONERS);
  assert.equal(engine.status().state, "pending");
  await engine.flush();
  assert.deepEqual(cloud.state.docs.get(PRACTITIONERS), { key: PRACTITIONERS, value: next, version: 2 });
  assert.equal(JSON.parse(storage.getItem(SYNC_BASE_KEY)).docs[PRACTITIONERS].version, 2);
  engine.markDirty(PRACTITIONERS);
  await engine.flush();
  assert.deepEqual(cloud.writes(), [`update:${PRACTITIONERS}`], "a segunda marcação sem mudança não envia nada");
  assert.equal(engine.status().state, "synced");
});

test("conflito: outra pessoa salvou antes; a nuvem não é sobrescrita e o valor daqui fica na fila", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const storage = memoryStorage();
  await engineFor(storage, cloud).engine.hydrate();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  const theirs = [{ id: "p-ana", name: "Ana Maria" }];
  cloud.other.setDoc(PRACTITIONERS, theirs);
  const mine = JSON.stringify([...ana, { id: "p-bia", name: "Bia" }]);
  storage.setItem(PRACTITIONERS, mine);
  engine.markDirty(PRACTITIONERS);
  await engine.flush();
  assert.deepEqual(cloud.state.docs.get(PRACTITIONERS).value, theirs, "a nuvem ficou com a versão da outra pessoa");
  assert.equal(storage.getItem(PRACTITIONERS), mine, "nada daqui foi trocado sem aviso");
  const queue = JSON.parse(storage.getItem(SYNC_QUEUE_KEY));
  assert.ok(queue.conflicts.some((item) => item.key === PRACTITIONERS && item.localValue === mine));
  assert.equal(engine.status().state, "conflict");
  assert.equal(syncStatusMessage(engine.status()), "Outra pessoa alterou isto. Recarregue para ver a versão mais nova.");
  // ao recarregar: a versão mais nova é mostrada e a daqui continua guardada na fila
  const reopened = engineFor(storage, cloud).engine;
  await reopened.hydrate();
  assert.deepEqual(JSON.parse(storage.getItem(PRACTITIONERS)), theirs);
  assert.ok(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).conflicts.some((item) => item.localValue === mine));
});

test("sem eco: o que chega da nuvem não é reenviado, mesmo se o app regravar o mesmo valor", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const storage = memoryStorage();
  let engine;
  const notify = (key, _old, value) => { storage.setItem(key, value); engine.markDirty(key); };
  engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers, notify });
  await engine.hydrate();
  cloud.other.setDoc(PRACTITIONERS, [{ id: "p-ana", name: "Ana Maria" }]);
  await engine.refresh();
  await engine.flush();
  assert.deepEqual(JSON.parse(storage.getItem(PRACTITIONERS)), [{ id: "p-ana", name: "Ana Maria" }]);
  assert.deepEqual(cloud.writes(), []);
  assert.equal(engine.status().state, "synced");
});

test("sem internet: a mudança fica na fila guardada e sobe quando a conexão volta (mesmo depois de recarregar)", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  cloud.state.offline = true;
  const next = [...ana, { id: "p-bia", name: "Bia" }];
  storage.setItem(PRACTITIONERS, JSON.stringify(next));
  engine.markDirty(PRACTITIONERS);
  await engine.flush();
  assert.equal(engine.status().state, "offline");
  assert.equal(syncStatusMessage(engine.status()), SYNC_MESSAGES.offline);
  assert.deepEqual(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).pending, [PRACTITIONERS]);
  cloud.state.offline = false;
  const reopened = engineFor(storage, cloud).engine;
  await reopened.hydrate();
  assert.deepEqual(cloud.state.docs.get(PRACTITIONERS).value, next);
  assert.deepEqual(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).pending, []);
});

test("histórico vai registro a registro; remover vira deleted_at e nada é apagado de verdade", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana }, history: [row(entry("h1"))] });
  const storage = memoryStorage();
  const { engine, notified } = engineFor(storage, cloud);
  await engine.hydrate();
  storage.setItem(HISTORY_KEY, JSON.stringify({ Ana: [entry("h1"), entry("h2", "Ana", "02")] }));
  engine.markDirty(HISTORY_KEY);
  await engine.flush();
  assert.deepEqual(cloud.writes(), ["upsert:h2"], "só o registro novo sobe");
  storage.setItem(HISTORY_KEY, JSON.stringify({ Ana: [entry("h2", "Ana", "02")] }));
  engine.markDirty(HISTORY_KEY);
  await engine.flush();
  assert.ok(cloud.state.history.get("h1").deleted_at, "h1 ficou marcado como removido");
  assert.ok(cloud.state.history.has("h1"), "a linha continua no banco");
  // outra máquina remove h2 e registra h3
  cloud.other.deleteHistory("h2");
  cloud.other.putHistory(row(entry("h3", "Ana", "03")));
  await engine.refresh();
  assert.deepEqual(JSON.parse(storage.getItem(HISTORY_KEY)).Ana.map((item) => item.id), ["h3"]);
  assert.ok(notified.some((item) => item.key === HISTORY_KEY));
});

test("histórico local ilegível não é trocado nem enviado", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana }, history: [row(entry("h1"))] });
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  storage.setItem(HISTORY_KEY, "{quebrado");
  engine.markDirty(HISTORY_KEY);
  await engine.flush();
  await engine.refresh();
  assert.equal(storage.getItem(HISTORY_KEY), "{quebrado");
  assert.deepEqual(cloud.writes(), []);
});

test("chave que não é dado do usuário fica só neste computador; remover uma chave aqui não apaga a nuvem", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const storage = memoryStorage();
  const { engine } = engineFor(storage, cloud);
  await engine.hydrate();
  storage.setItem("rpg-terra-access-session-v1", "{}");
  engine.markDirty("rpg-terra-access-session-v1");
  storage.removeItem(PRACTITIONERS);
  engine.markDirty(PRACTITIONERS);
  await engine.flush();
  assert.deepEqual(cloud.writes(), []);
  assert.deepEqual(cloud.state.docs.get(PRACTITIONERS).value, ana);
  await engineFor(storage, cloud).engine.hydrate();
  assert.deepEqual(JSON.parse(storage.getItem(PRACTITIONERS)), ana, "ao reabrir, o documento volta da nuvem");
});

test("hash do documento não depende da ordem das chaves (o jsonb reordena)", () => {
  assert.equal(documentHash('{"b":1,"a":{"d":2,"c":3}}'), documentHash('{"a":{"c":3,"d":2},"b":1}'));
  assert.notEqual(documentHash("texto"), documentHash('"texto"'));
  assert.ok(SYNCED_DOCUMENT_KEYS.includes(PRACTITIONERS) && !SYNCED_DOCUMENT_KEYS.includes(HISTORY_KEY));
});

test("as chaves novas da sincronização estão classificadas e o backup continua funcionando", async () => {
  for (const key of [SYNC_QUEUE_KEY, SYNC_BASE_KEY, LOCAL_BEFORE_CLOUD_KEY]) assert.equal(BACKUP_STORAGE_CATALOG[key], "exclude");
  const data = { [PRACTITIONERS]: JSON.stringify(ana), [SYNC_QUEUE_KEY]: "{}", [SYNC_BASE_KEY]: "{}", [LOCAL_BEFORE_CLOUD_KEY]: "{}" };
  const storage = { get length() { return Object.keys(data).length; }, key: (index) => Object.keys(data)[index] ?? null, getItem: (key) => data[key] ?? null, setItem() { throw new Error("o backup não grava"); }, removeItem() { throw new Error("o backup não grava"); } };
  const payload = await createBackupPayload({ storage, indexedDB: { databases: async () => [] }, now: () => new Date("2026-12-12T12:00:00.000Z"), randomUUID: () => "teste-nuvem" });
  const keys = payload.localStorage.documents.map((item) => item.key);
  assert.ok(keys.includes(PRACTITIONERS));
  for (const key of [SYNC_QUEUE_KEY, SYNC_BASE_KEY, LOCAL_BEFORE_CLOUD_KEY]) assert.ok(!keys.includes(key));
});

const PNG = Buffer.from("imagem-de-teste");
const PNG_SHA = (await import("node:crypto")).createHash("sha256").update(PNG).digest("hex");
const specialDatabase = () => ({
  stores: { definitions: [{ id: "special:1", name: "Maratona", imageBinaryId: "special-achievement-image:special:1", imageMime: "image/png", imageSha256: PNG_SHA }], grants: [{ id: "g1", achievementId: "special:1", practitionerId: "p-ana" }] },
  binaries: [{ id: "special-achievement-image:special:1", mime: "image/png", data: PNG.toString("base64"), sha256: PNG_SHA }],
});

test("conquistas especiais: mesmo formato do envio de backup; só troca aqui se todas as imagens conferem", async () => {
  let replaced = null;
  const adapter = createSpecialAchievementsAdapter({ collect: async () => specialDatabase(), replace: async (state) => { replaced = state; } });
  const snapshot = await adapter.snapshot();
  assert.deepEqual(snapshot.definitions, specialDocumentsFromDatabase(specialDatabase()).definitions);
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
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const storage = memoryStorage();
  const adapter = createSpecialAchievementsAdapter({ collect: async () => specialDatabase(), replace: async () => { throw new Error("não deveria trocar"); } });
  const { engine } = engineFor(storage, cloud, { special: adapter });
  await engine.hydrate();
  assert.ok(cloud.state.images.has("special_3A1.png"));
  assert.equal(cloud.state.docs.get("special-achievements/definitions").value[0].id, "special:1");
  // outra máquina muda as concessões; aqui também mudou
  cloud.other.setDoc("special-achievements/grants", []);
  const changed = createSpecialAchievementsAdapter({ collect: async () => { const db = specialDatabase(); db.stores.grants.push({ id: "g2", achievementId: "special:1", practitionerId: "p-bia" }); return db; }, replace: async () => { throw new Error("não deveria trocar"); } });
  const reopened = engineFor(storage, cloud, { special: changed }).engine;
  await reopened.hydrate();
  assert.ok(reopened.status().conflicts.includes("special-achievements"));
  assert.deepEqual(cloud.state.docs.get("special-achievements/grants").value, [], "a nuvem não foi sobrescrita");
});

/** supabase-js falso: guarda a cadeia de chamadas e devolve a resposta configurada. */
function fakeSupabase(answer) {
  const log = [];
  const builder = (table, ops) => new Proxy({}, {
    get(_target, prop) {
      if (prop === "then") return (resolve, reject) => Promise.resolve().then(() => answer(table, ops)).then(resolve, reject);
      return (...args) => { ops.push([prop, ...args]); return builder(table, ops); };
    },
  });
  return { log, from(table) { const ops = []; log.push({ table, ops }); return builder(table, ops); }, storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), download: async () => ({ data: new Blob([PNG]), error: null }) }) } };
}

test("adaptador supabase-js: versão otimista, conflito, falta de rede e histórico paginado", async () => {
  const conflict = createSupabaseRemote(fakeSupabase(() => ({ data: [], error: null })));
  assert.deepEqual(await conflict.updateDocument(PRACTITIONERS, ana, 3), { conflict: true }, "nenhuma linha com aquela versão = outra pessoa salvou antes");
  const client = fakeSupabase(() => ({ data: [{ version: 4 }], error: null }));
  assert.deepEqual(await createSupabaseRemote(client).updateDocument(PRACTITIONERS, ana, 3), { version: 4 });
  assert.deepEqual(client.log[0].ops, [["update", { value: ana, version: 4 }], ["eq", "key", PRACTITIONERS], ["eq", "version", 3], ["select", "version"]]);
  assert.deepEqual(await createSupabaseRemote(fakeSupabase(() => ({ data: null, error: { code: "23505", message: "duplicate key" } }))).insertDocument(PRACTITIONERS, ana), { conflict: true });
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
  for (const dir of ["app/hooks", "components", "lib"]) await walk(dir);
  await walk("app").catch(() => {});
  const allowed = new Set(["lib/app-storage.ts", "lib/cloud-sync-client.ts"]);
  assert.deepEqual([...new Set(offenders)].filter((path) => !allowed.has(path) && !/^app\/[^/]+\.mjs$/.test(path)), []);
});

test("aviso do topo só aparece quando algo não está sincronizado", () => {
  assert.equal(syncStatusMessage({ state: "synced", notices: [] }), "");
  assert.equal(syncStatusMessage({ state: "pending", notices: [] }), "");
  assert.equal(syncStatusMessage({ state: "offline", notices: [] }), SYNC_MESSAGES.offline);
  assert.equal(syncStatusMessage({ state: "error", notices: [] }), SYNC_MESSAGES.error);
  assert.match(syncStatusMessage({ state: "synced", notices: ["Os dados deste computador foram guardados numa cópia de segurança local antes de carregar os da nuvem."] }), /cópia de segurança local/);
});
