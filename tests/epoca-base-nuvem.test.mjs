// "Base zerada" (item 3 do lote modo-base-real): época da base na nuvem, com o Supabase FALSO em memória (sem rede).
// Cobre: (a) dados antigos + época nova + nuvem sem documentos; (b) navegador novo; (c) mesma época aberta duas vezes;
// (d) depois do zerar, cadastrar sobe e outro navegador baixa; (e) sem época, documento apagado da nuvem é reenviado como hoje;
// (f) duas abas abrindo ao mesmo tempo; (g) versão antiga (simulada) é barrada pelo portão; e as regras de segurança.
import test from "node:test";
import assert from "node:assert/strict";
import {
  createCloudSync, HISTORICO_KEY, SYNC_BASE_KEY, SYNC_QUEUE_KEY, SYNCED_DOCUMENT_KEYS,
} from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { EPOCA_BASE_KEY, EPOCA_VISTA_KEY, avisoBaseZerada, chaveDescartado, ehChaveDescartado } from "../src/funcionalidades/nuvem/epoca-base.mjs";
import { BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { auditLocalStorage } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { VERSAO_DADOS_APP, VERSAO_MINIMA_KEY, garantirVersaoMinima } from "../src/compartilhado/armazenamento/versao-minima.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";
const PLANOS = "terra-planos-ciclo";
const noTimers = { set: () => 0, clear: () => {} };
const motor = (storage, cloud, extra = {}) => {
  const avisos = [];
  const engine = createCloudSync({ storage, remote: cloud.remote, timers: noTimers, notify: (key) => avisos.push(key), ...extra });
  return { engine, avisos };
};
const ana = { id: "p-ana", name: "Ana", role: "practitioner" };
const bia = { id: "p-bia", name: "Bia", role: "practitioner" };
const treino = (id) => ({ id, date: "2026-12-01", completedAt: "2026-12-01T10:00:00.000Z", workoutId: "w1", workoutName: "Treino", letter: "A", studentId: "p-ana", studentName: "Ana" });
const EPOCA = { epoca: "zerada-2026-12-22", zeradoEm: "2026-12-22T15:00:00.000Z" };
/** Navegador com dados antigos, JÁ sincronizado antes (a base do motor conhece os documentos). */
async function navegadorAntigo(cloud) {
  const storage = memoryStorage();
  const { engine } = motor(storage, cloud);
  await engine.hydrate();
  await engine.afterInitialUpload(); // este navegador já fez o envio inicial no passado (uso normal)
  storage.setItem(ALUNOS, JSON.stringify([ana]));
  storage.setItem(PLANOS, JSON.stringify({ "p-ana": { totalCycles: 1, workoutIds: ["w1"], completed: [] } }));
  storage.setItem(HISTORICO_KEY, JSON.stringify({ "p-ana": [treino("h-ana-1")] }));
  engine.markDirty(ALUNOS); engine.markDirty(PLANOS); engine.markDirty(HISTORICO_KEY);
  await engine.flush();
  return storage;
}
/** Como o administrador zera: apaga documentos e histórico da nuvem e grava o marcador (pelo conector, não pelo app). */
function zerar(cloud, epoca = EPOCA) {
  for (const key of [...cloud.state.docs.keys()]) if (key !== VERSAO_MINIMA_KEY) cloud.state.docs.delete(key);
  cloud.state.history.clear();
  cloud.other.setDoc(EPOCA_BASE_KEY, epoca);
  cloud.state.calls.length = 0;
}
const escritas = (cloud) => cloud.writes();
const lerJson = (storage, key) => JSON.parse(storage.getItem(key));

test("(a) dados antigos + época nova + nuvem sem documentos: o navegador fica vazio, a nuvem continua vazia, nada é enviado, e a cópia fica à parte", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  assert.ok(cloud.state.docs.has(ALUNOS), "antes de zerar, a nuvem tinha os dados");
  zerar(cloud);
  const { engine } = motor(storage, cloud);
  const resultado = await engine.hydrate();
  assert.equal(resultado.status, "ok");
  for (const key of [ALUNOS, PLANOS, HISTORICO_KEY]) assert.equal(storage.getItem(key), null, `${key} saiu do navegador`);
  assert.deepEqual(escritas(cloud), [], "nada foi enviado");
  assert.deepEqual([...cloud.state.docs.keys()].filter((k) => k !== EPOCA_BASE_KEY && k !== VERSAO_MINIMA_KEY), [], "a nuvem continua sem dados");
  assert.equal(cloud.state.history.size, 0);
  await engine.flush(); await engine.refresh();
  assert.deepEqual(escritas(cloud), [], "nem depois de atualizar de novo");
  // (a) cópia à parte, (c) época vista, (e) aviso
  const copia = lerJson(storage, chaveDescartado(EPOCA.epoca));
  assert.deepEqual(JSON.parse(copia.documents[ALUNOS]), [ana], "o cadastro antigo está na cópia");
  assert.ok(copia.documents[PLANOS] && copia.documents[HISTORICO_KEY], "plano e histórico também");
  assert.equal(storage.getItem(EPOCA_VISTA_KEY), EPOCA.epoca);
  assert.equal(engine.status().avisoZerado.texto, "A base de dados foi zerada em 22/12/2026. Os dados antigos deste aparelho foram guardados à parte e não voltam para a nuvem.");
  assert.equal(avisoBaseZerada(EPOCA.zeradoEm), engine.status().avisoZerado.texto);
  assert.equal(lerJson(storage, SYNC_QUEUE_KEY).pending.length, 0, "a fila de envio foi esvaziada");
});

