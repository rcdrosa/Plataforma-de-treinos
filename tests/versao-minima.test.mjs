// F2 (segundo lote regras-ricardo-lgpd): "versão mínima" do site, contra aba/versão antiga gravando por cima.
// O app grava, num documento que sincroniza (terra-versao-minima-v1), a versão do esquema de dados que ele usa.
// Um app que encontra uma versão mínima MAIOR que a dele não grava nada (nem no navegador, nem na nuvem) e
// mostra "Esta versão do site está desatualizada. Feche e abra de novo.". Versões simuladas: app 2 contra nuvem 3.
import test from "node:test";
import assert from "node:assert/strict";
import {
  VERSAO_MINIMA_KEY, VERSAO_DADOS_APP, versaoExigida, exigeVersaoMaior, garantirVersaoMinima,
  versaoDesatualizadaAgora, marcarVersaoDesatualizada, assinarVersaoDesatualizada, esquecerVersaoDesatualizadaParaTeste,
  conferirVersaoMinimaGuardada,
} from "../src/compartilhado/armazenamento/versao-minima.mjs";
import { createCloudSync, SYNCED_DOCUMENT_KEYS } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { BACKUP_INCLUDED_KEYS, BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";
const noTimers = { set: () => 0, clear: () => {} };
const motor = (storage, cloud, versaoApp) => createCloudSync({ storage, remote: cloud.remote, timers: noTimers, versaoApp });
const ana = [{ id: "practitioner-ana", name: "Ana" }];

test("a versão mínima é lida do texto guardado; texto ausente, inválido ou estranho vale 0", () => {
  assert.equal(versaoExigida(null), 0);
  assert.equal(versaoExigida("isto não é JSON"), 0);
  assert.equal(versaoExigida(JSON.stringify({ versao: "3" })), 0);
  assert.equal(versaoExigida(JSON.stringify({ versao: 3 })), 3);
  assert.equal(exigeVersaoMaior(JSON.stringify({ versao: 3 }), 2), true);
  assert.equal(exigeVersaoMaior(JSON.stringify({ versao: 2 }), 2), false);
  assert.equal(exigeVersaoMaior(null, 2), false);
  assert.ok(Number.isInteger(VERSAO_DADOS_APP) && VERSAO_DADOS_APP >= 2, "a versão deste lote é a 2 (dados por id do aluno)");
});

test("a chave sincroniza, mas fica fora do backup (as 28 chaves do backup não mudam)", () => {
  assert.ok(SYNCED_DOCUMENT_KEYS.includes(VERSAO_MINIMA_KEY));
  assert.equal(BACKUP_STORAGE_CATALOGO[VERSAO_MINIMA_KEY], "exclude");
  assert.equal(BACKUP_INCLUDED_KEYS.includes(VERSAO_MINIMA_KEY), false);
  assert.equal(BACKUP_INCLUDED_KEYS.length, 28);
});

test("o app novo grava a versão mínima ao abrir; nunca baixa um número maior; com número maior, avisa e não grava", () => {
  esquecerVersaoDesatualizadaParaTeste();
  const vazio = memoryStorage();
  assert.equal(garantirVersaoMinima(vazio, 2), "gravou");
  assert.deepEqual(JSON.parse(vazio.getItem(VERSAO_MINIMA_KEY)), { versao: 2 });
  const antigo = memoryStorage({ [VERSAO_MINIMA_KEY]: JSON.stringify({ versao: 1 }) });
  assert.equal(garantirVersaoMinima(antigo, 2), "gravou");
  assert.deepEqual(JSON.parse(antigo.getItem(VERSAO_MINIMA_KEY)), { versao: 2 });
  const igual = memoryStorage({ [VERSAO_MINIMA_KEY]: JSON.stringify({ versao: 2 }) });
  const textoAntes = igual.getItem(VERSAO_MINIMA_KEY);
  assert.equal(garantirVersaoMinima(igual, 2), "ok");
  assert.equal(igual.getItem(VERSAO_MINIMA_KEY), textoAntes, "mesmo número: nada é regravado (não gera envio à nuvem)");
  assert.equal(versaoDesatualizadaAgora(), false);
  const novo = memoryStorage({ [VERSAO_MINIMA_KEY]: JSON.stringify({ versao: 3 }) });
  const avisos = [];
  const desligar = assinarVersaoDesatualizada(() => avisos.push(versaoDesatualizadaAgora()));
  assert.equal(garantirVersaoMinima(novo, 2), "desatualizada");
  assert.deepEqual(JSON.parse(novo.getItem(VERSAO_MINIMA_KEY)), { versao: 3 }, "o app velho não baixa o número");
  assert.equal(versaoDesatualizadaAgora(), true);
  assert.deepEqual(avisos, [true], "a tela é avisada uma vez");
  desligar();
  esquecerVersaoDesatualizadaParaTeste();
});

test("appStorage desatualizado não grava nada no navegador", async () => {
  esquecerVersaoDesatualizadaParaTeste();
  const local = memoryStorage({ [ALUNOS]: JSON.stringify(ana) });
  globalThis.window = { localStorage: local };
  try {
    const { appStorage } = await import("../src/compartilhado/armazenamento/app-storage.ts");
    appStorage.setItem("terra-registro-frequencia", "{}");
    assert.equal(local.getItem("terra-registro-frequencia"), "{}", "versão em dia: grava normalmente");
    marcarVersaoDesatualizada();
    appStorage.setItem(ALUNOS, "[]");
    appStorage.removeItem("terra-registro-frequencia");
    assert.equal(local.getItem(ALUNOS), JSON.stringify(ana), "desatualizado: a gravação não acontece");
    assert.equal(local.getItem("terra-registro-frequencia"), "{}", "desatualizado: a remoção não acontece");
  } finally {
    delete globalThis.window;
    esquecerVersaoDesatualizadaParaTeste();
  }
});

test("nuvem exige versão 3, app é a 2: a carga para, nada sobe e o estado é 'outdated'", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana, [VERSAO_MINIMA_KEY]: { versao: 3 } } });
  // este computador tinha uma alteração na fila (feita antes de a versão nova ser publicada)
  const storage = memoryStorage({ [ALUNOS]: JSON.stringify([{ id: "practitioner-ana", name: "Ana Velha" }]) });
  const engine = motor(storage, cloud, 2);
  const resultado = await engine.hydrate();
  assert.equal(resultado.status, "outdated");
  assert.equal(engine.status().state, "outdated");
  engine.markDirty(ALUNOS);
  await engine.flush();
  await engine.refresh();
  assert.deepEqual(cloud.writes(), [], "nada daqui chega à nuvem");
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value, ana);
});

