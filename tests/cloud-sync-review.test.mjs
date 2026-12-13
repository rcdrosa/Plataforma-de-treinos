// Revisão da sincronização com a nuvem (dezembro de 2026): cada teste reproduz um defeito achado
// na leitura crítica de app/cloud-sync.mjs e do cliente do navegador. Supabase FALSO, sem rede.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  createCloudSync, HISTORY_KEY, historyRow, isAuthFailure, LOCAL_BEFORE_CLOUD_KEY, SYNC_MESSAGES, SYNC_QUEUE_KEY, syncStatusMessage,
} from "../app/cloud-sync.mjs";
import { createSupabaseRemote } from "../app/cloud-remote.mjs";
import { planImport } from "../app/cloud-import.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const PRACTITIONERS = "rpg-terra-practitioners";
const NOTES = "rpg-terra-exercise-notes";
const noTimers = { set: () => 0, clear: () => {} };
const ana = [{ id: "p-ana", name: "Ana" }];
const entry = (id, name = "Ana", day = "01") => ({ id, date: `2026-03-${day}`, completedAt: `2026-03-${day}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A", letter: "A", studentId: `p-${name.toLowerCase()}`, studentName: name });
const engineFor = (storage, cloud) => createCloudSync({ storage, remote: cloud.remote, timers: noTimers });

test("mudança feita DURANTE o envio da mesma chave também sobe (não fica parada só neste computador)", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const storage = memoryStorage();
  const engine = engineFor(storage, cloud);
  await engine.hydrate();
  const first = [...ana, { id: "p-bia", name: "Bia" }];
  const second = [...first, { id: "p-caio", name: "Caio" }];
  const update = cloud.remote.updateDocument;
  let typedDuringUpload = false;
  cloud.remote.updateDocument = async (key, value, version) => {
    if (!typedDuringUpload) { typedDuringUpload = true; storage.setItem(PRACTITIONERS, JSON.stringify(second)); engine.markDirty(PRACTITIONERS); }
    return update(key, value, version);
  };
  storage.setItem(PRACTITIONERS, JSON.stringify(first));
  engine.markDirty(PRACTITIONERS);
  await engine.flush();
  await engine.flush(); // no app, o temporizador da segunda marcação faz esta chamada
  assert.deepEqual(cloud.state.docs.get(PRACTITIONERS).value, second, "a segunda alteração chegou à nuvem");
  assert.deepEqual(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).pending, []);
  assert.equal(engine.status().state, "synced");
});

test("hidratação que quebra no meio (navegador sem espaço) não derruba o portão e tenta de novo depois", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana, [NOTES]: { supino: "devagar" } } });
  const storage = memoryStorage();
  const setItem = storage.setItem;
  let full = true;
  storage.setItem = (key, value) => {
    if (full && key === NOTES) throw Object.assign(new Error("The quota has been exceeded."), { name: "QuotaExceededError" });
    setItem(key, value);
  };
  const engine = engineFor(storage, cloud);
  const result = await engine.hydrate();
  assert.equal(result.status, "error", "devolve erro em vez de rejeitar (o portão abre o app e a sincronização continua ligada)");
  assert.equal(engine.status().state, "error");
  full = false;
  await engine.refresh();
  assert.deepEqual(JSON.parse(storage.getItem(NOTES)), { supino: "devagar" }, "na tentativa seguinte a hidratação completa");
  assert.equal(engine.status().state, "synced");
  assert.deepEqual(cloud.writes(), []);
});

test("o cliente do navegador liga a fila de envio mesmo quando a primeira hidratação falha", async () => {
  const source = await readFile(new URL("../lib/cloud-sync-client.ts", import.meta.url), "utf8");
  const start = source.indexOf("starting = (async () => {");
  const body = source.slice(start, source.indexOf("return starting;", start));
  assert.match(body, /created\.hydrate\(\)\.catch\(/, "um erro inesperado na hidratação não pode pular a ligação da fila");
  assert.ok(body.indexOf("hydrate()") < body.indexOf("setAppStorageWriteListener"));
});

test("sem a primeira hidratação (abriu sem internet), nada sobe sozinho para uma nuvem vazia", async () => {
  const cloud = fakeCloud();
  cloud.state.offline = true;
  const storage = memoryStorage();
  const engine = engineFor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "offline");
  // o app abre com o cache e cria dados de demonstração / o usuário mexe
  storage.setItem(PRACTITIONERS, JSON.stringify(ana));
  engine.markDirty(PRACTITIONERS);
  storage.setItem(HISTORY_KEY, JSON.stringify({ Ana: [entry("h1")] }));
  engine.markDirty(HISTORY_KEY);
  cloud.state.offline = false;
  await engine.flush();
  await engine.refresh();
  assert.deepEqual(cloud.writes(), [], "nada sobe antes do envio inicial confirmado");
  assert.equal(engine.status().state, "initial-upload");
  assert.equal(storage.getItem(PRACTITIONERS), JSON.stringify(ana), "o local continua intacto");
});

test("sem a primeira hidratação, a volta da internet faz a hidratação completa (com a cópia local) antes de enviar", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  cloud.state.offline = true;
  const storage = memoryStorage();
  const engine = engineFor(storage, cloud);
  await engine.hydrate();
  const demo = JSON.stringify([{ id: "p-demo", name: "Demonstração" }]);
  storage.setItem(PRACTITIONERS, demo);
  engine.markDirty(PRACTITIONERS);
  cloud.state.offline = false;
  await engine.flush();
  await engine.refresh();
  assert.deepEqual(cloud.state.docs.get(PRACTITIONERS).value, ana, "a nuvem não foi trocada");
  assert.deepEqual(cloud.writes(), []);
  assert.deepEqual(JSON.parse(storage.getItem(PRACTITIONERS)), ana, "a versão da equipe foi carregada");
  assert.equal(JSON.parse(storage.getItem(LOCAL_BEFORE_CLOUD_KEY)).documents[PRACTITIONERS], demo, "o valor daqui ficou guardado antes");
});

test("uma chave recusada pela nuvem não trava o envio das outras e continua na fila", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana, [NOTES]: { supino: "devagar" } } });
  const storage = memoryStorage();
  const engine = engineFor(storage, cloud);
  await engine.hydrate();
  const update = cloud.remote.updateDocument;
  cloud.remote.updateDocument = async (key, value, version) => {
    if (key === PRACTITIONERS) throw Object.assign(new Error("atualizar: payload too large"), { offline: false, status: 413 });
    return update(key, value, version);
  };
  storage.setItem(PRACTITIONERS, JSON.stringify([...ana, { id: "p-bia", name: "Bia" }]));
  engine.markDirty(PRACTITIONERS);
  storage.setItem(NOTES, JSON.stringify({ supino: "rápido" }));
  engine.markDirty(NOTES);
  await engine.flush();
  assert.deepEqual(cloud.state.docs.get(NOTES).value, { supino: "rápido" }, "a outra chave subiu");
  assert.deepEqual(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).pending, [PRACTITIONERS], "a recusada continua guardada na fila");
  assert.equal(engine.status().state, "error");
  cloud.remote.updateDocument = update;
  await engine.flush();
  assert.equal(cloud.state.docs.get(PRACTITIONERS).value.length, 2, "quando a nuvem aceitar, sobe");
});

test("sessão expirada ou login sem acesso: aviso claro, fila guardada, nada local apagado", async () => {
  const cloud = fakeCloud({ docs: { [PRACTITIONERS]: ana } });
  const storage = memoryStorage();
  const engine = engineFor(storage, cloud);
  await engine.hydrate();
  cloud.remote.updateDocument = async () => { throw Object.assign(new Error("atualizar: JWT expired"), { code: "PGRST303", status: 401, offline: false }); };
  const mine = JSON.stringify([...ana, { id: "p-bia", name: "Bia" }]);
  storage.setItem(PRACTITIONERS, mine);
  engine.markDirty(PRACTITIONERS);
  await engine.flush();
  assert.equal(engine.status().state, "auth");
  assert.equal(syncStatusMessage(engine.status()), SYNC_MESSAGES.auth);
  assert.match(SYNC_MESSAGES.auth, /Recarregue a página e entre de novo/);
  assert.deepEqual(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)).pending, [PRACTITIONERS]);
  assert.equal(storage.getItem(PRACTITIONERS), mine);
  for (const error of [{ status: 401 }, { status: 403 }, { code: "42501", message: "permission denied for table app_documents" }, { code: "PGRST301" }, { message: "new row violates row-level security policy" }]) {
    assert.equal(isAuthFailure(error), true, JSON.stringify(error));
  }
  for (const error of [{ status: 0 }, { code: "40001" }, { code: "23514" }, null]) assert.equal(isAuthFailure(error), false, JSON.stringify(error));
});

test("adaptador supabase-js: o status HTTP da resposta chega ao motor (401/403 viram aviso de sessão)", async () => {
  const client = { from: () => { const query = { select: () => query, then: (resolve) => resolve({ data: null, error: { message: "JWT expired", code: "PGRST303" }, status: 401 }) }; return query; } };
  await assert.rejects(createSupabaseRemote(client).listDocuments(), (error) => error.status === 401 && isAuthFailure(error) && error.offline === false);
});

test("registro de histórico com data impossível não trava o lote: usa o dia de completedAt (o banco recusaria a data)", () => {
  for (const date of ["2026-02-31", "2026-13-01", "2026-00-10"]) {
    const mapped = historyRow("Ana", { ...entry("h1"), date }, new Map());
    assert.equal(mapped.completed_date, "2026-03-01", date);
    assert.equal(mapped.entry.date, date, "o registro original vai intacto");
    const planned = planImport({ localStorage: { documents: [{ key: HISTORY_KEY, value: JSON.stringify({ Ana: [{ ...entry("h1"), date }] }) }] } });
    assert.equal(planned.history[0]?.completed_date, "2026-03-01", `envio inicial: ${date}`);
  }
  assert.equal(historyRow("Ana", { ...entry("h1"), date: "2026-02-31", completedAt: "nunca" }, new Map()), null, "sem nenhuma data válida fica só aqui");
  assert.equal(historyRow("Ana", entry("h1"), new Map()).completed_date, "2026-03-01");
  assert.equal(historyRow("Ana", { ...entry("h1"), date: "2024-02-29" }, new Map()).completed_date, "2024-02-29", "29 de fevereiro em ano bissexto vale");
});
