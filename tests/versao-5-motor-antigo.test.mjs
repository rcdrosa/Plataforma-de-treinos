// Item 0 (M-20261231-02): o motor do PR 33 (versão 4 dos dados) não junta por aluno. Com a nuvem ainda na versão 4, uma aba
// antiga guarda o cadastro INTEIRO como conflito e «Usar esta versão» nesse item apaga o que o outro computador mudou.
// A versão 5 (versao-minima.mjs) faz a aba antiga parar de gravar. O motor antigo aqui é uma cópia congelada do PR 33.
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync, SYNC_QUEUE_KEY } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { createCloudSync as motorPr33 } from "./helpers/motor-pr33/sincronizacao-nuvem.mjs";
import { alteracoesGuardadas, usarAlteracaoGuardada } from "../src/funcionalidades/nuvem/alteracoes-guardadas.mjs";
import { garantirVersaoMinima, VERSAO_DADOS_APP, VERSAO_MINIMA_KEY } from "../src/compartilhado/armazenamento/versao-minima.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos", VERSAO_PR33 = 4;
const semTimers = { set: () => 0, clear: () => {} };
const ler = (storage, key) => JSON.parse(storage.getItem(key));
const nomes = (lista) => Object.fromEntries(lista.map((x) => [x.id, x.name]));

function computador(cloud, { criar = createCloudSync, versaoApp = VERSAO_DADOS_APP, storage = memoryStorage() } = {}) {
  const engine = criar({ storage, remote: cloud.remote, timers: semTimers, versaoApp });
  const app = {
    get length() { return storage.length; }, key: (i) => storage.key(i), getItem: (k) => storage.getItem(k),
    setItem: (k, v) => { storage.setItem(k, v); engine.markDirty(k); }, removeItem: (k) => { storage.removeItem(k); engine.markDirty(k); },
  };
  const renomear = (id, name) => app.setItem(ALUNOS, JSON.stringify(ler(storage, ALUNOS).map((x) => (x.id === id ? { ...x, name } : x))));
  return { storage, engine, app, renomear };
}
const nuvem = () => fakeCloud({ docs: { [ALUNOS]: [{ id: "p-joy", name: "Joy" }, { id: "p-ana", name: "Ana" }], [VERSAO_MINIMA_KEY]: { versao: VERSAO_PR33 } } });

/** B já estava aberto com o site do PR 33; A abre o site novo, muda a Joy e envia; só depois B muda a Ana e tenta enviar. */
async function cenario() {
  const cloud = nuvem();
  const b = computador(cloud, { criar: motorPr33, versaoApp: VERSAO_PR33 });
  await b.engine.hydrate();
  const a = computador(cloud);
  await a.engine.hydrate();
  garantirVersaoMinima(a.app); // o que o site novo faz ao abrir
  a.renomear("p-joy", "Joy2");
  await a.engine.flush();
  assert.equal(nomes(cloud.state.docs.get(ALUNOS).value)["p-joy"], "Joy2", "a mudança de A chegou à nuvem");
  b.renomear("p-ana", "Ana2");
  return { cloud, b };
}

test("computador com o motor do PR 33 não guarda o cadastro inteiro, e «Usar esta versão» não apaga a mudança do outro", async () => {
  const { cloud, b } = await cenario();
  await b.engine.flush();
  await b.engine.refresh();
  await b.engine.hydrate();
  // a tela do site novo, lendo o que a aba antiga deixou guardado neste computador
  const novo = computador(cloud, { storage: b.storage });
  for (const item of alteracoesGuardadas(b.storage)) usarAlteracaoGuardada(novo.app, item.id, { confirmado: true, chaveDigitada: item.documento });
  await novo.engine.hydrate();
  await novo.engine.flush();
  assert.equal(nomes(cloud.state.docs.get(ALUNOS).value)["p-joy"], "Joy2", "a mudança de A na Joy continua na nuvem");
});

test("com a versão do site novo na nuvem, a aba na versão 4 para de gravar: nada sobe e a fila dela fica guardada", async () => {
  const { cloud, b } = await cenario();
  const antes = cloud.writes().length;
  await b.engine.flush();
  await b.engine.refresh();
  assert.equal(cloud.writes().length, antes, "a aba antiga não tentou gravar nada na nuvem");
  assert.equal(b.engine.status().state, "outdated", "a aba antiga sabe que está desatualizada");
  assert.ok(ler(b.storage, SYNC_QUEUE_KEY).pending.includes(ALUNOS), "a mudança da Ana continua na fila deste computador");
  assert.equal(nomes(ler(b.storage, ALUNOS))["p-ana"], "Ana2");
});

test("aba antiga que ficou offline: ao voltar, lê a versão mínima ANTES de enviar", async () => {
  const cloud = nuvem();
  const b = computador(cloud, { criar: motorPr33, versaoApp: VERSAO_PR33 });
  await b.engine.hydrate();
  cloud.state.offline = true;
  b.renomear("p-ana", "Ana2");
  await b.engine.flush();
  cloud.state.offline = false;
  const a = computador(cloud);
  await a.engine.hydrate();
  garantirVersaoMinima(a.app);
  a.renomear("p-joy", "Joy2");
  await a.engine.flush();
  const inicio = cloud.state.calls.length;
  await b.engine.flush();
  assert.deepEqual(cloud.state.calls.slice(inicio), [`getDocument:${VERSAO_MINIMA_KEY}`], "só leu a versão mínima; não gravou");
  assert.deepEqual(nomes(cloud.state.docs.get(ALUNOS).value), { "p-joy": "Joy2", "p-ana": "Ana" });
});

// BRECHA CONHECIDA (relatada em docs/ensaio-lacunas/RELATORIO.md, item 0.c): o site antigo não guardava o texto da base.
// Se a aba antiga tinha uma mudança ainda não enviada, ao reabrir já com o site novo a junção por aluno não tem de onde
// partir e o cadastro vai inteiro para «Alterações guardadas». Nada se perde sozinho: a nuvem fica, a mudança fica guardada.
test("aba antiga com mudança não enviada, reaberta no site novo: a nuvem fica intacta e a mudança fica guardada, sem aplicar sozinha", async () => {
  const { cloud, b } = await cenario();
  await b.engine.flush();
  const reaberto = computador(cloud, { storage: b.storage });
  await reaberto.engine.hydrate();
  await reaberto.engine.flush();
  assert.equal(nomes(cloud.state.docs.get(ALUNOS).value)["p-joy"], "Joy2");
  const textos = ler(b.storage, SYNC_QUEUE_KEY).conflicts.filter((c) => c.key === ALUNOS).map((c) => c.localValue);
  assert.equal(textos.length, 1);
  assert.match(textos[0], /Ana2/, "a mudança da Ana está guardada neste computador");
});
