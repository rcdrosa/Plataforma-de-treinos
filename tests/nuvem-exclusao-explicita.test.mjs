// A1 (M-20261230-02): a nuvem só marca um registro de treino como apagado (deleted_at) por exclusão EXPLÍCITA.
// Sumir do histórico deste computador (aba antiga que regrava, eco entre abas, cópia velha na memória da tela) NUNCA
// basta: o motor traz o registro de volta da nuvem. Supabase FALSO em memória (sem rede); o real não é tocado.
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync, historicoRow, HISTORICO_KEY, SYNC_BASE_KEY, SYNC_QUEUE_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const semTimers = { set: () => 0, clear: () => {} };
const ALUNO = "p-joy";
const registro = (id, hora, dia = "30") => ({ id, date: `2026-12-${dia}`, completedAt: `2026-12-${dia}T${hora}.000Z`, workoutId: "w1", workoutName: "Treino A", letter: "A", studentId: ALUNO, studentName: "Joy" });
const linha = (item) => historicoRow(item.studentName, item, new Map());
const idsLocais = (storage) => (JSON.parse(storage.getItem(HISTORICO_KEY) || "{}")[ALUNO] || []).map((item) => item.id).sort();
const motor = (storage, cloud, logs = []) => createCloudSync({ storage, remote: cloud.remote, timers: semTimers, log: (texto) => logs.push(texto) });
const apagadas = (cloud) => [...cloud.state.history.values()].filter((row) => row.deleted_at).map((row) => row.id);

test("sequência de 30/12 (01:19 a 01:23): nenhuma conclusão ganha deleted_at e a de 01:19 volta para este computador", async () => {
  const antigo = registro("h-2712", "20:33:00", "27");
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: ALUNO, name: "Joy" }], "terra-planos-ciclo": { [ALUNO]: { completed: [] } } }, history: [linha(antigo)] });
  const storage = memoryStorage();
  const aba1 = motor(storage, cloud);
  assert.equal((await aba1.hydrate()).status, "ok");
  const estadoAntes = storage.getItem(HISTORICO_KEY); // o que uma aba antiga tem na memória/no cache
  // 01:19:37 conclusão: histórico e plano gravados aqui e enviados
  const novo = registro("h-0119", "01:19:37");
  storage.setItem(HISTORICO_KEY, JSON.stringify({ [ALUNO]: [antigo, novo] }));
  storage.setItem("terra-planos-ciclo", JSON.stringify({ [ALUNO]: { completed: [{ workoutId: "w1" }] } }));
  aba1.markDirty(HISTORICO_KEY); aba1.markDirty("terra-planos-ciclo");
  await aba1.flush();
  assert.equal(cloud.state.history.get("h-0119")?.deleted_at, null, "a conclusão chegou à nuvem");
  // entre 01:19 e 01:23: o histórico deste navegador é regravado com o estado de antes (sem a conclusão)
  storage.setItem(HISTORICO_KEY, estadoAntes);
  // 01:23:03 nova abertura de página: motor novo, mesma base e mesma fila deste navegador
  const logs = [];
  const aba2 = motor(storage, cloud, logs);
  await aba2.hydrate();
  await aba2.flush();
  assert.deepEqual(apagadas(cloud), [], `nenhum registro pode ganhar deleted_at sem exclusão pelo usuário (chamadas: ${cloud.writes().join(" | ")})`);
  assert.deepEqual(idsLocais(storage), ["h-0119", "h-2712"], "a conclusão de 01:19 volta da nuvem para este computador");
  assert.ok(logs.some((texto) => texto === "registro restaurado da nuvem: h-0119"), `o motor registra o fato no log (${logs.join(" | ")})`);
  assert.equal(aba2.status().restaurados, 1, "o status conta o registro trazido de volta");
});

test("registro que some deste computador entre duas atualizações não é apagado na nuvem e volta na atualização seguinte", async () => {
  const a = registro("h-a", "10:00:00"), b = registro("h-b", "11:00:00");
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: ALUNO, name: "Joy" }] }, history: [linha(a), linha(b)] });
  const storage = memoryStorage();
  const logs = [];
  const engine = motor(storage, cloud, logs);
  await engine.hydrate();
  // a tela regrava o histórico a partir de uma cópia velha, sem h-b (e com uma conclusão nova, h-c)
  const c = registro("h-c", "12:00:00");
  storage.setItem(HISTORICO_KEY, JSON.stringify({ [ALUNO]: [a, c] }));
  engine.markDirty(HISTORICO_KEY);
  await engine.flush();
  assert.deepEqual(apagadas(cloud), [], `h-b não pode ganhar deleted_at (chamadas: ${cloud.writes().join(" | ")})`);
  assert.equal(cloud.state.history.get("h-c")?.deleted_at, null, "a conclusão nova sobe normalmente");
  await engine.refresh();
  assert.deepEqual(idsLocais(storage), ["h-a", "h-b", "h-c"], "h-b volta da nuvem na atualização seguinte");
  assert.ok(logs.includes("registro restaurado da nuvem: h-b"), logs.join(" | "));
  // e depois disso nada mais sobe nem é apagado em repouso
  const antes = cloud.writes().length;
  await engine.refresh();
  await engine.flush();
  assert.equal(cloud.writes().length, antes, `em repouso nada é enviado (${cloud.writes().slice(antes).join(" | ")})`);
});

