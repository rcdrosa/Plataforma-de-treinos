// "Enviar os dados deste computador para a nuvem": testado com um Supabase FALSO (sem rede).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { CLOUD_UPLOAD_CONFIRMATION, executeCloudUpload, prepareCloudUpload } from "../src/funcionalidades/nuvem/envio-nuvem.mjs";
import { createSupabaseImportWriter } from "../src/funcionalidades/nuvem/remoto-nuvem.mjs";
import { createCloudSync, HISTORICO_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { clone, fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";
const NOTAS = "terra-exercicios-notas";
const ana = [{ id: "p-ana", name: "Ana" }];
const entry = (id, day = "01") => ({ id, date: `2026-03-${day}`, completedAt: `2026-03-${day}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A", letter: "A", studentId: "p-ana", studentName: "Ana" });
const noDatabase = { databases: async () => [] };

/** Dados deste computador; o envio só lê (qualquer gravação aqui quebra o teste). */
function readOnly(initial) {
  const storage = memoryStorage(initial);
  return { ...storage, get length() { return storage.length; }, setItem() { throw new Error("o envio não pode gravar aqui"); }, removeItem() { throw new Error("o envio não pode apagar aqui"); } };
}
const localData = () => ({ [ALUNOS]: JSON.stringify(ana), [NOTAS]: "anotação em texto puro", [HISTORICO_KEY]: JSON.stringify({ Ana: [entry("h1"), entry("h2", "02")] }) });

/** Writer do envio por cima do Supabase falso, com as mesmas regras do supabase-js (ignoreDuplicates sem overwrite). */
function writerOver(cloud, { overwrite = false, dropHistory: dropHistorico = null } = {}) {
  const s = cloud.state;
  const calls = [];
  return {
    calls,
    async existingVersions() { calls.push("existing"); return new Map([...s.docs.values()].map((doc) => [doc.key, doc.version])); },
    async insertDocument(doc) { calls.push(`insert:${doc.key}`); if (s.docs.has(doc.key)) throw new Error("duplicate key"); s.docs.set(doc.key, { key: doc.key, value: clone(doc.value), version: 1 }); },
    async updateDocument(doc, version) { calls.push(`update:${doc.key}`); const current = s.docs.get(doc.key); if (current.version !== version) throw new Error("conflito"); current.value = clone(doc.value); current.version += 1; },
    async upsertHistory(rows) {
      for (const row of rows) {
        if (row.id === dropHistorico) continue;
        if (overwrite || !s.history.has(row.id)) s.history.set(row.id, { ...clone(row), deleted_at: null, updated_at: "2026-02-01T00:00:00.000Z" });
      }
      calls.push(`history:${rows.length}`);
    },
    async uploadImage(image) { calls.push(`image:${image.path}`); s.images.set(image.path, image.base64); },
    async inventory() { return { keys: new Set(s.docs.keys()), historyIds: new Set(s.history.keys()) }; },
  };
}

test("preparar o envio só lê: resume o que vai e mostra o que já existe na nuvem", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-outro", name: "Outro" }] } });
  const prepared = await prepareCloudUpload({ storage: readOnly(localData()), indexedDB: noDatabase, writer: writerOver(cloud) });
  assert.equal(prepared.summary.documentos, 2);
  assert.equal(prepared.summary.historico, 2);
  assert.deepEqual(prepared.summary.documentosTextoPuro, [NOTAS]);
  assert.deepEqual(prepared.alreadyInCloud, [ALUNOS]);
  assert.equal(cloud.state.history.size, 0, "preparar não envia nada");
});

test("sem a confirmação explícita nada é enviado", async () => {
  const cloud = fakeCloud();
  const writer = writerOver(cloud);
  const prepared = await prepareCloudUpload({ storage: readOnly(localData()), indexedDB: noDatabase, writer });
  for (const confirmed of [false, "sim", 1, undefined]) {
    assert.deepEqual(await executeCloudUpload(prepared, { confirmed, writer }), { applied: false, reason: "confirmation-required" });
  }
  assert.deepEqual(writer.calls, ["existing"]);
  assert.equal(cloud.state.docs.size, 0);
});

test("envio confirmado: não troca o que já está na nuvem e confere cada documento e registro", async () => {
  const theirs = [{ id: "p-outro", name: "Outro" }];
  const cloud = fakeCloud({ docs: { [ALUNOS]: theirs }, history: [{ ...clone(entry("h1")), id: "h1", entry: { id: "h1", versao: "da nuvem" } }] });
  const writer = writerOver(cloud);
  const prepared = await prepareCloudUpload({ storage: readOnly(localData()), indexedDB: noDatabase, writer });
  const sent = await executeCloudUpload(prepared, { confirmed: true, writer });
  assert.equal(sent.applied, true);
  assert.deepEqual(sent.result.jaExistiam, [ALUNOS]);
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value, theirs, "documento que já existia ficou como estava");
  assert.deepEqual(cloud.state.docs.get(NOTAS).value, { __raw: "anotação em texto puro" });
  assert.deepEqual(cloud.state.history.get("h1").entry, { id: "h1", versao: "da nuvem" }, "registro que já existia não foi trocado");
  assert.ok(cloud.state.history.has("h2"));
  assert.equal(sent.check.ok, true);
});

test("com a opção marcada, substitui os documentos que já existiam (versão nova, não apaga)", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-outro", name: "Outro" }] } });
  const writer = writerOver(cloud, { overwrite: true });
  const prepared = await prepareCloudUpload({ storage: readOnly(localData()), indexedDB: noDatabase, writer });
  const sent = await executeCloudUpload(prepared, { confirmed: true, overwrite: true, writer });
  assert.deepEqual(cloud.state.docs.get(ALUNOS), { key: ALUNOS, value: ana, version: 2 });
  assert.equal(sent.result.atualizados, 1);
});

test("a conferência acusa o que não chegou na nuvem", async () => {
  const cloud = fakeCloud();
  const writer = writerOver(cloud, { dropHistory: "h2" });
  const prepared = await prepareCloudUpload({ storage: readOnly(localData()), indexedDB: noDatabase, writer });
  const sent = await executeCloudUpload(prepared, { confirmed: true, writer });
  assert.equal(sent.check.ok, false);
  assert.deepEqual(sent.check.missingHistory, ["h2"]);
});

test("depois do envio a sincronização começa sem trocar nada deste computador", async () => {
  const cloud = fakeCloud();
  const storage = memoryStorage(localData());
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: { set: () => 0, clear: () => {} } });
  assert.equal((await engine.hydrate()).status, "needs-initial-upload");
  const writer = writerOver(cloud);
  const before = storage.dump();
  const prepared = await prepareCloudUpload({ storage: readOnly(before), indexedDB: noDatabase, writer });
  assert.equal((await executeCloudUpload(prepared, { confirmed: true, writer })).check.ok, true);
  assert.equal((await engine.afterInitialUpload()).status, "ok");
  for (const [key, value] of Object.entries(before)) assert.equal(storage.getItem(key), value, `${key} continua igual`);
  assert.deepEqual(cloud.writes(), [], "a sincronização não precisou reenviar nada");
  assert.equal(engine.status().state, "synced");
});

/** supabase-js falso que registra as opções de cada chamada. */
function recordingSupabase(answer = () => ({ data: [], error: null }), uploadError = null) {
  const log = [], uploads = [];
  const criador = (table, ops) => new Proxy({}, {
    get(_target, prop) {
      if (prop === "then") return (resolve, reject) => Promise.resolve().then(() => answer(table, ops)).then(resolve, reject);
      return (...args) => { ops.push([prop, ...args]); return criador(table, ops); };
    },
  });
  return { log, uploads, from(table) { const ops = []; log.push({ table, ops }); return criador(table, ops); }, storage: { from: () => ({ upload: async (...args) => { uploads.push(args); return { data: uploadError ? null : {}, error: uploadError }; } }) } };
}

test("gravador supabase-js: sem substituir, registro repetido é ignorado e imagem existente é mantida", async () => {
  const client = recordingSupabase();
  const writer = createSupabaseImportWriter(client);
  await writer.upsertHistory([{ id: "h1" }]);
  assert.deepEqual(client.log[0].ops[0], ["upsert", [{ id: "h1" }], { onConflict: "id", ignoreDuplicates: true }]);
  await writer.uploadImage({ path: "a.png", base64: "AAAA", mime: "image/png" });
  assert.equal(client.uploads[0][2].upsert, false);
  await createSupabaseImportWriter(recordingSupabase(undefined, { statusCode: "409", message: "The resource already exists" })).uploadImage({ path: "a.png", base64: "AAAA", mime: "image/png" });
  await assert.rejects(createSupabaseImportWriter(recordingSupabase()).updateDocument({ key: ALUNOS, value: ana }, 3), /outra pessoa salvou/);
  const overwrite = recordingSupabase();
  await createSupabaseImportWriter(overwrite, { overwrite: true }).upsertHistory([{ id: "h1" }]);
  assert.equal(overwrite.log[0].ops[0][2].ignoreDuplicates, false);
  assert.ok(client.log.every((call) => call.ops.every((op) => op[0] !== "delete")), "o envio nunca apaga");
});

test("botão de envio: confirmação obrigatória, só no painel do Mestre e com classes que já existiam", async () => {
  const [painel, css, aba] = await Promise.all(["../src/funcionalidades/nuvem/componentes/CloudPainel.tsx", "../src/app/globals.css", "../src/funcionalidades/treinadores/componentes/TreinadorSecurityAba.tsx"].map((path) => readFile(new URL(path, import.meta.url), "utf8")));
  assert.match(painel, /Enviar os dados deste computador para a nuvem/);
  assert.match(painel, /disabled=\{busy \|\| !confirmed\}/);
  assert.match(painel, /CLOUD_UPLOAD_CONFIRMATION/);
  assert.match(painel, /if \(!authorized\) return null;/);
  assert.match(CLOUD_UPLOAD_CONFIRMATION, /^Confirmo que quero enviar/);
  assert.match(aba, /<CloudPainel authorized=/);
  for (const name of new Set([...painel.matchAll(/className="([^"]+)"/g)].flatMap((match) => match[1].split(" ")))) {
    assert.ok(new RegExp(`\\.${name}(?![\\w-])`).test(css), `classe ${name} já existe no CSS`);
  }
  assert.doesNotMatch(painel, /service_role|sb_secret_/);
});
