// C9 (regra do Ricardo): o × do aviso de conquista adia o aviso para o PRÓXIMO TREINO, e o adiamento persiste
// (antes ele voltava ao recarregar a página). O adiamento fica no próprio documento das notificações
// (terra-conquistas-notificacoes-v1, que já sincroniza e entra no backup): nenhuma chave nova.
import test from "node:test";
import assert from "node:assert/strict";
import {
  NOTIFICACAO_CONQUISTA_STORAGE_KEY, adiarNotificacoesConquista, acknowledgeNotificacoesConquista, initializeNotificacaoConquistaBaseline,
  readPendingNotificacoesConquista, reconcileNotificacoesConquista, retomarNotificacoesAdiadas,
} from "../src/funcionalidades/gamificacao/notificacoes-conquista.mjs";
import { INITIAL_CATALOGO_CONQUISTAS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { TEST_PERFIL_IDS } from "../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import { BACKUP_INCLUDED_KEYS, BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const perfil = { id: TEST_PERFIL_IDS.initial, name: "Teste Inicial", isTestData: true };
const memory = (initialValues = {}) => { const values = new Map(Object.entries(initialValues)); return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), value: (key) => values.get(key) ?? null }; };
const definition = INITIAL_CATALOGO_CONQUISTAS.definitions.find((item) => Array.isArray(item.milestones) && item.milestones.length);
const item = { id: `achievement-candidate-v1:${perfil.id}:${definition.id}:${definition.milestones[0].id}:first`, definitionId: definition.id, targetId: definition.milestones[0].id, targetType: "milestone", evaluator: "continuous", unit: definition.storageUnit, requiredValue: definition.milestones[0].value, earnedAt: "2026-09-01", source: { historyEntryId: "history-first" }, structuralVersion: definition.structuralVersion || 1, state: "earned" };
const inventario = (items) => ({ schemaVersion: 1, practitionerId: perfil.id, items, firstEarnedAt: items[0]?.earnedAt || null });
const now = () => "2026-09-01T13:00:00.000Z";
const depois = () => "2026-09-02T09:00:00.000Z";

function comUmAvisoPendente() {
  const storage = memory();
  initializeNotificacaoConquistaBaseline({ storage, profile: perfil, inventory: inventario([]), now });
  const pendentes = reconcileNotificacoesConquista({ storage, profile: perfil, inventory: inventario([item]), now }).pending;
  assert.equal(pendentes.length, 1);
  return { storage, eventIds: pendentes.map((evento) => evento.eventId) };
}
const recarregar = (storage) => memory({ [NOTIFICACAO_CONQUISTA_STORAGE_KEY]: storage.value(NOTIFICACAO_CONQUISTA_STORAGE_KEY) });

test("× adia: depois de recarregar a página o aviso NÃO volta (o evento continua pendente, sem confirmação)", () => {
  const { storage, eventIds } = comUmAvisoPendente();
  const armadilha = armarNavegador();
  let adiado;
  try { adiado = adiarNotificacoesConquista({ storage, profile: perfil, eventIds, now: depois }); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.equal(adiado.deferred, 1);
  const recarregado = recarregar(storage);
  assert.equal(reconcileNotificacoesConquista({ storage: recarregado, profile: perfil, inventory: inventario([item]), now: depois }).pending.length, 0);
  assert.equal(readPendingNotificacoesConquista({ storage: recarregado, profile: perfil }).pending.length, 0);
  const evento = JSON.parse(recarregado.value(NOTIFICACAO_CONQUISTA_STORAGE_KEY)).profiles[0].events[0];
  assert.equal(evento.state, "pending", "adiar não é confirmar");
  assert.equal(evento.deferredAt, depois());
});

test("no próximo treino o aviso adiado volta", () => {
  const { storage, eventIds } = comUmAvisoPendente();
  adiarNotificacoesConquista({ storage, profile: perfil, eventIds, now: depois });
  const recarregado = recarregar(storage);
  const retomado = retomarNotificacoesAdiadas({ storage: recarregado, profile: perfil });
  assert.equal(retomado.resumed, 1);
  const pendentes = reconcileNotificacoesConquista({ storage: recarregado, profile: perfil, inventory: inventario([item]), now: depois }).pending;
  assert.deepEqual(pendentes.map((evento) => evento.eventId), eventIds);
  assert.equal(pendentes[0].deferredAt, undefined);
  // confirmar depois funciona como sempre
  assert.equal(acknowledgeNotificacoesConquista({ storage: recarregado, profile: perfil, eventIds, now: depois }).acknowledged, 1);
});

test("documento antigo (sem adiamento) e adiamento inválido continuam legíveis; nada de chave nova", () => {
  const { storage } = comUmAvisoPendente();
  const documento = JSON.parse(storage.value(NOTIFICACAO_CONQUISTA_STORAGE_KEY));
  documento.profiles[0].events[0].deferredAt = "não é data";
  const estranho = memory({ [NOTIFICACAO_CONQUISTA_STORAGE_KEY]: JSON.stringify(documento) });
  const lido = readPendingNotificacoesConquista({ storage: estranho, profile: perfil });
  assert.equal(lido.compatible, true);
  assert.equal(lido.pending.length, 1, "adiamento inválido é ignorado: o aviso aparece");
  assert.equal(BACKUP_STORAGE_CATALOGO[NOTIFICACAO_CONQUISTA_STORAGE_KEY], "include");
  assert.equal(BACKUP_INCLUDED_KEYS.length, 28, "o backup continua com as mesmas 28 chaves");
});

test("adiar e retomar recusam perfil sem permissão e não gravam nada", () => {
  const storage = memory();
  const real = { id: "practitioner-ana", name: "Ana", isTestData: false };
  assert.equal(adiarNotificacoesConquista({ storage, profile: real, eventIds: ["x"], now }).authorized, false);
  assert.equal(retomarNotificacoesAdiadas({ storage, profile: real }).authorized, false);
  assert.equal(storage.value(NOTIFICACAO_CONQUISTA_STORAGE_KEY), null);
});
