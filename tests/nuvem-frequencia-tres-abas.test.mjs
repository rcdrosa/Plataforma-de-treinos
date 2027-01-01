// Achado do ensaio geral de 01/01/2027 (fluxo f2): Chrome e Firefox abertos, cada um conclui um treino da mesma aluna no mesmo
// dia, sem F5. A junção não soma datas iguais às cegas: marca a aluna para conferir a frequência pelo histórico. A marca ficava
// só na base da aba que juntou; outra aba do MESMO navegador (o painel do administrador) gravava a base dela por cima, sem a
// marca, e com a aba da aluna fechada a frequência perdia um treino para sempre (4 datas para 5 registros).
import assert from "node:assert/strict";
import test from "node:test";
import { createCloudSync, HISTORICO_KEY, SYNC_BASE_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const FREQ = "terra-registro-frequencia", DIA = "2027-01-01", noTimers = { set: () => 0, clear: () => {} };
const ler = (s, k) => JSON.parse(s.getItem(k));
function aba(cloud, storage) {
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers });
  return { storage, engine, gravar: (k, v) => { storage.setItem(k, JSON.stringify(v)); engine.markDirty(k); } };
}
function concluir(a, id) {
  const f = ler(a.storage, FREQ) || {}, h = ler(a.storage, HISTORICO_KEY) || {};
  a.gravar(FREQ, { ...f, "p-ana": [...(f["p-ana"] || []), DIA] });
  a.gravar(HISTORICO_KEY, { ...h, "p-ana": [...(h["p-ana"] || []), { id, studentId: "p-ana", date: DIA, completedAt: `${DIA}T10:00:00.000Z`, workoutName: "Treino A", blocks: [] }] });
}
async function cenario() {
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: "p-ana", name: "Ana", role: "practitioner", active: true }], [FREQ]: { "p-ana": ["2026-12-30"] } } });
  const chrome = memoryStorage(), firefox = memoryStorage();
  const painel = aba(cloud, chrome), aluna = aba(cloud, chrome), outra = aba(cloud, firefox);
  for (const x of [painel, aluna, outra]) assert.equal((await x.engine.hydrate()).status, "ok");
  concluir(outra, "h-firefox"); await outra.engine.flush();
  concluir(aluna, "h-chrome"); await aluna.engine.flush(); // recusado pela versão: junta e marca para conferir
  return { cloud, chrome, painel, aluna };
}
const naNuvem = (cloud) => cloud.state.docs.get(FREQ).value["p-ana"];
const TRES = ["2026-12-30", DIA, DIA];

test("a aba do painel grava a base depois da junção e a aba da aluna fecha: a próxima abertura ainda recupera a data", async () => {
  const { cloud, chrome, painel } = await cenario();
  painel.gravar("terra-exercicios-notas", { x: "nota" }); await painel.engine.flush(); // qualquer envio do painel regrava a base
  const reaberta = aba(cloud, chrome); // a aba da aluna fechou; o site é aberto de novo
  await reaberta.engine.hydrate(); await reaberta.engine.flush();
  assert.deepEqual(ler(chrome, HISTORICO_KEY)["p-ana"].map((x) => x.id).sort(), ["h-chrome", "h-firefox"], "os dois registros estão aqui");
  assert.deepEqual(ler(chrome, FREQ)["p-ana"], TRES, "a frequência conta os dois treinos do dia");
  assert.deepEqual(naNuvem(cloud), TRES, "e a nuvem também");
});

test("depois de conferida, a marca sai e a conferência não repete nem soma de novo", async () => {
  const { cloud, chrome, painel, aluna } = await cenario();
  await painel.engine.refresh();
  const reaberta = aba(cloud, chrome); await reaberta.engine.hydrate(); await reaberta.engine.flush();
  for (const x of [painel, aluna]) await x.engine.refresh(); // as outras abas continuam abertas
  const mais = aba(cloud, chrome); await mais.engine.hydrate(); await mais.engine.flush();
  assert.deepEqual(ler(chrome, FREQ)["p-ana"], TRES); assert.deepEqual(naNuvem(cloud), TRES);
  assert.equal(ler(chrome, SYNC_BASE_KEY).conferirFrequencia ?? null, null, "sem marca sobrando");
});

