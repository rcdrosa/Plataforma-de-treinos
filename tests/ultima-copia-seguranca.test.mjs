// C17 (regra do Ricardo): a tela de Segurança dos dados mostra "Última cópia: há N dias" e avisa quando passa de
// 30 dias. A data fica só neste navegador (chave "exclude": não entra no backup nem sobe para a nuvem; o backup
// continua com 28 documentos). A restauração pede uma frase digitada.
import test from "node:test";
import assert from "node:assert/strict";
import { BACKUP_INCLUDED_KEYS, BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { generateEncryptedBackup } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { verifyBackupFile } from "../src/funcionalidades/backup/verificacao-backup.mjs";
import { RESTORATION_CONFIRMATION_PHRASE, restorationConfirmationsValid } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { DIAS_PARA_AVISO_COPIA, lerUltimaCopia, registrarUltimaCopia, situacaoUltimaCopia, ULTIMA_COPIA_KEY } from "../src/funcionalidades/backup/ultima-copia.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { memoryStorage } from "./helpers/fake-cloud.mjs";

const agora = new Date("2026-12-17T12:00:00.000Z");
const diasAtras = (dias) => new Date(agora.getTime() - dias * 86_400_000).toISOString();

test("linha da última cópia: nenhuma, hoje, 1 dia, N dias; aviso só depois de 30 dias", () => {
  assert.equal(DIAS_PARA_AVISO_COPIA, 30);
  assert.deepEqual(situacaoUltimaCopia(null, agora), { dias: null, texto: "Nenhuma cópia registrada neste computador.", atrasada: false });
  assert.deepEqual(situacaoUltimaCopia(diasAtras(0.2), agora), { dias: 0, texto: "Última cópia: hoje", atrasada: false });
  assert.deepEqual(situacaoUltimaCopia(diasAtras(1), agora), { dias: 1, texto: "Última cópia: há 1 dia", atrasada: false });
  assert.deepEqual(situacaoUltimaCopia(diasAtras(12), agora), { dias: 12, texto: "Última cópia: há 12 dias", atrasada: false });
  assert.equal(situacaoUltimaCopia(diasAtras(30), agora).atrasada, false);
  assert.equal(situacaoUltimaCopia(diasAtras(31), agora).atrasada, true);
  // relógio do computador atrasado: data no futuro conta como hoje
  assert.equal(situacaoUltimaCopia(diasAtras(-3), agora).dias, 0);
  assert.equal(situacaoUltimaCopia("não é data", agora).dias, null);
});

test("a data da última cópia é guardada e lida pelo storage recebido (sem tocar no navegador)", () => {
  const armadilha = armarNavegador();
  try {
    const storage = memoryStorage();
    assert.equal(lerUltimaCopia(storage), null);
    registrarUltimaCopia(storage, new Date(diasAtras(5)));
    assert.equal(lerUltimaCopia(storage), diasAtras(5));
    assert.equal(situacaoUltimaCopia(lerUltimaCopia(storage), agora).dias, 5);
    storage.setItem(ULTIMA_COPIA_KEY, "{quebrado");
    assert.equal(lerUltimaCopia(storage), null, "conteúdo estragado não derruba a tela");
    storage.setItem(ULTIMA_COPIA_KEY, JSON.stringify({ version: 1, geradaEm: "ontem" }));
    assert.equal(lerUltimaCopia(storage), null);
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});

test("a chave da data é só deste navegador: classificada como exclude, fora do backup; o backup continua com 28 chaves", async () => {
  assert.equal(BACKUP_STORAGE_CATALOGO[ULTIMA_COPIA_KEY], "exclude");
  assert.equal(BACKUP_INCLUDED_KEYS.length, 28);
  const storage = memoryStorage({ "terra-alunos": JSON.stringify([{ id: "p-ana", name: "Ana" }]) });
  registrarUltimaCopia(storage, agora);
  const gerado = await generateEncryptedBackup({ storage, indexedDB: { databases: async () => [] }, password: "senha ficticia segura 42", now: () => agora, randomUUID: () => "copia-1" });
  const resumo = await verifyBackupFile({ file: { name: gerado.fileName, size: gerado.blob.size, text: () => gerado.blob.text() }, password: "senha ficticia segura 42" });
  assert.equal(resumo.localStorageDocuments, 1, "só terra-alunos entrou; a data da cópia não");
});

test("restauração pede a frase digitada exata (restaurar dados)", () => {
  assert.equal(RESTORATION_CONFIRMATION_PHRASE, "restaurar dados");
  const ok = { safetySaved: true, replaceAll: true, phrase: "restaurar dados" };
  assert.equal(restorationConfirmationsValid(ok), true);
  for (const phrase of ["", "RESTAURAR RPG TERRA", "Restaurar dados", " restaurar dados", "restaurar"]) assert.equal(restorationConfirmationsValid({ ...ok, phrase }), false, phrase);
});
