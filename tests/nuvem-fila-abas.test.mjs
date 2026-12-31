// Item 2 (M-20261231-01): a fila da nuvem (terra-nuvem-fila-v1) é UMA por navegador, mas cada aba tem o seu motor, com a
// cópia da fila que leu ao abrir. Uma aba que regravasse essa cópia velha apagaria o que outra aba pôs depois:
// pendências de envio (o que ainda não subiu), conflitos guardados (tela «Alterações guardadas») e exclusões explícitas
// do histórico. O motor relê a fila guardada logo antes de gravar e aplica só o que ESTA aba mudou.
// Dois motores reais sobre o MESMO armazenamento = duas abas; Supabase FALSO (sem rede).
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync, SYNC_QUEUE_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { registrarExclusoesHistorico, lerExclusoesHistorico } from "../src/funcionalidades/nuvem/exclusoes-historico.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos", PLANOS = "terra-planos-ciclo", NOTAS = "terra-exercicios-notas";
const noTimers = { set: () => 0, clear: () => {} };
const fila = (storage) => JSON.parse(storage.getItem(SYNC_QUEUE_KEY));

/** Uma aba: motor próprio sobre o armazenamento do navegador (compartilhado entre as abas). */
async function aba(cloud, storage) {
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers });
  await engine.hydrate();
  const app = { getItem: (k) => storage.getItem(k), setItem: (k, v) => { storage.setItem(k, v); engine.markDirty(k); } };
  return { engine, app };
}

function nuvemInicial() {
  return fakeCloud({ docs: { [ALUNOS]: [{ id: "p-ana", name: "Ana" }], [PLANOS]: { "p-ana": { totalCycles: 3 } }, [NOTAS]: {} } });
}

test("duas abas gravando em seguida: nenhuma pendência de envio se perde", async () => {
  const cloud = nuvemInicial(), storage = memoryStorage();
  const a = await aba(cloud, storage), b = await aba(cloud, storage);
  cloud.state.offline = true; // sem envio: as pendências ficam na fila
  a.app.setItem(ALUNOS, JSON.stringify([{ id: "p-ana", name: "Ana Souza" }]));
  b.app.setItem(PLANOS, JSON.stringify({ "p-ana": { totalCycles: 4 } }));
  a.app.setItem(NOTAS, JSON.stringify({ "p-ana|ex1": "joelho" }));
  const pendentes = new Set(fila(storage).pending);
  for (const key of [ALUNOS, PLANOS, NOTAS]) assert.ok(pendentes.has(key), `a pendência de ${key} sumiu da fila: ${[...pendentes]}`);
  // ao reabrir (aba nova), tudo o que falta subir sobe
  cloud.state.offline = false;
  const c = await aba(cloud, storage);
  await c.engine.flush();
  assert.equal(cloud.state.docs.get(ALUNOS).value[0].name, "Ana Souza");
  assert.equal(cloud.state.docs.get(PLANOS).value["p-ana"].totalCycles, 4);
  assert.equal(cloud.state.docs.get(NOTAS).value["p-ana|ex1"], "joelho");
});

test("conflito guardado por uma aba continua na fila depois de a outra aba gravar", async () => {
  const cloud = nuvemInicial(), storage = memoryStorage();
  const a = await aba(cloud, storage), b = await aba(cloud, storage);
  // conflito verdadeiro na aba A: a outra pessoa mudou a Ana na nuvem; aqui também
  cloud.other.setDoc(ALUNOS, [{ id: "p-ana", name: "Ana Maria" }]);
  a.app.setItem(ALUNOS, JSON.stringify([{ id: "p-ana", name: "Ana Paula" }]));
  await a.engine.flush();
  assert.equal(fila(storage).conflicts.length, 1, "a aba A guardou o conflito");
  // a aba B (aberta antes, com a fila velha) grava outra coisa
  b.app.setItem(NOTAS, JSON.stringify({ "p-ana|ex1": "ombro" }));
  await b.engine.flush();
  const conflitos = fila(storage).conflicts;
  assert.equal(conflitos.length, 1, "o conflito guardado pela aba A sumiu quando a aba B gravou a fila");
  assert.equal(JSON.parse(conflitos[0].localValue).name, "Ana Paula");
});

test("exclusão explícita do histórico feita numa aba sobrevive à outra aba gravar depois", async () => {
  const cloud = nuvemInicial(), storage = memoryStorage();
  const a = await aba(cloud, storage), b = await aba(cloud, storage);
  void a;
  registrarExclusoesHistorico(storage, ["h-123"]); // a aba A excluiu um registro (o app grava direto na fila guardada)
  cloud.state.offline = true;
  b.app.setItem(NOTAS, JSON.stringify({ "p-ana|ex1": "ombro" }));
  assert.deepEqual([...lerExclusoesHistorico(storage)], ["h-123"], "a exclusão explícita sumiu quando a aba B gravou a fila");
  assert.ok(fila(storage).pending.includes(NOTAS));
});

test("a aba que enviou tira da fila só o que ela enviou; o que a outra aba marcou depois continua", async () => {
  const cloud = nuvemInicial(), storage = memoryStorage();
  const a = await aba(cloud, storage), b = await aba(cloud, storage);
  a.app.setItem(ALUNOS, JSON.stringify([{ id: "p-ana", name: "Ana Souza" }]));
  cloud.state.offline = true;
  b.app.setItem(PLANOS, JSON.stringify({ "p-ana": { totalCycles: 5 } }));
  cloud.state.offline = false;
  await a.engine.flush(); // A envia a lista de alunos e grava a fila
  assert.ok(fila(storage).pending.includes(PLANOS), "a pendência da aba B sumiu quando a aba A terminou o envio");
  assert.ok(!fila(storage).pending.includes(ALUNOS), "o que a aba A enviou sai da fila");
});