test("o aviso fica até o 'Entendi' (volta se a página recarregar antes) e não aparece de novo depois", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const a = motor(storage, cloud);
  await a.engine.hydrate();
  assert.ok(a.engine.status().avisoZerado);
  const recarregou = motor(storage, cloud);
  await recarregou.engine.hydrate();
  assert.ok(recarregou.engine.status().avisoZerado, "ainda não clicou em Entendi: o aviso volta");
  recarregou.engine.reconhecerZerado();
  assert.equal(recarregou.engine.status().avisoZerado, null);
  const depois = motor(storage, cloud);
  await depois.engine.hydrate();
  assert.equal(depois.engine.status().avisoZerado, null, "depois do Entendi não mostra de novo");
});

test("(b) navegador novo (sem dado local) com nuvem zerada: só grava a época vista, SEM aviso e SEM cópia", async () => {
  const cloud = fakeCloud();
  const antigo = await navegadorAntigo(cloud);
  assert.ok(antigo);
  zerar(cloud);
  const novo = memoryStorage();
  const { engine } = motor(novo, cloud);
  const resultado = await engine.hydrate();
  assert.equal(resultado.status, "ok");
  assert.equal(novo.getItem(EPOCA_VISTA_KEY), EPOCA.epoca);
  assert.equal(engine.status().avisoZerado, null);
  assert.equal(novo.getItem(chaveDescartado(EPOCA.epoca)), null);
  assert.deepEqual(escritas(cloud), []);
  assert.equal(engine.status().state, "synced", "não fica preso em 'nuvem vazia': o uso normal está liberado");
});

test("(c) mesma época aberta duas vezes: a segunda não faz nada (não apaga o que já foi cadastrado depois do zerar)", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const a = motor(storage, cloud);
  await a.engine.hydrate();
  storage.setItem(ALUNOS, JSON.stringify([bia]));
  a.engine.markDirty(ALUNOS);
  await a.engine.flush();
  assert.ok(cloud.state.docs.has(ALUNOS), "(d) cadastrar depois do zerar sobe para a nuvem");
  const copiaAntes = storage.getItem(chaveDescartado(EPOCA.epoca));
  const b = motor(storage, cloud);
  await b.engine.hydrate();
  assert.deepEqual(lerJson(storage, ALUNOS), [bia], "o cadastro novo continua");
  assert.equal(storage.getItem(chaveDescartado(EPOCA.epoca)), copiaAntes, "a cópia não foi mexida");
});

