// Envio de backup para o Supabase (parte pura): sem rede real e sem banco.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { generateEncryptedBackup, sha256Hex } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { readValidatedBackupFile } from "../src/funcionalidades/backup/verificacao-backup.mjs";
import { HISTORICO_KEY, createRestWriter, planImport, runImport, summarize, toJsonbValue } from "../src/funcionalidades/nuvem/importacao-nuvem.mjs";

const password = "frase secreta longa do teste!";
const storage = (initial = {}) => {
  const values = new Map(Object.entries(initial));
  return {
    get length() { return values.size; },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem() { throw new Error("write forbidden"); },
    removeItem() { throw new Error("write forbidden"); },
  };
};
const png = () => {
  const bytes = new Uint8Array(33);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
  new DataView(bytes.buffer).setUint32(8, 13);
  bytes.set([73, 72, 68, 82], 12);
  new DataView(bytes.buffer).setUint32(16, 1024);
  new DataView(bytes.buffer).setUint32(20, 1024);
  bytes[24] = 8;
  bytes[25] = 6;
  return bytes;
};
async function indexed() {
  const bytes = png(), hash = await sha256Hex(bytes), blob = new Blob([bytes], { type: "image/png" });
  const definition = { schemaVersion: 1, id: "special-achievement:test", category: "special", name: "Conquista fictícia", edition: "Teste", description: "Descrição fictícia", status: "active", imageBlob: blob, imageFileName: "ficticia.png", imageMime: "image/png", imageSize: blob.size, imageWidth: 1024, imageHeight: 1024, imageSha256: hash, createdAt: "2026-09-01T00:00:00.000Z", updatedAt: "2026-09-01T00:00:00.000Z", everGranted: true };
  const concessao = { id: "grant:test", achievementId: definition.id, practitionerId: "practitioner-ana", status: "active" };
  const db = {
    name: "rpg-terra-special-achievements-v1", version: 2,
    objectStoreNames: { contains: (n) => ["definitions", "grants"].includes(n) },
    transaction() {
      const tx = { objectStore: (n) => ({ getAll() { const request = {}; queueMicrotask(() => request.onsuccess?.()); Object.defineProperty(request, "result", { value: n === "definitions" ? [definition] : [concessao] }); return request; } }) };
      setTimeout(() => tx.oncomplete?.(), 1);
      return tx;
    },
    close() {},
  };
  return { databases: async () => [{ name: db.name, version: 2 }], open() { const request = {}; queueMicrotask(() => request.onsuccess?.()); Object.defineProperty(request, "result", { value: db }); return request; } };
}
const entry = (id, extra = {}) => ({ id, date: "2026-09-05", completedAt: "2026-09-05T10:00:00.000Z", workoutId: "w1", workoutName: "Treino A", letter: "A", blocks: [], ...extra });
const RAW_MARKER = " marcador legado exato ";
const localData = () => ({
  "terra-alunos": JSON.stringify([{ id: "practitioner-ana", name: "Ana Fictícia" }, { id: "practitioner-bia", name: "Bia Fictícia" }]),
  "terra-demo-conquistas-v44": RAW_MARKER,
  "terra-demo-alunos-v44": "1",
  [HISTORICO_KEY]: JSON.stringify({
    "Ana Fictícia": [entry("h1", { studentId: "practitioner-ana", studentName: "Ana Fictícia" }), entry("h2", { studentName: "Ana Fictícia" })],
    "Bia Fictícia": [entry("h1", { studentName: "Bia Fictícia" }), entry("h3")],
  }),
});

async function syntheticPlan({ withImage = true } = {}) {
  const generated = await generateEncryptedBackup({ storage: storage(localData()), indexedDB: withImage ? await indexed() : { databases: async () => [] }, password, now: () => new Date("2026-09-07T12:00:00.000Z"), randomUUID: () => "backup-nuvem-teste" });
  const file = { name: generated.fileName, size: generated.blob.size, text: () => generated.blob.text() };
  const { payload } = await readValidatedBackupFile({ file, password });
  return planImport(payload);
}

test("documentos do localStorage viram linhas e o histórico não vira documento", async () => {
  const plan = await syntheticPlan();
  const keys = plan.docs.map((d) => d.key);
  assert.ok(keys.includes("terra-alunos"));
  assert.ok(!keys.includes(HISTORICO_KEY), "histórico não pode ir para app_documents");
  assert.deepEqual(plan.docs.find((d) => d.key === "terra-alunos").value, [{ id: "practitioner-ana", name: "Ana Fictícia" }, { id: "practitioner-bia", name: "Bia Fictícia" }]);
});

test("histórico: uma linha por registro, id repetido mantém o primeiro e avisa, id do praticante pelo nome", async () => {
  const plan = await syntheticPlan();
  assert.deepEqual(plan.history.map((h) => h.id), ["h1", "h2", "h3"]);
  const first = plan.history.find((h) => h.id === "h1");
  assert.equal(first.practitioner_name, "Ana Fictícia", "o primeiro h1 é o que fica");
  assert.equal(first.practitioner_id, "practitioner-ana");
  assert.ok(plan.warnings.some((w) => w.includes("id de histórico repetido: h1")));
  const byName = plan.history.find((h) => h.id === "h2");
  assert.equal(byName.practitioner_id, "practitioner-ana", "sem studentId, o id vem do nome");
  const h3 = plan.history.find((h) => h.id === "h3");
  assert.equal(h3.practitioner_name, "Bia Fictícia");
  assert.equal(h3.practitioner_id, "practitioner-bia");
  assert.equal(h3.completed_date, "2026-09-05");
  assert.equal(h3.completed_at, "2026-09-05T10:00:00.000Z");
  assert.equal(h3.entry.workoutName, "Treino A");
});

