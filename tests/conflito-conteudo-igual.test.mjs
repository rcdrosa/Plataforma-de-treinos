// Achado do ensaio do segundo lote (e item 4 da revisão cega): dois computadores abrindo o site novo ao mesmo tempo
// migram os documentos para o MESMO conteúdo (e gravam a mesma versão mínima). O segundo recebia "Outra pessoa
// alterou isto. Recarregue" e parava de receber mudanças até recarregar. Conteúdo igual na nuvem não é conflito:
// o motor adota a versão da nuvem e segue sincronizando. Conteúdo diferente continua sendo conflito (nada se perde).
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { lerDocumentoPorAluno } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { esquecerVersaoDesatualizadaParaTeste, garantirVersaoMinima } from "../src/compartilhado/armazenamento/versao-minima.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const PLANOS = "terra-planos-ciclo";
const noTimers = { set: () => 0, clear: () => {} };
const aluno = (id, name) => ({ id, name, role: "practitioner", pin: "1234", active: true, quarantined: false });
async function computador(cloud) {
  const raw = memoryStorage();
  const engine = createCloudSync({ storage: raw, remote: cloud.remote, timers: noTimers });
  await engine.hydrate();
  const app = { getItem: raw.getItem, setItem: (k, v) => { raw.setItem(k, v); engine.markDirty(k); }, removeItem: (k) => { raw.removeItem(k); engine.markDirty(k); } };
  return { raw, engine, app };
}

test("dois computadores migram para o mesmo conteúdo: sem conflito falso, e o segundo continua recebendo", async () => {
  esquecerVersaoDesatualizadaParaTeste();
  const cloud = fakeCloud({ docs: { "terra-alunos": [aluno("practitioner-ana", "Ana")], [PLANOS]: { Ana: { totalCycles: 3, workoutIds: ["w"] } } } });
  const a = await computador(cloud), b = await computador(cloud);
  for (const pc of [a, b]) { garantirVersaoMinima(pc.app); lerDocumentoPorAluno(pc.app, PLANOS); }
  await a.engine.flush();
  await b.engine.flush();
  assert.equal(b.engine.status().state, "synced", JSON.stringify(b.engine.status()));
  assert.deepEqual(b.engine.status().conflicts, []);

  // depois, A muda o plano e B recebe na atualização seguinte
  const planos = JSON.parse(a.raw.getItem(PLANOS));
  a.app.setItem(PLANOS, JSON.stringify({ ...planos, "practitioner-ana": { ...planos["practitioner-ana"], totalCycles: 4 } }));
  await a.engine.flush();
  await b.engine.refresh();
  assert.equal(JSON.parse(b.raw.getItem(PLANOS))["practitioner-ana"].totalCycles, 4);
});

test("conteúdo diferente continua sendo conflito: o valor local fica guardado", async () => {
  const cloud = fakeCloud({ docs: { [PLANOS]: { "practitioner-ana": { totalCycles: 3, workoutIds: ["w"] } } } });
  const a = await computador(cloud), b = await computador(cloud);
  a.app.setItem(PLANOS, JSON.stringify({ "practitioner-ana": { totalCycles: 5, workoutIds: ["w"] } }));
  b.app.setItem(PLANOS, JSON.stringify({ "practitioner-ana": { totalCycles: 6, workoutIds: ["w"] } }));
  await a.engine.flush();
  await b.engine.flush();
  // Item 1 (D1): o mesmo aluno mudado nos dois: a nuvem fica com quem gravou primeiro (5), aqui também, e o 6 vai para a
  // fila (tela «Alterações guardadas neste computador»). Nada se perde.
  assert.equal(b.engine.status().savedConflicts, 1);
  assert.equal(JSON.parse(b.raw.getItem(PLANOS))["practitioner-ana"].totalCycles, 5);
  const fila = JSON.parse(b.raw.getItem("terra-nuvem-fila-v1"));
  assert.equal(JSON.parse(fila.conflicts.find((c) => c.id === "practitioner-ana").localValue).totalCycles, 6, "o valor local fica guardado");
});