test("(d) depois do zerar, cadastrar um aluno sobe e OUTRO navegador o baixa", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const a = motor(storage, cloud);
  await a.engine.hydrate();
  storage.setItem(ALUNOS, JSON.stringify([bia]));
  a.engine.markDirty(ALUNOS);
  await a.engine.flush();
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value, [bia]);
  const outro = memoryStorage();
  const b = motor(outro, cloud);
  assert.equal((await b.engine.hydrate()).status, "ok");
  assert.deepEqual(lerJson(outro, ALUNOS), [bia]);
  assert.equal(outro.getItem(ALUNOS).includes("Ana"), false, "nada do que foi zerado volta");
});

test("(e) SEM época: documento apagado da nuvem continua sendo reenviado como hoje (a proteção não foi enfraquecida)", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  cloud.state.docs.delete(ALUNOS);
  cloud.state.calls.length = 0;
  const { engine } = motor(storage, cloud);
  await engine.hydrate();
  assert.ok(escritas(cloud).includes(`insert:${ALUNOS}`) || cloud.state.docs.has(ALUNOS), "o documento que sumiu volta a ser inserido");
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value, [ana]);
  assert.deepEqual(lerJson(storage, ALUNOS), [ana], "os dados daqui não foram apagados");
  assert.equal(storage.getItem(EPOCA_VISTA_KEY), null);
  assert.equal(engine.status().avisoZerado, null);
});

test("(f) duas abas abrindo ao mesmo tempo com dados antigos: nada sobe e a cópia não perde documento", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const a = motor(storage, cloud), b = motor(storage, cloud); // mesmo localStorage, dois motores
  const [ra, rb] = await Promise.all([a.engine.hydrate(), b.engine.hydrate()]);
  assert.equal(ra.status, "ok");
  assert.equal(rb.status, "ok");
  assert.deepEqual(escritas(cloud), [], "nenhuma das abas enviou algo");
  for (const key of [ALUNOS, PLANOS, HISTORICO_KEY]) assert.equal(storage.getItem(key), null);
  const copia = lerJson(storage, chaveDescartado(EPOCA.epoca));
  assert.deepEqual(JSON.parse(copia.documents[ALUNOS]), [ana], "a segunda aba não sobrescreveu a cópia com um navegador já vazio");
  assert.ok(copia.documents[PLANOS] && copia.documents[HISTORICO_KEY]);
});

test("(g) versão antiga do app (simulada) é barrada pelo portão: com a mínima 3 na nuvem, a 2 não envia nem recebe", async () => {
  // o lote modo-base-real subiu a versão de 2 para 3; lotes seguintes sobem mais (versao-minima.mjs): a 2 continua barrada
  assert.ok(VERSAO_DADOS_APP >= 3, "a versão do formato dos dados é a 3 ou maior");
  const cloud = fakeCloud();
  const novo = memoryStorage();
  assert.equal(garantirVersaoMinima(novo), "gravou", "o app novo grava a versão mínima dele (3 ou maior)");
  assert.deepEqual(lerJson(novo, VERSAO_MINIMA_KEY), { versao: VERSAO_DADOS_APP });
  const { engine: motorNovo } = motor(novo, cloud, { versaoApp: VERSAO_DADOS_APP });
  await motorNovo.hydrate();
  await motorNovo.afterInitialUpload(); // nuvem nova: o primeiro envio já foi confirmado
  novo.setItem(ALUNOS, JSON.stringify([ana]));
  motorNovo.markDirty(VERSAO_MINIMA_KEY); // o app novo grava a versão mínima ao abrir e ela sobe pela fila
  motorNovo.markDirty(ALUNOS);
  await motorNovo.flush();
  assert.deepEqual(cloud.state.docs.get(VERSAO_MINIMA_KEY).value, { versao: VERSAO_DADOS_APP });
  // aba/versão antiga (2) tenta abrir com dados locais
  const velho = memoryStorage({ [ALUNOS]: JSON.stringify([bia]) });
  const { engine: motorVelho } = motor(velho, cloud, { versaoApp: 2 });
  const resultado = await motorVelho.hydrate();
  assert.equal(resultado.status, "outdated");
  cloud.state.calls.length = 0;
  motorVelho.markDirty(ALUNOS);
  await motorVelho.flush();
  assert.deepEqual(escritas(cloud), [], "a versão antiga não enviou nada");
  assert.equal(velho.getItem(ALUNOS), JSON.stringify([bia]), "e não recebeu nada por cima");
});