test("histórico local zerado por uma aba antiga não apaga nada na nuvem", async () => {
  const a = registro("h-a", "10:00:00"), b = registro("h-b", "11:00:00");
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: ALUNO, name: "Joy" }] }, history: [linha(a), linha(b)] });
  const storage = memoryStorage();
  const engine = motor(storage, cloud);
  await engine.hydrate();
  storage.setItem(HISTORICO_KEY, JSON.stringify({}));
  engine.markDirty(HISTORICO_KEY);
  await engine.flush();
  await engine.refresh();
  assert.deepEqual(apagadas(cloud), []);
  assert.deepEqual(idsLocais(storage), ["h-a", "h-b"]);
  // a base guardada continua conhecendo os dois (nenhum "apagado aqui" pendente)
  assert.deepEqual(Object.keys(JSON.parse(storage.getItem(SYNC_BASE_KEY)).history).sort(), ["h-a", "h-b"]);
});

test("fila antiga (sem lista de exclusões) continua lendo: envios pendentes e conflitos guardados ficam", async () => {
  const a = registro("h-a", "10:00:00");
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: ALUNO, name: "Joy" }] }, history: [linha(a)] });
  const storage = memoryStorage();
  const engine = motor(storage, cloud);
  await engine.hydrate();
  // fila no formato de antes deste lote, com uma pendência real e um conflito guardado
  const conflito = { key: "terra-alunos", localValue: "[]", baseVersion: 1, remoteVersion: 2, at: "2026-12-29T10:00:00.000Z" };
  storage.setItem(SYNC_QUEUE_KEY, JSON.stringify({ v: 1, pending: ["terra-alunos"], conflicts: [conflito] }));
  storage.setItem("terra-alunos", JSON.stringify([{ id: ALUNO, name: "Joy Silva" }]));
  const reaberto = motor(storage, cloud);
  await reaberto.hydrate();
  await reaberto.flush();
  assert.deepEqual(cloud.state.docs.get("terra-alunos").value, [{ id: ALUNO, name: "Joy Silva" }], "a pendência da fila antiga subiu");
  const fila = JSON.parse(storage.getItem(SYNC_QUEUE_KEY));
  assert.deepEqual(fila.conflicts, [conflito], "o conflito guardado continua na fila");
  assert.deepEqual(fila.pending, []);
  assert.deepEqual(apagadas(cloud), []);
});

// A1: aba ou computador ainda com a versão anterior do site (3) apagaria pela regra velha. O site novo grava a versão
// mínima 4 (versao-minima.mjs); com ela na nuvem, a versão 3 fica "desatualizada": não envia nem recebe nada.
test("o site novo exige a versão 4 dos dados ou maior; uma aba com a versão 3 (que apagava por sumiço) não envia nada", async () => {
  const { VERSAO_DADOS_APP, VERSAO_MINIMA_KEY, garantirVersaoMinima } = await import("../src/compartilhado/armazenamento/versao-minima.mjs");
  assert.ok(VERSAO_DADOS_APP >= 4, "aquele lote subiu a versão do formato dos dados de 3 para 4; lotes seguintes sobem mais");
  const novo = memoryStorage();
  assert.equal(garantirVersaoMinima(novo), "gravou");
  assert.deepEqual(JSON.parse(novo.getItem(VERSAO_MINIMA_KEY)), { versao: VERSAO_DADOS_APP });
  const a = registro("h-a", "10:00:00");
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: ALUNO, name: "Joy" }], [VERSAO_MINIMA_KEY]: { versao: VERSAO_DADOS_APP } }, history: [linha(a)] });
  const storage = memoryStorage({ [HISTORICO_KEY]: JSON.stringify({}) });
  const velho = createCloudSync({ storage, remote: cloud.remote, timers: semTimers, versaoApp: 3 });
  assert.equal((await velho.hydrate()).status, "outdated");
  velho.markDirty(HISTORICO_KEY);
  await velho.flush();
  await velho.refresh();
  assert.deepEqual(cloud.writes(), [], "a versão 3 não grava nada na nuvem");
  assert.deepEqual(apagadas(cloud), []);
});
