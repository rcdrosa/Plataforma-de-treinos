// C17 (regra do Ricardo): depois de restaurar uma cópia de segurança com a nuvem ligada, o app pergunta
// "Substituir também os dados da nuvem?". "Sim" envia os dados restaurados; "Não" não envia nada.
// Testado com o motor de sincronização de verdade, a restauração de verdade e um Supabase FALSO (sem rede).
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync, HISTORICO_KEY, historicoRow, SYNC_QUEUE_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { generateEncryptedBackup } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { createMemoryActiveStore, createMemoryRecoveryStore, executeBackupRestoration, prepareBackupRestoration, recoverPendingRestoration, RESTORATION_CONFIRMATION_PHRASE } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";
const noTimers = { set: () => 0, clear: () => {} };
const senha = "senha ficticia segura 42", semBanco = { databases: async () => [] };
let serial = 0;
const relogio = () => new Date("2026-12-17T12:00:00.000Z"), uuid = () => `op-${++serial}`;
const registro = (id, nome) => ({ id, date: "2026-03-01", completedAt: "2026-03-01T10:00:00.000Z", workoutId: "w1", workoutName: "Treino A", letter: "A", studentId: "p-ana", studentName: nome });
const linha = (item) => historicoRow("p-ana", item, []);

/** O appStorage de verdade: grava e avisa o motor (markDirty). */
function fachada(storage, engine) {
  return {
    get length() { return storage.length; },
    key: (i) => storage.key(i),
    getItem: (k) => storage.getItem(k),
    setItem: (k, v) => { storage.setItem(k, v); engine.markDirty(k); },
    removeItem: (k) => { storage.removeItem(k); engine.markDirty(k); },
  };
}

/** Nuvem e este computador com "Ana"; a cópia de segurança (antiga) tem "Bia" e outro registro de treino. */
async function cenario() {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-ana", name: "Ana" }] }, history: [linha(registro("h-nuvem", "Ana"))] });
  const storage = memoryStorage();
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers });
  assert.equal((await engine.hydrate()).status, "ok");
  const origem = memoryStorage({ [ALUNOS]: JSON.stringify([{ id: "p-ana", name: "Bia" }]), [HISTORICO_KEY]: JSON.stringify({ "p-ana": [registro("h-copia", "Bia")] }) });
  const gerado = await generateEncryptedBackup({ storage: origem, indexedDB: semBanco, password: senha, now: relogio, randomUUID: uuid });
  const arquivo = { name: gerado.fileName, size: gerado.blob.size, text: () => gerado.blob.text() };
  const app = fachada(storage, engine);
  const recoveryStore = createMemoryRecoveryStore(), activeStore = createMemoryActiveStore();
  const abas = { assertExclusive: async () => {}, lockPeers: () => {} };
  async function restaurar() {
    const preparado = await prepareBackupRestoration({ file: arquivo, password: senha, storage: app, indexedDB: semBanco, now: relogio, randomUUID: uuid, tabs: abas });
    return executeBackupRestoration(preparado, { safetySaved: true, replaceAll: true, phrase: RESTORATION_CONFIRMATION_PHRASE }, { storage: app, indexedDB: semBanco, recoveryStore, activeStore, now: relogio, randomUUID: uuid, tabs: abas });
  }
  /** A página recarrega: termina a restauração (diário) e um motor novo carrega a nuvem. */
  async function reabrir() {
    assert.equal((await recoverPendingRestoration({ storage: app, indexedDB: semBanco, recoveryStore, activeStore, now: relogio, randomUUID: uuid })).status, "completed");
    const novo = createCloudSync({ storage, remote: cloud.remote, timers: noTimers });
    const resultado = await novo.hydrate();
    return { engine: novo, resultado };
  }
  const alunosLocais = () => JSON.parse(storage.getItem(ALUNOS));
  const idsLocais = () => Object.values(JSON.parse(storage.getItem(HISTORICO_KEY))).flat().map((item) => item.id).sort();
  return { cloud, storage, engine, restaurar, reabrir, alunosLocais, idsLocais };
}

test("antes do C17: sem pausa, a restauração já subia sozinha para a nuvem (por isso a pergunta precisa de pausa)", async () => {
  const c = await cenario();
  assert.equal((await c.restaurar()).status, "committed");
  await c.engine.flush();
  assert.deepEqual(c.cloud.state.docs.get(ALUNOS).value, [{ id: "p-ana", name: "Bia" }]);
});