test("o app NUNCA grava o marcador: nem por gravação local, nem por envio, nem por restauração de backup", async () => {
  assert.ok(SYNCED_DOCUMENT_KEYS.includes(EPOCA_BASE_KEY), "o documento sincroniza (só leitura)");
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  storage.setItem(EPOCA_BASE_KEY, JSON.stringify({ epoca: "inventada-aqui", zeradoEm: "2026-12-30T00:00:00.000Z" }));
  const { engine } = motor(storage, cloud);
  await engine.hydrate();
  engine.markDirty(EPOCA_BASE_KEY);
  await engine.enviarDadosRestaurados();
  await engine.flush();
  assert.equal(cloud.state.docs.has(EPOCA_BASE_KEY), false, "o marcador nunca sobe");
  assert.equal(storage.getItem(EPOCA_BASE_KEY), null, "uma cópia local inventada é descartada: quem manda é a nuvem");
});

test("conferir a época vista local diferente da nuvem em sessão aberta: o envio é suspenso e a carga trata a época antes", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  const { engine } = motor(storage, cloud);
  await engine.hydrate();
  zerar(cloud); // a nuvem é zerada com este navegador aberto
  storage.setItem(ALUNOS, JSON.stringify([ana, bia]));
  engine.markDirty(ALUNOS);
  await engine.flush();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(escritas(cloud), [], "a edição feita depois do zerar não ressuscitou nada");
  assert.equal(storage.getItem(EPOCA_VISTA_KEY), EPOCA.epoca);
  assert.equal(storage.getItem(ALUNOS), null, "o que havia aqui foi guardado à parte");
  const copia = lerJson(storage, chaveDescartado(EPOCA.epoca));
  assert.deepEqual(JSON.parse(copia.documents[ALUNOS]), [ana, bia]);
});

test("treino concluído DEPOIS do zerar: não apaga nada, não envia nada e avisa", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud, { epoca: "zerada-2026-12-22", zeradoEm: "2026-12-01T00:00:00.000Z" }); // o treino do aluno é de 01/12 10:00, depois
  const antes = JSON.stringify(storage.dump());
  const { engine } = motor(storage, cloud);
  const resultado = await engine.hydrate();
  assert.equal(resultado.status, "error");
  assert.deepEqual(escritas(cloud), []);
  const depois = storage.dump();
  for (const key of [ALUNOS, PLANOS, HISTORICO_KEY]) assert.equal(depois[key], JSON.parse(antes)[key], `${key} intacto`);
  assert.equal(storage.getItem(EPOCA_VISTA_KEY), null);
  assert.match(engine.status().notices.join(" "), /depois de a base ser zerada/);
  markDirtyEFlushNaoEnvia: {
    engine.markDirty(ALUNOS);
    await engine.flush();
    assert.deepEqual(escritas(cloud), [], "enquanto bloqueado, nada sobe");
  }
});

test("sem espaço para a cópia: não apaga e não envia", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const original = storage.setItem;
  storage.setItem = (key, value) => { if (key === chaveDescartado(EPOCA.epoca)) throw new Error("QuotaExceeded"); original(key, value); };
  const { engine } = motor(storage, cloud);
  const resultado = await engine.hydrate();
  assert.equal(resultado.status, "error");
  assert.deepEqual(JSON.parse(storage.getItem(ALUNOS)), [ana], "nada foi apagado");
  assert.deepEqual(escritas(cloud), []);
  assert.match(engine.status().notices.join(" "), /Não foi possível guardar uma cópia/);
});

