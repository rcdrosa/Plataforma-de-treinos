// Achado do ensaio geral de 01/01/2027: duas abas do MESMO navegador atualizam ao mesmo tempo (foco, relógio de 30 s). Enquanto
// a aba A espera a resposta da nuvem, a aba B aplica a versão nova e grava a base. A aba A seguia com a base que tinha na
// memória: achava que o documento fora mudado aqui, não encontrava o texto da base e guardava o documento INTEIRO em «Alterações
// guardadas», com a nuvem por cima. Sem conflito nenhum apareciam 5 a 7 itens na tela; e uma conclusão ainda não enviada saía
// da tela. Motor real e nuvem falsa; a ordem das respostas é imposta pelo teste (nada depende de tempo).
import assert from "node:assert/strict";
import test from "node:test";
import { createCloudSync, SYNC_BASE_VALORES_KEY, SYNC_QUEUE_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos", FREQ = "terra-registro-frequencia", PLANOS = "terra-planos-ciclo", noTimers = { set: () => 0, clear: () => {} };
const ler = (s, k) => JSON.parse(s.getItem(k));
const guardadas = (s) => (ler(s, SYNC_QUEUE_KEY)?.conflicts || []).map((c) => `${c.key}${c.id ? `/${c.id}` : " (inteiro)"}`);
/** Uma aba. `gancho[metodo](chave)` roda DEPOIS de a nuvem responder e ANTES de a aba receber a resposta. */
function aba(cloud, storage) {
  const gancho = {};
  const remote = new Proxy(cloud.remote, { get: (alvo, nome) => (typeof alvo[nome] !== "function" ? alvo[nome] : async (...args) => { const r = await alvo[nome](...args); await gancho[nome]?.(args[0]); return r; }) });
  const engine = createCloudSync({ storage, remote, timers: noTimers });
  return { storage, engine, gancho, gravar: (k, v) => { storage.setItem(k, JSON.stringify(v)); engine.markDirty(k); } };
}
const umaVez = (chave, fn) => { let feito = false; return async (k) => { if (feito || (chave && k !== chave)) return; feito = true; await fn(); }; };
async function cenario() {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-ana", name: "Ana", nickname: "" }, { id: "p-bia", name: "Bia", nickname: "" }], [FREQ]: { "p-ana": ["2027-01-01"] }, [PLANOS]: { "p-ana": { totalCycles: 4, completed: [] } } } });
  const chrome = memoryStorage(), a = aba(cloud, chrome), b = aba(cloud, chrome), outro = aba(cloud, memoryStorage());
  for (const x of [a, b, outro]) assert.equal((await x.engine.hydrate()).status, "ok");
  outro.gravar(ALUNOS, ler(outro.storage, ALUNOS).map((x) => (x.id === "p-bia" ? { ...x, nickname: "Bi" } : x)));
  outro.gravar(FREQ, { "p-ana": ["2027-01-01"], "p-bia": ["2027-01-02"] });
  await outro.engine.flush();
  return { cloud, chrome, a, b };
}
const apelidos = (lista) => Object.fromEntries(lista.map((x) => [x.id, x.nickname]));

test("a aba B recebe a versão nova enquanto a aba A espera a resposta: nada vai para as alterações guardadas", async () => {
  const { chrome, a, b } = await cenario();
  a.gancho.getDocument = umaVez(ALUNOS, () => b.engine.refresh());
  await a.engine.refresh();
  assert.deepEqual(guardadas(chrome), []);
  assert.deepEqual(apelidos(ler(chrome, ALUNOS)), { "p-ana": "", "p-bia": "Bi" });
});

test("a aba B ainda está no meio da atualização dela (aplicou um documento, espera o próximo): nada é guardado", async () => {
  const { chrome, a, b } = await cenario();
  b.gancho.getDocument = umaVez(FREQ, () => a.engine.refresh());
  await b.engine.refresh();
  assert.deepEqual(guardadas(chrome), []);
  assert.deepEqual(ler(chrome, FREQ), { "p-ana": ["2027-01-01"], "p-bia": ["2027-01-02"] });
});

test("a aba B recebe a versão nova E muda outro aluno, ainda sem enviar: a mudança continua aqui e chega à nuvem", async () => {
  const { cloud, chrome, a, b } = await cenario();
  a.gancho.getDocument = umaVez(ALUNOS, async () => {
    await b.engine.refresh();
    b.gravar(ALUNOS, ler(chrome, ALUNOS).map((x) => (x.id === "p-ana" ? { ...x, nickname: "Aninha" } : x)));
  });
  await a.engine.refresh();
  assert.deepEqual(apelidos(ler(chrome, ALUNOS)), { "p-ana": "Aninha", "p-bia": "Bi" }, "a mudança da aba B não sai da tela");
  await b.engine.flush(); await a.engine.refresh();
  assert.deepEqual(guardadas(chrome), []);
  assert.deepEqual(apelidos(cloud.state.docs.get(ALUNOS).value), { "p-ana": "Aninha", "p-bia": "Bi" });
});

test("a aba A envia enquanto a aba B já levou a mudança das duas: a resposta atrasada não volta a base para trás", async () => {
  const { cloud, chrome, a, b } = await cenario();
  await a.engine.refresh(); await b.engine.refresh();
  a.gravar(PLANOS, { "p-ana": { totalCycles: 5, completed: [] } });
  a.gancho.updateDocument = umaVez(PLANOS, async () => { await b.engine.refresh(); b.gravar(PLANOS, { "p-ana": { totalCycles: 6, completed: [] } }); await b.engine.flush(); });
  await a.engine.flush(); await a.engine.refresh(); await b.engine.refresh();
  assert.deepEqual(guardadas(chrome), []);
  assert.equal(cloud.state.docs.get(PLANOS).value["p-ana"].totalCycles, 6); assert.equal(ler(chrome, PLANOS)["p-ana"].totalCycles, 6);
});

test("o mesmo na carga inicial: outra aba atualiza enquanto esta ainda lê a nuvem", async () => {
  const { cloud, chrome, b } = await cenario();
  const nova = aba(cloud, chrome);
  nova.gancho.listDocuments = umaVez(null, async () => {
    await b.engine.refresh();
    b.gravar(ALUNOS, ler(chrome, ALUNOS).map((x) => (x.id === "p-ana" ? { ...x, nickname: "Aninha" } : x))); await b.engine.flush();
  });
  await nova.engine.hydrate(); await nova.engine.refresh();
  assert.deepEqual(guardadas(chrome), []);
  assert.deepEqual(apelidos(ler(chrome, ALUNOS)), { "p-ana": "Aninha", "p-bia": "Bi" }); assert.deepEqual(apelidos(cloud.state.docs.get(ALUNOS).value), { "p-ana": "Aninha", "p-bia": "Bi" });
});

test("documento recriado na nuvem com número de versão menor continua sendo recebido", async () => {
  const { cloud, chrome, a } = await cenario();
  await a.engine.refresh(); assert.ok(cloud.state.docs.get(FREQ).version > 1);
  cloud.state.docs.set(FREQ, { ...cloud.state.docs.get(FREQ), value: { "p-ana": [] }, version: 1 });
  await a.engine.refresh();
  assert.deepEqual(ler(chrome, FREQ), { "p-ana": [] });
});

test("a aba B juntou uma mudança daqui com a da nuvem e ainda espera o próximo documento: a aba A não guarda nada inteiro", async () => {
  const { chrome, a, b } = await cenario();
  chrome.setItem(ALUNOS, JSON.stringify(ler(chrome, ALUNOS).map((x) => (x.id === "p-ana" ? { ...x, nickname: "Aninha" } : x)))); // gravado por uma 3ª aba, que fechou
  b.gancho.getDocument = umaVez(FREQ, () => a.engine.refresh());
  await b.engine.refresh();
  assert.deepEqual(guardadas(chrome), []);
  assert.deepEqual(apelidos(ler(chrome, ALUNOS)), { "p-ana": "Aninha", "p-bia": "Bi" });
});

// O documento dos textos da base guarda TODOS os documentos juntos: cada aba lê, troca o seu e grava de novo. O navegador não tem
// trava entre abas: se duas gravam no mesmo instante, a cópia da que grava por último leva o texto velho dos outros documentos.
test("outra aba regrava os textos da base com uma cópia velha: a aba que tem o texto certo ainda junta, não guarda o documento inteiro", async () => {
  for (const caminho of ["recebendo", "enviando"]) {
    const { cloud, chrome, a } = await cenario(), copiaVelha = chrome.getItem(SYNC_BASE_VALORES_KEY);
    await a.engine.refresh(); // recebe a versão 2 (Bia = Bi) e guarda o texto dela
    chrome.setItem(SYNC_BASE_VALORES_KEY, copiaVelha); // a outra aba gravou por cima
    const outro = aba(cloud, memoryStorage()); await outro.engine.hydrate();
    outro.gravar(ALUNOS, ler(outro.storage, ALUNOS).map((x) => (x.id === "p-bia" ? { ...x, nickname: "Bia2" } : x))); await outro.engine.flush();
    a.gravar(ALUNOS, ler(chrome, ALUNOS).map((x) => (x.id === "p-ana" ? { ...x, nickname: "Aninha" } : x)));
    if (caminho === "recebendo") await a.engine.refresh();
    await a.engine.flush();
    assert.deepEqual(guardadas(chrome), [], caminho);
    assert.deepEqual(apelidos(ler(chrome, ALUNOS)), { "p-ana": "Aninha", "p-bia": "Bia2" }, caminho); assert.deepEqual(apelidos(cloud.state.docs.get(ALUNOS).value), { "p-ana": "Aninha", "p-bia": "Bia2" }, caminho);
  }
});

// Diagnóstico do ensaio (item1-conflito-falso-diagnostico.txt): receber, juntar ou enviar um documento são TRÊS gravações seguidas
// (documento, texto da base, versão). Cada aba do Chrome é outro processo: a outra aba pode ler no meio. Aqui a aba B trabalha
// inteira, guardando uma foto do navegador depois de CADA gravação; para cada foto, a aba A (que estava na versão velha) recebe a
// resposta da nuvem com o navegador naquele ponto. Em nenhum ponto pode guardar o documento inteiro nem perder uma das mudanças.
const fotografar = (storage, fotos) => new Proxy(storage, { get: (alvo, nome) => {
  const v = alvo[nome]; if (typeof v !== "function") return v;
  return (...args) => { const r = v.apply(alvo, args); if (nome === "setItem") fotos.push(Object.fromEntries(Array.from({ length: alvo.length }, (_, i) => [alvo.key(i), alvo.getItem(alvo.key(i))]))); return r; };
} });
const aninha = (s) => JSON.stringify(ler(s, ALUNOS).map((x) => (x.id === "p-ana" ? { ...x, nickname: "Aninha" } : x)));
async function cortarEm(tarefa, caminho, corte) {
  const { cloud } = await cenario(), chromeB = memoryStorage(), chromeA = memoryStorage();
  const atual = cloud.state.docs.get(ALUNOS), versao = (bia, mais) => ({ ...atual, value: atual.value.map((x) => ({ ...x, nickname: x.id === "p-bia" ? bia : "" })), version: atual.version + mais });
  cloud.state.docs.set(ALUNOS, versao("", 0));
  const fotos = [], b = aba(cloud, fotografar(chromeB, fotos)), a = aba(cloud, chromeA);
  await a.engine.hydrate(); await b.engine.hydrate();
  // uma versão no meio do caminho, que só a aba B recebeu: a aba A a conhece pela base guardada, nunca viu o texto dela
  cloud.state.docs.set(ALUNOS, versao("B1", 1)); await b.engine.refresh();
  for (let i = 0; i < chromeB.length; i += 1) chromeA.setItem(chromeB.key(i), chromeB.getItem(chromeB.key(i)));
  if (tarefa !== "enviar") cloud.state.docs.set(ALUNOS, versao("Bi", 2));
  if (tarefa !== "receber") { b.gravar(ALUNOS, JSON.parse(aninha(chromeB))); a.gravar(ALUNOS, JSON.parse(aninha(chromeA))); }
  fotos.length = 0;
  if (tarefa === "enviar") await b.engine.flush(); else await b.engine.refresh();
  if (corte >= fotos.length) return null;
  const aplicar = () => { for (const [k, v] of Object.entries(fotos[corte])) chromeA.setItem(k, v); };
  if (caminho === "atualizando") { a.gancho.getDocument = umaVez(ALUNOS, aplicar); await a.engine.refresh(); }
  else if (caminho === "começando a enviar") { aplicar(); a.engine.markDirty(ALUNOS); await a.engine.flush(); }
  else { if (tarefa === "receber") a.gravar(ALUNOS, JSON.parse(aninha(chromeA))); a.gancho.updateDocument = umaVez(ALUNOS, aplicar); await a.engine.flush(); }
  const logo = guardadas(chromeA);
  await a.engine.refresh(); await a.engine.flush(); await a.engine.refresh();
  return { logo, depois: guardadas(chromeA), aqui: apelidos(ler(chromeA, ALUNOS)), nuvem: apelidos(cloud.state.docs.get(ALUNOS).value) };
}
for (const tarefa of ["receber", "juntar", "enviar"]) for (const caminho of ["atualizando", "enviando", "começando a enviar"]) {
  test(`a aba B está no meio de ${tarefa} um documento e a aba A lê (${caminho}): em nenhum ponto guarda o documento inteiro`, async () => {
    const erros = []; let cortes = 0;
    for (; ; cortes += 1) {
      const r = await cortarEm(tarefa, caminho, cortes); if (!r) break;
      const esperado = { "p-ana": tarefa === "receber" ? "" : "Aninha", "p-bia": tarefa === "enviar" ? "B1" : "Bi" };
      if (r.logo.length || r.depois.length || JSON.stringify(r.aqui) !== JSON.stringify(esperado) || JSON.stringify(r.nuvem) !== JSON.stringify(esperado)) erros.push({ corte: cortes, ...r });
    }
    assert.ok(cortes >= 3, `gravações da aba B: ${cortes}`); assert.deepEqual(erros, []);
  });
}

// Ensaio 6 (item1-ensaio-6-3.txt): base 15, nuvem 15, e mesmo assim o documento inteiro guardado. A aba B está enviando o que leu antes;
// a aluna muda de novo; a aba A lê o mais novo e pede para gravar sobre a versão velha. O envio da aba B chega primeiro, e o texto
// novo da base se perde (outra aba gravou por cima). A nuvem acabou de mandar exatamente esse texto: dá para seguir dele.
test("a aba B termina o envio no meio do envio da aba A e o texto da base se perdeu: a aba A continua da versão nova", async () => {
  const { cloud, chrome, a, b } = await cenario();
  await a.engine.refresh(); await b.engine.refresh();
  const copiaVelha = chrome.getItem(SYNC_BASE_VALORES_KEY), com = (ana) => JSON.stringify(ler(chrome, ALUNOS).map((x) => ({ ...x, nickname: x.id === "p-ana" ? ana : "Bia3" })));
  const real = cloud.remote.updateDocument; let feito = false;
  cloud.remote.updateDocument = async (k, v, versao) => {
    if (!feito && k === ALUNOS) {
      feito = true; const maisNovo = chrome.getItem(ALUNOS);
      b.gravar(ALUNOS, JSON.parse(com(""))); await b.engine.flush(); // o que a aba B tinha lido antes
      chrome.setItem(ALUNOS, maisNovo); chrome.setItem(SYNC_BASE_VALORES_KEY, copiaVelha);
    }
    return real.call(cloud.remote, k, v, versao);
  };
  a.gravar(ALUNOS, JSON.parse(com("Aninha")));
  await a.engine.flush();
  assert.deepEqual(guardadas(chrome), []);
  assert.deepEqual(apelidos(ler(chrome, ALUNOS)), { "p-ana": "Aninha", "p-bia": "Bia3" }); assert.deepEqual(apelidos(cloud.state.docs.get(ALUNOS).value), { "p-ana": "Aninha", "p-bia": "Bia3" });
});

test("texto da base perdido: a aba que o viu repõe na próxima atualização, e a aba que nunca o viu consegue juntar", async () => {
  const { cloud, chrome, a, b } = await cenario(), copiaVelha = chrome.getItem(SYNC_BASE_VALORES_KEY);
  await b.engine.refresh(); chrome.setItem(SYNC_BASE_VALORES_KEY, copiaVelha); // só a aba B viu a versão 2, e o texto dela se perdeu
  await b.engine.refresh(); // o relógio de 30 s ou o foco
  const outro = aba(cloud, memoryStorage()); await outro.engine.hydrate();
  outro.gravar(ALUNOS, ler(outro.storage, ALUNOS).map((x) => (x.id === "p-bia" ? { ...x, nickname: "Bia2" } : x))); await outro.engine.flush();
  a.gravar(ALUNOS, ler(chrome, ALUNOS).map((x) => (x.id === "p-ana" ? { ...x, nickname: "Aninha" } : x)));
  await a.engine.flush();
  assert.deepEqual(guardadas(chrome), []);
  assert.deepEqual(apelidos(cloud.state.docs.get(ALUNOS).value), { "p-ana": "Aninha", "p-bia": "Bia2" });
});


// Achado do revisor novo (02/01/2027): «o texto guardado é igual ao da nuvem» não prova que a outra aba já aplicou ESTA versão. Um
// texto velho (outra aba gravou por cima, ou faltou espaço) passa pelo mesmo teste quando a nuvem volta a um conteúdo anterior.
test("o outro computador exclui o aluno novo e a nuvem volta ao conteúdo de antes: o texto velho não ressuscita o excluído", async () => {
  for (const motivo of ["outra aba gravou por cima", "faltou espaço"]) for (const comEdicao of [false, true]) {
    const caso = `${motivo}${comEdicao ? ", com outra mudança daqui ainda sem enviar" : ""}`;
    const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-ana", name: "Ana", nickname: "" }], [FREQ]: {} } });
    const chrome = memoryStorage(), a = aba(cloud, chrome), outro = aba(cloud, memoryStorage());
    await a.engine.hydrate(); await outro.engine.hydrate();
    const copiaVelha = chrome.getItem(SYNC_BASE_VALORES_KEY), gravar = chrome.setItem;
    if (motivo === "faltou espaço") chrome.setItem = (k, v) => { if (k === SYNC_BASE_VALORES_KEY) throw new Error("QuotaExceededError"); gravar.call(chrome, k, v); };
    a.gravar(ALUNOS, [...ler(chrome, ALUNOS), { id: "p-teste", name: "Teste", nickname: "" }]); await a.engine.flush();
    if (motivo !== "faltou espaço") chrome.setItem(SYNC_BASE_VALORES_KEY, copiaVelha);
    await outro.engine.refresh(); outro.gravar(ALUNOS, ler(outro.storage, ALUNOS).filter((x) => x.id !== "p-teste")); await outro.engine.flush();
    const reaberta = aba(cloud, chrome);
    if (comEdicao) chrome.setItem(ALUNOS, JSON.stringify(ler(chrome, ALUNOS).map((x) => (x.id === "p-ana" ? { ...x, nickname: "Aninha" } : x))));
    await reaberta.engine.hydrate(); await reaberta.engine.flush();
    assert.deepEqual(cloud.state.docs.get(ALUNOS).value.map((x) => x.id), ["p-ana"], `nuvem: ${caso}`);
    assert.deepEqual(ler(chrome, ALUNOS).map((x) => x.id), ["p-ana"], `aqui: ${caso}`);
    if (comEdicao) assert.equal(guardadas(chrome).length, 1, "sem o texto da base não dá para juntar: a mudança daqui fica guardada");
  }
});
