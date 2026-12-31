// A1 (M-20261230-02): as remoções que o usuário FAZ de propósito continuam apagando na nuvem (deleted_at), agora por
// uma lista de exclusões explícitas guardada dentro da fila que já existe (terra-nuvem-fila-v1, campo
// "exclusoesHistorico"; sem chave nova). Cada caminho legítimo tem o seu teste; e a lista não vira armadilha:
// exclusão feita sem internet ainda apaga quando a internet volta, e registro excluído não volta.
// Supabase FALSO em memória (sem rede); o real não é tocado.
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync, historicoRow, HISTORICO_KEY, SYNC_QUEUE_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { lerExclusoesHistorico, registrarExclusoesHistorico } from "../src/funcionalidades/nuvem/exclusoes-historico.mjs";
import { excluirRegistroHistoricoGuardado } from "../src/funcionalidades/treinos/excluir-registro-historico.mjs";
import { arquivarAluno, excluirAlunoDeVezGuardado } from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { DEMO_ALUNO_ID, DEMO_ALUNO_NOME, DEMO_ALUNO_PIN, removeDemoAluno } from "../src/funcionalidades/alunos/aluno-demonstracao.mjs";
import { descartarPendenteGuardado, FRASE_DESCARTE_PENDENTE } from "../src/funcionalidades/alunos/pendentes-por-nome.mjs";
import { PENDENTES_POR_NOME } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const semTimers = { set: () => 0, clear: () => {} };
const JOY = { id: "p-joy", name: "Joy", role: "practitioner", active: true };
const registro = (id, dia, aluno = JOY) => ({ id, date: `2026-12-${dia}`, completedAt: `2026-12-${dia}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A", letter: "A", studentId: aluno.id, studentName: aluno.name });
const linha = (item) => historicoRow(item.studentName, item, new Map());
const apagadas = (cloud) => [...cloud.state.history.values()].filter((row) => row.deleted_at).map((row) => row.id).sort();
const lido = (storage) => JSON.parse(storage.getItem(HISTORICO_KEY) || "{}");
const todosIds = (storage) => Object.entries(lido(storage)).flatMap(([nome, lista]) => (Array.isArray(lista) ? lista : nome === PENDENTES_POR_NOME ? Object.values(lista).flat() : [])).map((item) => item.id).sort();

/** Um computador: localStorage cru + motor + "appStorage" (grava e avisa o motor, como a fachada do app). */
async function computador(cloud, storage = memoryStorage()) {
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: semTimers });
  const app = { getItem: (k) => storage.getItem(k), setItem: (k, v) => { storage.setItem(k, v); engine.markDirty(k); }, removeItem: (k) => storage.removeItem(k), get length() { return storage.length; }, key: (i) => storage.key(i) };
  assert.equal((await engine.hydrate()).status, "ok");
  return { storage, engine, app };
}
/** Reabre o mesmo navegador (motor novo, mesma base e mesma fila) e confere que nada apagado voltou. */
async function reabrir(cloud, storage) {
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: semTimers });
  await engine.hydrate();
  await engine.flush();
  await engine.refresh();
  return engine;
}

test("(a) excluir registro de treino pela tela: apaga na nuvem, sai da lista de exclusões e não volta", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  const resultado = excluirRegistroHistoricoGuardado(pc.app, "h-a");
  assert.equal(resultado.aplicado, true);
  assert.deepEqual(resultado.historico[JOY.id].map((item) => item.id), ["h-b"]);
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], ["h-a"], "a exclusão fica registrada antes do envio");
  await pc.engine.flush();
  assert.deepEqual(apagadas(cloud), ["h-a"]);
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], [], "confirmada na nuvem, sai da lista");
  await reabrir(cloud, pc.storage);
  assert.deepEqual(todosIds(pc.storage), ["h-b"], "o registro excluído não ressuscita");
  assert.deepEqual(apagadas(cloud), ["h-a"]);
});

test("(a) excluir registro que não existe aqui não grava nada", async () => {
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(registro("h-a", "27"))] });
  const pc = await computador(cloud);
  const antes = pc.storage.dump();
  assert.equal(excluirRegistroHistoricoGuardado(pc.app, "h-zzz").aplicado, false);
  assert.deepEqual(pc.storage.dump(), antes);
});

test("(b) arquivar e excluir aluno de vez: os registros ficam na nuvem, anônimos, e nada é apagado (como antes)", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  pc.app.setItem("terra-alunos", JSON.stringify(arquivarAluno(JSON.parse(pc.storage.getItem("terra-alunos")), JOY.id)));
  await pc.engine.flush();
  assert.deepEqual(apagadas(cloud), [], "arquivar não apaga registro");
  const exclusao = excluirAlunoDeVezGuardado(pc.app, JOY.id, "2026-12-31T10:00:00.000Z");
  assert.equal(exclusao.aplicado, true);
  await pc.engine.flush();
  assert.deepEqual(apagadas(cloud), [], "excluir de vez anonimiza; não apaga registro");
  assert.deepEqual([...cloud.state.history.values()].map((row) => row.entry.studentName), [exclusao.rotulo, exclusao.rotulo], "a nuvem recebe os registros anônimos");
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], []);
});

test("(c) excluir o aluno de demonstração: os registros dele são apagados na nuvem e os da Joy ficam", async () => {
  const demo = { id: DEMO_ALUNO_ID, name: DEMO_ALUNO_NOME, role: "practitioner", pin: DEMO_ALUNO_PIN, active: true };
  const d1 = registro("demo-001", "01", demo), d2 = registro("demo-002", "02", demo), j = registro("h-joy", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY, demo] }, history: [linha(d1), linha(d2), linha(j)] });
  const pc = await computador(cloud);
  assert.equal(removeDemoAluno(pc.app, { confirmed: true }).removed, true);
  await pc.engine.flush();
  assert.deepEqual(apagadas(cloud), ["demo-001", "demo-002"]);
  await reabrir(cloud, pc.storage);
  assert.deepEqual(todosIds(pc.storage), ["h-joy"]);
});

test("(d) restauração de backup com «Sim»: o que a cópia restaurada não tem é apagado na nuvem", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  await pc.engine.pausarParaRestauracao();
  // a restauração grava o histórico da cópia (só h-a), pela fachada, durante a pausa
  pc.app.setItem(HISTORICO_KEY, JSON.stringify({ [JOY.id]: [a] }));
  await pc.engine.enviarDadosRestaurados();
  assert.deepEqual(apagadas(cloud), ["h-b"]);
  const reaberto = await reabrir(cloud, pc.storage);
  assert.deepEqual(todosIds(pc.storage), ["h-a"]);
  assert.equal(reaberto.status().restaurados, 0);
});

test("(d') restauração com «Não»: a nuvem vence e nada é apagado nela", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  await pc.engine.pausarParaRestauracao();
  pc.app.setItem(HISTORICO_KEY, JSON.stringify({ [JOY.id]: [a] }));
  pc.engine.manterNuvemAposRestauracao();
  await reabrir(cloud, pc.storage);
  assert.deepEqual(apagadas(cloud), []);
  assert.deepEqual(todosIds(pc.storage), ["h-a", "h-b"]);
});

test("(e) descartar grupo em pendentes por nome: apaga na nuvem só os registros descartados", async () => {
  const p1 = { ...registro("h-p1", "03"), studentName: "Luiza" };
  delete p1.studentId;
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(p1), linha(registro("h-joy", "29"))] });
  const storage = memoryStorage({ [HISTORICO_KEY]: JSON.stringify({ [JOY.id]: [registro("h-joy", "29")], [PENDENTES_POR_NOME]: { Luiza: [p1] } }) });
  const pc = await computador(cloud, storage);
  assert.equal(descartarPendenteGuardado(pc.app, HISTORICO_KEY, "Luiza", FRASE_DESCARTE_PENDENTE).aplicado, true);
  await pc.engine.flush();
  assert.deepEqual(apagadas(cloud), ["h-p1"]);
  await reabrir(cloud, pc.storage);
  assert.deepEqual(todosIds(pc.storage), ["h-joy"]);
});

test("exclusão feita SEM internet ainda apaga quando a internet volta (reabrindo a página), e não ressuscita", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  cloud.state.offline = true;
  assert.equal(excluirRegistroHistoricoGuardado(pc.app, "h-a").aplicado, true);
  await pc.engine.flush();
  assert.equal(pc.engine.status().state, "offline");
  assert.deepEqual(apagadas(cloud), []);
  cloud.state.offline = false;
  // a página é reaberta: a carga completa vê h-a na nuvem e não aqui; ele está na lista de exclusões, então é apagado
  await reabrir(cloud, pc.storage);
  assert.deepEqual(apagadas(cloud), ["h-a"]);
  assert.deepEqual(todosIds(pc.storage), ["h-b"]);
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], []);
});

test("duas abas do mesmo navegador: a fila gravada pela outra aba não perde a exclusão registrada", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const aba1 = await computador(cloud);
  const aba2 = createCloudSync({ storage: aba1.storage, remote: cloud.remote, timers: semTimers });
  await aba2.hydrate();
  assert.equal(excluirRegistroHistoricoGuardado(aba1.app, "h-a").aplicado, true);
  // a outra aba grava a fila dela (outra mudança qualquer) depois da exclusão
  aba1.storage.setItem("terra-alunos", JSON.stringify([{ ...JOY, name: "Joy S." }]));
  aba2.markDirty("terra-alunos");
  assert.deepEqual([...lerExclusoesHistorico(aba1.storage)], ["h-a"], "a fila da outra aba manteve a exclusão");
  await aba2.flush();
  await aba1.engine.flush();
  assert.deepEqual(apagadas(cloud), ["h-a"]);
});

test("lista de exclusões: grava dentro da fila, sem tocar no resto; fila ilegível não é sobrescrita", () => {
  const storage = memoryStorage({ [SYNC_QUEUE_KEY]: JSON.stringify({ v: 1, pending: ["terra-alunos"], conflicts: [{ key: "x" }] }) });
  assert.equal(registrarExclusoesHistorico(storage, ["h-1", "h-1", "", 7, "h-2"]), true);
  assert.deepEqual(JSON.parse(storage.getItem(SYNC_QUEUE_KEY)), { v: 1, pending: ["terra-alunos"], conflicts: [{ key: "x" }], exclusoesHistorico: ["h-1", "h-2"] });
  const quebrada = memoryStorage({ [SYNC_QUEUE_KEY]: "{quebrado" });
  assert.equal(registrarExclusoesHistorico(quebrada, ["h-1"]), false);
  assert.equal(quebrada.getItem(SYNC_QUEUE_KEY), "{quebrado");
  const vazia = memoryStorage();
  assert.equal(registrarExclusoesHistorico(vazia, []), true);
  assert.equal(vazia.getItem(SYNC_QUEUE_KEY), null, "sem id, nada é gravado");
});

// Achado pelo teste de navegador (A1, dois navegadores): a base guardada do navegador que exclui pode não conhecer o
// registro (outra aba regravou a base com uma cópia velha). A exclusão explícita vale mesmo assim: apaga na nuvem e o
// registro não volta na atualização seguinte.
test("exclusão explícita vale mesmo quando a base deste navegador não conhece o registro", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  // outra aba regrava a base sem h-a (cópia velha na memória dela)
  const base = JSON.parse(pc.storage.getItem("terra-nuvem-base-v1"));
  delete base.history["h-a"];
  pc.storage.setItem("terra-nuvem-base-v1", JSON.stringify(base));
  const aba = createCloudSync({ storage: pc.storage, remote: cloud.remote, timers: semTimers });
  await aba.hydrate();
  const app = { getItem: (k) => pc.storage.getItem(k), setItem: (k, v) => { pc.storage.setItem(k, v); aba.markDirty(k); } };
  assert.equal(excluirRegistroHistoricoGuardado(app, "h-a").aplicado, true);
  await aba.flush();
  await aba.refresh();
  assert.deepEqual(apagadas(cloud), ["h-a"], "a nuvem marca o excluído como apagado");
  assert.deepEqual(todosIds(pc.storage), ["h-b"], "o excluído não volta");
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], []);
  await reabrir(cloud, pc.storage);
  assert.deepEqual(todosIds(pc.storage), ["h-b"]);
});

// Revisão do A1 (revisor novo do diff df73378): os casos abaixo falhavam no código do commit A1.
test("revisão 1: aba que ainda não conhece o registro (acabou de chegar de outra aba) exclui pela tela: apaga na nuvem e não volta", async () => {
  const a = registro("h-a", "27");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a)] });
  const abaA = await computador(cloud);
  const abaB = createCloudSync({ storage: abaA.storage, remote: cloud.remote, timers: semTimers });
  await abaB.hydrate();
  const appB = { ...abaA.app, setItem: (k, v) => { abaA.storage.setItem(k, v); abaB.markDirty(k); } };
  // a aba A conclui X e envia; a base NA MEMÓRIA da aba B não tem X
  const x = registro("h-x", "30");
  abaA.app.setItem(HISTORICO_KEY, JSON.stringify({ [JOY.id]: [a, x] }));
  await abaA.engine.flush();
  assert.ok(cloud.state.history.has("h-x"));
  // na aba B o Mestre exclui X pela tela (antes da atualização de 30 s da aba B)
  assert.equal(excluirRegistroHistoricoGuardado(appB, "h-x").aplicado, true);
  await abaB.flush();
  await abaB.refresh();
  assert.deepEqual(apagadas(cloud), ["h-x"], "a exclusão explícita chega à nuvem");
  assert.deepEqual(todosIds(abaA.storage), ["h-a"], "X não volta para o navegador");
  assert.deepEqual([...lerExclusoesHistorico(abaA.storage)], [], "confirmada, sai da lista");
});

test("revisão 1b: computador cuja base perdeu o registro (outra aba regravou a base velha): a exclusão explícita ainda apaga", async () => {
  const a = registro("h-a", "27"), x = registro("h-x", "30");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(x)] });
  const pc = await computador(cloud);
  assert.equal(excluirRegistroHistoricoGuardado(pc.app, "h-x").aplicado, true);
  // a base guardada fica sem X (gravada por uma aba que não conhecia X) antes de o envio acontecer
  const baseGuardada = JSON.parse(pc.storage.getItem("terra-nuvem-base-v1"));
  delete baseGuardada.history["h-x"];
  pc.storage.setItem("terra-nuvem-base-v1", JSON.stringify(baseGuardada));
  await reabrir(cloud, pc.storage);
  assert.deepEqual(apagadas(cloud), ["h-x"], "a exclusão explícita chega à nuvem");
  assert.deepEqual(todosIds(pc.storage), ["h-a"], "X não volta");
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], []);
});

test("revisão 2: a gravação do histórico falha depois de a exclusão ser registrada: a exclusão sai da lista (o registro continua e não fica marcado)", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  const cheio = { ...pc.app, setItem: (k, v) => { if (k === HISTORICO_KEY) throw new Error("QuotaExceededError"); pc.app.setItem(k, v); } };
  assert.throws(() => excluirRegistroHistoricoGuardado(cheio, "h-a"));
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], [], "a exclusão que não aconteceu não fica na lista");
  assert.deepEqual(todosIds(pc.storage), ["h-a", "h-b"]);
  // mais tarde uma aba velha regrava o histórico sem h-a: não pode virar deleted_at
  pc.app.setItem(HISTORICO_KEY, JSON.stringify({ [JOY.id]: [b] }));
  await pc.engine.flush();
  assert.deepEqual(apagadas(cloud), [], "nada apagado na nuvem");
});

test("revisão 2b: exclusão sem internet e depois restauração de backup que TEM o registro («Sim»): o registro fica e a exclusão sai da lista", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  registrarExclusoesHistorico(pc.storage, ["h-a"]); // excluiu sem internet (ainda não enviado)
  await pc.engine.pausarParaRestauracao();
  pc.app.setItem(HISTORICO_KEY, JSON.stringify({ [JOY.id]: [a, b] })); // a cópia restaurada tem h-a
  await pc.engine.enviarDadosRestaurados();
  assert.deepEqual(apagadas(cloud), [], "o registro da cópia restaurada não é apagado");
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], [], "a restauração tirou a exclusão antiga da lista");
});

test("revisão 2c: exclusão sem internet e depois restauração com «Não» (a nuvem vence): a lista é esvaziada", async () => {
  const a = registro("h-a", "27"), b = registro("h-b", "29");
  const cloud = fakeCloud({ docs: { "terra-alunos": [JOY] }, history: [linha(a), linha(b)] });
  const pc = await computador(cloud);
  registrarExclusoesHistorico(pc.storage, ["h-a"]);
  await pc.engine.pausarParaRestauracao();
  pc.app.setItem(HISTORICO_KEY, JSON.stringify({ [JOY.id]: [a, b] }));
  pc.engine.manterNuvemAposRestauracao();
  const engine = await reabrir(cloud, pc.storage);
  assert.equal(engine.status().state === "error", false);
  assert.deepEqual(apagadas(cloud), []);
  assert.deepEqual(todosIds(pc.storage), ["h-a", "h-b"]);
  assert.deepEqual([...lerExclusoesHistorico(pc.storage)], [], "a nuvem venceu: nenhuma exclusão antiga fica esperando");
});