test("conquistas especiais (IndexedDB) vão para a cópia e saem do navegador; não sobem", async () => {
  const cloud = fakeCloud();
  const estado = { definitions: [{ id: "sp-1", name: "Especial" }], grants: [{ id: "g-1", practitionerId: "p-ana" }] };
  const especial = {
    async snapshot() { return { definitions: estado.definitions, grants: estado.grants, images: [], hash: JSON.stringify(estado) }; },
    async apply(novo) { estado.definitions = novo.definitions; estado.grants = novo.grants; },
  };
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const { engine } = motor(storage, cloud, { special: especial });
  assert.equal((await engine.hydrate()).status, "ok");
  assert.deepEqual(estado, { definitions: [], grants: [] });
  assert.deepEqual(lerJson(storage, chaveDescartado(EPOCA.epoca)).special.grants, [{ id: "g-1", practitionerId: "p-ana" }]);
  assert.deepEqual(escritas(cloud), []);
});

test("sem marcador na nuvem nada muda: mesmo navegador com dados e nuvem com dados (carga normal)", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  cloud.state.calls.length = 0;
  const { engine } = motor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "ok");
  assert.deepEqual(lerJson(storage, ALUNOS), [ana]);
  assert.equal(engine.status().avisoZerado, null);
  assert.equal(storage.getItem(EPOCA_VISTA_KEY), null);
});

test("chaves novas: terra-base-zerada-v1 e terra-base-epoca-vista-v1 são 'exclude'; a cópia terra-descartado-<época>-v1 não bloqueia o backup", () => {
  assert.equal(BACKUP_STORAGE_CATALOGO[EPOCA_BASE_KEY], "exclude");
  assert.equal(BACKUP_STORAGE_CATALOGO[EPOCA_VISTA_KEY], "exclude");
  assert.equal(ehChaveDescartado(chaveDescartado("Zerada 2026/12/22!")), true);
  assert.equal(ehChaveDescartado("terra-outra-coisa-v1"), false);
  const storage = memoryStorage({ [chaveDescartado(EPOCA.epoca)]: "{}", [EPOCA_BASE_KEY]: "{}", [EPOCA_VISTA_KEY]: "\"x\"" });
  assert.doesNotThrow(() => auditLocalStorage(storage));
  assert.throws(() => auditLocalStorage(memoryStorage({ "terra-chave-nao-classificada-v1": "1" })));
});

test("a base do motor guarda initialUploadDone depois do zerar (senão a nuvem vazia travaria no 'envio inicial')", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const { engine } = motor(storage, cloud);
  await engine.hydrate();
  assert.equal(lerJson(storage, SYNC_BASE_KEY).initialUploadDone, true);
});

test("(h) edições que estavam na fila de envio (offline, antes do zerar) ficam só na cópia: a fila é esvaziada e nada sobe", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  const { engine: sessao } = motor(storage, cloud);
  await sessao.hydrate();
  cloud.state.offline = true;
  storage.setItem(ALUNOS, JSON.stringify([ana, bia])); // cadastro feito sem internet
  sessao.markDirty(ALUNOS);
  await sessao.flush();
  cloud.state.offline = false;
  assert.ok(lerJson(storage, SYNC_QUEUE_KEY).pending.includes(ALUNOS), "a edição está esperando na fila");
  zerar(cloud);
  const { engine } = motor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "ok");
  assert.deepEqual(lerJson(storage, SYNC_QUEUE_KEY).pending, [], "a fila pendente foi esvaziada");
  assert.deepEqual(JSON.parse(lerJson(storage, chaveDescartado(EPOCA.epoca)).documents[ALUNOS]), [ana, bia], "o cadastro offline está na cópia");
  assert.ok(lerJson(storage, chaveDescartado(EPOCA.epoca)).pendingKeys.includes(ALUNOS), "a cópia registra o que estava na fila");
  await engine.flush(); await engine.refresh();
  assert.deepEqual(escritas(cloud), []);
});