test("texto que não é JSON vira {__raw} e volta idêntico; \"1\" segue número", async () => {
  const plan = await syntheticPlan();
  const raw = plan.docs.find((d) => d.key === "terra-demo-conquistas-v44");
  assert.equal(raw.raw, true);
  assert.deepEqual(raw.value, { __raw: RAW_MARKER });
  assert.equal(raw.value.__raw, RAW_MARKER, "texto exato, com espaços");
  assert.deepEqual(summarize(plan).documentosTextoPuro, ["terra-demo-conquistas-v44"]);
  const one = plan.docs.find((d) => d.key === "terra-demo-alunos-v44");
  assert.equal(one.raw, false);
  assert.equal(one.value, 1);
  assert.deepEqual(toJsonbValue("não é json"), { value: { __raw: "não é json" }, raw: true });
});

test("imagem especial: 1 imagem com imagePath e sem imageBlob no documento", async () => {
  const plan = await syntheticPlan();
  assert.equal(plan.images.length, 1);
  const definitions = plan.docs.find((d) => d.key === "special-achievements/definitions").value;
  assert.equal(definitions.length, 1);
  assert.equal(definitions[0].imagePath, plan.images[0].path);
  assert.equal(definitions[0].imageBlob, undefined);
  assert.equal(plan.images[0].mime, "image/png");
  assert.deepEqual(new Uint8Array(Buffer.from(plan.images[0].base64, "base64")), png());
  assert.deepEqual(plan.docs.find((d) => d.key === "special-achievements/grants").value.map((g) => g.id), ["grant:test"]);
  assert.equal(summarize(plan).imagens, 1);
});

function fakeSupabase() {
  const requests = [];
  const documents = new Map([["terra-alunos", 3]]);
  let historicoRows = 0;
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const url = new URL(req.url, "http://x");
    requests.push({ method: req.method, path: url.pathname, search: url.search, headers: req.headers, body });
    const send = (status, value, headers = {}) => { res.writeHead(status, { "content-type": "application/json", ...headers }); res.end(value === undefined ? "" : JSON.stringify(value)); };
    if (url.pathname === "/auth/v1/token") return send(200, { access_token: "token-da-equipe" });
    if (url.pathname === "/rest/v1/app_documents" && req.method === "GET") return send(200, [...documents].map(([key, version]) => ({ key, version })));
    if (url.pathname === "/rest/v1/app_documents" && req.method === "POST") { documents.set(JSON.parse(body).key, 1); return send(201); }
    if (url.pathname === "/rest/v1/workout_history_entries" && req.method === "POST") { historicoRows += JSON.parse(body).length; return send(201); }
    if (url.pathname === "/rest/v1/workout_history_entries" && req.method === "HEAD") return send(200, undefined, { "content-range": `0-0/${historicoRows}` });
    if (url.pathname.startsWith("/storage/v1/object/special-achievements/")) return send(200, { Key: url.pathname });
    send(404, { message: "rota inesperada" });
  });
  return { server, requests, documents };
}

test("createRestWriter: apikey no login, Bearer do login, upsert por id, x-upsert nas imagens, sem service-role", async (t) => {
  const plan = await syntheticPlan();
  const fake = fakeSupabase();
  await new Promise((resolve) => fake.server.listen(0, "127.0.0.1", resolve));
  t.after(() => fake.server.close());
  const url = `http://127.0.0.1:${fake.server.address().port}`;
  const writer = createRestWriter({ url, key: "sb_publishable_teste", email: "equipe@exemplo.com", password: "senha-ficticia" });
  await writer.login();
  const result = await runImport(plan, writer);
  const login = fake.requests[0];
  assert.equal(login.path, "/auth/v1/token");
  assert.equal(login.search, "?grant_type=password");
  assert.equal(login.headers.apikey, "sb_publishable_teste");
  assert.deepEqual(JSON.parse(login.body), { email: "equipe@exemplo.com", password: "senha-ficticia" });
  for (const request of fake.requests.slice(1)) {
    assert.equal(request.headers.apikey, "sb_publishable_teste");
    assert.equal(request.headers.authorization, "Bearer token-da-equipe");
  }
  const history = fake.requests.filter((r) => r.path === "/rest/v1/workout_history_entries" && r.method === "POST");
  assert.equal(history.length, 1);
  assert.equal(history[0].search, "?on_conflict=id");
  assert.match(history[0].headers.prefer, /resolution=merge-duplicates/);
  assert.equal(JSON.parse(history[0].body).length, 3);
  const images = fake.requests.filter((r) => r.path.startsWith("/storage/v1/object/special-achievements/"));
  assert.equal(images.length, 1);
  assert.equal(images[0].headers["x-upsert"], "true");
  assert.equal(images[0].headers["content-type"], "image/png");
  assert.deepEqual(new Uint8Array(images[0].body), png());
  assert.deepEqual(result.jaExistiam, ["terra-alunos"], "documento que já existe na nuvem não é sobrescrito sem pedido");
  assert.equal(result.historico, 3);
  assert.equal(result.imagens, 1);
  assert.deepEqual(await writer.counts(), { documentos: fake.documents.size, historico: 3 });
  const everything = fake.requests.map((r) => JSON.stringify(r.headers) + r.body.toString("latin1")).join("\n");
  assert.doesNotMatch(everything, /service[_-]?role/i);
});

test("o código do envio nunca menciona service-role", async () => {
  for (const file of ["../src/funcionalidades/nuvem/importacao-nuvem.mjs", "../scripts/import-backup.mjs"]) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    const code = source.split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
    assert.doesNotMatch(code, /service[_-]?role/i, file);
  }
});