test("app 2 aberto; outro computador publica a versão 3: o próximo envio não acontece", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana, [VERSAO_MINIMA_KEY]: { versao: 2 } } });
  const storage = memoryStorage();
  const engine = motor(storage, cloud, 2);
  assert.equal((await engine.hydrate()).status, "ok");
  storage.setItem(ALUNOS, JSON.stringify([...ana, { id: "practitioner-bia", name: "Bia" }]));
  engine.markDirty(ALUNOS);
  await engine.flush();
  assert.equal(cloud.state.docs.get(ALUNOS).value.length, 2, "versão em dia: envia normalmente");
  cloud.other.setDoc(VERSAO_MINIMA_KEY, { versao: 3 });
  storage.setItem(ALUNOS, "[]");
  engine.markDirty(ALUNOS);
  await engine.flush();
  assert.equal(engine.status().state, "outdated");
  assert.equal(cloud.state.docs.get(ALUNOS).value.length, 2, "o envio do app velho não aconteceu");
  // e a atualização periódica também não envia nem recebe mais
  const escritasAntes = cloud.writes().length;
  await engine.refresh();
  assert.equal(cloud.writes().length, escritasAntes);
});

test("app 2 aberto; a versão 3 chega pela atualização periódica: o motor para", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana, [VERSAO_MINIMA_KEY]: { versao: 2 } } });
  const storage = memoryStorage();
  const engine = motor(storage, cloud, 2);
  await engine.hydrate();
  cloud.other.setDoc(VERSAO_MINIMA_KEY, { versao: 3 });
  await engine.refresh();
  assert.equal(engine.status().state, "outdated");
});

test("versões iguais (ou nuvem sem o documento): o app abre e a versão mínima que ele grava sobe para a nuvem", async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: ana } });
  const storage = memoryStorage();
  const engine = motor(storage, cloud, 2);
  assert.equal((await engine.hydrate()).status, "ok");
  assert.equal(garantirVersaoMinima(storage, 2), "gravou");
  engine.markDirty(VERSAO_MINIMA_KEY);
  await engine.flush();
  assert.deepEqual(cloud.state.docs.get(VERSAO_MINIMA_KEY).value, { versao: 2 });
  assert.equal(engine.status().state, "synced");
});

// Revisão cega do segundo lote: com a nuvem ligada, "Abrir com os dados deste computador" (nuvem lenta) abria o
// app antes de qualquer conferência. O portão agora confere a versão guardada neste navegador logo no primeiro
// desenho, com ou sem nuvem, SEM gravar (com nuvem, quem grava é o cliente, depois da carga).
test("conferência sem gravar: versão guardada maior marca desatualizado; igual, menor ou ausente não mexe em nada", () => {
  for (const [guardado, esperado] of [[JSON.stringify({ versao: 3 }), "desatualizada"], [JSON.stringify({ versao: 2 }), "ok"], [JSON.stringify({ versao: 1 }), "ok"], [null, "ok"]]) {
    esquecerVersaoDesatualizadaParaTeste();
    const s = memoryStorage(guardado === null ? {} : { [VERSAO_MINIMA_KEY]: guardado });
    const antes = s.dump();
    assert.equal(conferirVersaoMinimaGuardada(s, 2), esperado, String(guardado));
    assert.equal(versaoDesatualizadaAgora(), esperado === "desatualizada");
    assert.deepEqual(s.dump(), antes, "não grava nada");
  }
  esquecerVersaoDesatualizadaParaTeste();
});