test("o app não consegue trocar o marcador na nuvem nem gravando-o localmente depois da carga", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const { engine } = motor(storage, cloud);
  await engine.hydrate();
  const versaoAntes = cloud.state.docs.get(EPOCA_BASE_KEY).version;
  storage.setItem(EPOCA_BASE_KEY, JSON.stringify({ epoca: "outra-epoca", zeradoEm: "2026-12-31T00:00:00.000Z" })); // um código do app gravando o marcador
  engine.markDirty(EPOCA_BASE_KEY);
  await engine.flush();
  assert.deepEqual(cloud.state.docs.get(EPOCA_BASE_KEY).value, EPOCA, "o marcador da nuvem não mudou");
  assert.equal(cloud.state.docs.get(EPOCA_BASE_KEY).version, versaoAntes);
  assert.deepEqual(escritas(cloud).filter((c) => c.includes(EPOCA_BASE_KEY)), []);
});

test("revisão 1.1: gravação feita DURANTE o tratamento (espera das conquistas especiais) também vai para a cópia antes de ser apagada", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  const estado = { definitions: [{ id: "sp-1" }], grants: [] };
  const especial = {
    async snapshot() { return { definitions: estado.definitions, grants: estado.grants, images: [{ path: "a.png", base64: "QUJD" }], hash: "h" }; },
    async apply(novo) { storage.setItem(ALUNOS, JSON.stringify([ana, bia])); estado.definitions = novo.definitions; }, // a tela grava no meio
  };
  const { engine } = motor(storage, cloud, { special: especial });
  assert.equal((await engine.hydrate()).status, "ok");
  const copia = lerJson(storage, chaveDescartado(EPOCA.epoca));
  assert.deepEqual(JSON.parse(copia.documents[ALUNOS]), [ana, bia], "o valor gravado durante a espera está na cópia");
  assert.deepEqual(copia.special.images, [{ path: "a.png", base64: "QUJD" }], "as imagens das conquistas especiais ficam na cópia");
  assert.equal(storage.getItem(ALUNOS), null);
});

test("revisão 1.3: nova tentativa depois de bloqueio copia o valor ATUAL e não perde o anterior", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  zerar(cloud);
  let falha = true;
  const especial = { async snapshot() { return { definitions: [{ id: "x" }], grants: [], images: [], hash: "h" }; }, async apply() { if (falha) throw new Error("IndexedDB fora"); } };
  const a = motor(storage, cloud, { special: especial });
  assert.equal((await a.engine.hydrate()).status, "error");
  storage.setItem(ALUNOS, JSON.stringify([ana, bia])); // o usuário continua editando
  falha = false;
  const b = motor(storage, cloud, { special: especial });
  assert.equal((await b.engine.hydrate()).status, "ok");
  const copia = lerJson(storage, chaveDescartado(EPOCA.epoca));
  assert.deepEqual(JSON.parse(copia.documents[ALUNOS]), [ana, bia]);
  assert.deepEqual(copia.earlier[ALUNOS].map((t) => JSON.parse(t)), [[ana]], "o valor da primeira tentativa continua guardado");
});

test("revisão 2.2: marcador ilegível na nuvem NÃO cai no comportamento antigo: nada é apagado nem enviado", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  cloud.state.docs.delete(ALUNOS);
  cloud.other.setDoc(EPOCA_BASE_KEY, "texto solto sem época");
  cloud.state.calls.length = 0;
  const { engine } = motor(storage, cloud);
  assert.equal((await engine.hydrate()).status, "error");
  assert.deepEqual(escritas(cloud), []);
  assert.deepEqual(lerJson(storage, ALUNOS), [ana]);
});

test("revisão 2.1: duas abas — a aba antiga, depois de a outra tratar a época, não reenvia o estado antigo", async () => {
  const cloud = fakeCloud();
  const storage = await navegadorAntigo(cloud);
  const velha = motor(storage, cloud);
  await velha.engine.hydrate(); // aba B aberta antes do zerar
  zerar(cloud);
  const nova = motor(storage, cloud);
  await nova.engine.hydrate(); // aba A trata a época e grava a época vista compartilhada
  storage.setItem(ALUNOS, JSON.stringify([ana])); // a aba B regrava o estado antigo da memória
  velha.engine.markDirty(ALUNOS);
  await velha.engine.flush();
  assert.deepEqual(escritas(cloud), [], "a aba antiga não ressuscitou nada");
});