test("Não: nada vai para a nuvem, nem agora nem ao reabrir; este computador volta a mostrar a nuvem e guarda o restaurado na fila de conflitos", async () => {
  const c = await cenario();
  await c.engine.pausarParaRestauracao();
  assert.equal((await c.restaurar()).status, "committed");
  await c.engine.flush();
  await c.engine.refresh();
  assert.deepEqual(c.cloud.writes(), [], "com a pergunta na tela, nada sobe");
  c.engine.manterNuvemAposRestauracao();
  const { engine, resultado } = await c.reabrir();
  assert.equal(resultado.status, "ok");
  assert.deepEqual(c.cloud.writes(), [], "Não: nada foi enviado, nem na reabertura");
  assert.deepEqual(c.cloud.state.docs.get(ALUNOS).value, [{ id: "p-ana", name: "Ana" }]);
  assert.equal(c.cloud.state.history.get("h-nuvem").deleted_at, null);
  assert.equal(c.cloud.state.history.has("h-copia"), false);
  assert.deepEqual(c.alunosLocais(), [{ id: "p-ana", name: "Ana" }], "este computador volta a ser igual à nuvem");
  assert.deepEqual(c.idsLocais(), ["h-nuvem"]);
  const fila = JSON.parse(c.storage.getItem(SYNC_QUEUE_KEY));
  assert.ok(fila.conflicts.some((item) => item.key === ALUNOS && item.localValue.includes("Bia")), "o restaurado fica guardado neste navegador");
  assert.equal(engine.status().pending, 0);
  // depois disso a sincronização segue normal: uma gravação nova sobe
  c.storage.setItem(ALUNOS, JSON.stringify([{ id: "p-ana", name: "Ana Clara" }]));
  engine.markDirty(ALUNOS);
  await engine.flush();
  assert.deepEqual(c.cloud.state.docs.get(ALUNOS).value, [{ id: "p-ana", name: "Ana Clara" }]);
});

test("fechar a aba sem responder vale como Não (nada sobe)", async () => {
  const c = await cenario();
  await c.engine.pausarParaRestauracao();
  assert.equal((await c.restaurar()).status, "committed");
  await c.reabrir();
  assert.deepEqual(c.cloud.writes(), []);
  assert.deepEqual(c.alunosLocais(), [{ id: "p-ana", name: "Ana" }]);
});

test("Sim: os dados restaurados substituem os da nuvem (documentos e histórico) e continuam aqui ao reabrir", async () => {
  const c = await cenario();
  await c.engine.pausarParaRestauracao();
  assert.equal((await c.restaurar()).status, "committed");
  const status = await c.engine.enviarDadosRestaurados();
  assert.equal(status.pending, 0);
  assert.deepEqual(c.cloud.state.docs.get(ALUNOS).value, [{ id: "p-ana", name: "Bia" }]);
  assert.equal(c.cloud.state.history.get("h-copia").deleted_at, null);
  assert.notEqual(c.cloud.state.history.get("h-nuvem").deleted_at, null, "registro que não está na cópia sai da nuvem (remoção marcada)");
  const escritas = c.cloud.writes().length;
  await c.reabrir();
  assert.equal(c.cloud.writes().length, escritas, "nada mais a enviar ao reabrir");
  assert.deepEqual(c.alunosLocais(), [{ id: "p-ana", name: "Bia" }]);
  assert.deepEqual(c.idsLocais(), ["h-copia"]);
});

test("durante a pausa, mudança de outra máquina não entra (a verificação da restauração não é atrapalhada)", async () => {
  const c = await cenario();
  await c.engine.pausarParaRestauracao();
  c.cloud.other.setDoc(ALUNOS, [{ id: "p-ana", name: "Outra máquina" }]);
  await c.engine.refresh();
  assert.deepEqual(c.alunosLocais(), [{ id: "p-ana", name: "Ana" }]);
});

test("restauração que não aconteceu: cancelar a pausa volta tudo ao normal (gravação sobe; reabrir não descarta nada)", async () => {
  const c = await cenario();
  await c.engine.pausarParaRestauracao();
  c.engine.cancelarPausaDeRestauracao();
  c.storage.setItem(ALUNOS, JSON.stringify([{ id: "p-ana", name: "Ana Maria" }]));
  c.engine.markDirty(ALUNOS);
  await c.engine.flush();
  assert.deepEqual(c.cloud.state.docs.get(ALUNOS).value, [{ id: "p-ana", name: "Ana Maria" }]);
  const novo = createCloudSync({ storage: c.storage, remote: c.cloud.remote, timers: noTimers });
  await novo.hydrate();
  assert.deepEqual(c.alunosLocais(), [{ id: "p-ana", name: "Ana Maria" }]);
});