test("o registro do outro computador chega DEPOIS da data dele: a abertura seguinte não desiste de conferir", async () => {
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: "p-ana", name: "Ana", role: "practitioner", active: true }], [FREQ]: { "p-ana": ["2026-12-30"] } } });
  const chrome = memoryStorage(), aluna = aba(cloud, chrome), outra = aba(cloud, memoryStorage());
  for (const x of [aluna, outra]) await x.engine.hydrate();
  outra.gravar(FREQ, { "p-ana": ["2026-12-30", DIA] }); await outra.engine.flush(); // a data subiu; o registro ainda não
  concluir(aluna, "h-chrome"); // sem enviar: a aba fechou
  const reaberta = aba(cloud, chrome); await reaberta.engine.hydrate();
  outra.gravar(HISTORICO_KEY, { "p-ana": [{ id: "h-firefox", studentId: "p-ana", date: DIA, completedAt: `${DIA}T09:00:00.000Z`, workoutName: "Treino A", blocks: [] }] }); await outra.engine.flush();
  await reaberta.engine.refresh(); await reaberta.engine.flush();
  assert.deepEqual(ler(chrome, FREQ)["p-ana"], TRES); assert.deepEqual(naNuvem(cloud), TRES);
});

// Dois achados do revisor novo (02/01/2027).
test("aluna já marcada conclui sem internet e outro documento também mudou: a marca nova não sai na mesma carga", async () => {
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: "p-ana", name: "Ana", role: "practitioner", active: true }], [FREQ]: { "p-ana": ["2026-12-30"] }, "terra-exercicios-cargas": {} } });
  const chrome = memoryStorage(), antes = aba(cloud, chrome), outra = aba(cloud, memoryStorage());
  for (const x of [antes, outra]) await x.engine.hydrate();
  chrome.setItem(SYNC_BASE_KEY, JSON.stringify({ ...ler(chrome, SYNC_BASE_KEY), conferirFrequencia: ["p-ana"] })); // marca de uma junção anterior
  outra.gravar(FREQ, { "p-ana": ["2026-12-30", DIA] }); outra.gravar("terra-exercicios-cargas", { "p-ana": { x: 1 } }); await outra.engine.flush();
  concluir(aba(cloud, chrome), "h-chrome"); // sem internet; a aba fechou
  const reaberta = aba(cloud, chrome); await reaberta.engine.hydrate();
  outra.gravar(HISTORICO_KEY, { "p-ana": [{ id: "h-firefox", studentId: "p-ana", date: DIA, completedAt: `${DIA}T09:00:00.000Z`, workoutName: "Treino A", blocks: [] }] }); await outra.engine.flush();
  await reaberta.engine.refresh(); await reaberta.engine.flush();
  assert.deepEqual(ler(chrome, FREQ)["p-ana"], TRES); assert.deepEqual(naNuvem(cloud), TRES);
});

test("a internet cai e a aba fecha logo depois da junção: a marca já estava guardada", async () => {
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: "p-ana", name: "Ana", role: "practitioner", active: true }], [FREQ]: { "p-ana": ["2026-12-30"] } } });
  const chrome = memoryStorage(), outra = aba(cloud, memoryStorage()); let feito = false;
  const remote = { ...cloud.remote, listHistory: async (...a) => { if (feito) throw Object.assign(new Error("Failed to fetch"), { offline: true }); return cloud.remote.listHistory(...a); },
    getDocument: async (k) => { const r = await cloud.remote.getDocument(k); if (k === FREQ && !feito) { feito = true; concluir(aluna, "h-chrome"); } return r; } };
  const engine = createCloudSync({ storage: chrome, remote, timers: noTimers });
  const aluna = { storage: chrome, engine, gravar: (k, v) => { chrome.setItem(k, JSON.stringify(v)); engine.markDirty(k); } };
  await engine.hydrate(); await outra.engine.hydrate();
  concluir(outra, "h-firefox"); await outra.engine.flush();
  await engine.refresh(); // recebe a frequência, a aluna conclui aqui nesse instante, e a rede cai no histórico
  assert.ok(feito);
  const reaberta = aba(cloud, chrome); await reaberta.engine.hydrate(); await reaberta.engine.flush();
  assert.deepEqual(ler(chrome, HISTORICO_KEY)["p-ana"].length, 2);
  assert.deepEqual(ler(chrome, FREQ)["p-ana"], TRES); assert.deepEqual(naNuvem(cloud), TRES);
});
