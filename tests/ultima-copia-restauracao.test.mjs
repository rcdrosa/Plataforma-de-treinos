// F9(a) (segundo lote regras-ricardo-lgpd): «Iniciar restauração segura» baixa uma cópia de segurança dos dados
// atuais, mas a linha «Última cópia» não mudava. Agora a cópia de segurança conta como cópia gerada, e a data
// continua lá depois que a restauração termina (a chave é "exclude": não vem no arquivo restaurado).
import test from "node:test";
import assert from "node:assert/strict";
import { generateEncryptedBackup } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { RESTORATION_CONFIRMATION_PHRASE, createMemoryActiveStore, createMemoryRecoveryStore, executeBackupRestoration, prepareBackupRestoration } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { lerUltimaCopia, registrarCopiaGerada, situacaoUltimaCopia } from "../src/funcionalidades/backup/ultima-copia.mjs";
import { memoryStorage } from "./helpers/fake-cloud.mjs";

const password = "senha ficticia do teste 2026", noDatabase = { databases: async () => [] };
const aluno = { id: "practitioner-ana", name: "Ana", role: "practitioner", pin: "1234", active: true };

test("a cópia de segurança da restauração atualiza «Última cópia» e a data sobrevive à restauração", async () => {
  let serial = 0; const uuid = () => `op-copia-${++serial}`;
  const antes = () => new Date("2026-11-01T12:00:00.000Z"), agora = () => new Date("2026-12-17T12:00:00.000Z");
  const gerado = await generateEncryptedBackup({ storage: memoryStorage({ "terra-alunos": JSON.stringify([aluno]) }), indexedDB: noDatabase, password, now: antes, randomUUID: uuid });
  const file = { name: gerado.fileName, size: gerado.blob.size, text: () => gerado.blob.text() };

  const local = memoryStorage({ "terra-alunos": JSON.stringify([{ ...aluno, name: "Ana Atual" }]) });
  assert.equal(lerUltimaCopia(local), null, "nenhuma cópia antes");
  const prepared = await prepareBackupRestoration({ file, password, storage: local, indexedDB: noDatabase, now: agora, randomUUID: uuid, tabs: { assertExclusive: async () => {} } });
  registrarCopiaGerada(local, prepared.safety); // o mesmo que a tela faz ao baixar a cópia de segurança
  assert.equal(lerUltimaCopia(local), "2026-12-17T12:00:00.000Z");
  assert.equal(situacaoUltimaCopia(lerUltimaCopia(local), agora()).texto, "Última cópia: hoje");

  const outcome = await executeBackupRestoration(prepared, { safetySaved: true, replaceAll: true, phrase: RESTORATION_CONFIRMATION_PHRASE }, { storage: local, indexedDB: noDatabase, recoveryStore: createMemoryRecoveryStore(), activeStore: createMemoryActiveStore(), now: agora, randomUUID: uuid, tabs: { assertExclusive: async () => {} } });
  assert.equal(outcome.status, "committed");
  assert.equal(JSON.parse(local.getItem("terra-alunos"))[0].name, "Ana", "restaurou");
  assert.equal(lerUltimaCopia(local), "2026-12-17T12:00:00.000Z", "a data da cópia de segurança continua depois de restaurar");
});

test("resultado sem data válida registra a hora atual (como antes); resultado vazio não grava", () => {
  const s = memoryStorage({});
  registrarCopiaGerada(s, null);
  assert.equal(lerUltimaCopia(s), null);
  registrarCopiaGerada(s, { payloadSummary: { createdAt: "não é data" } }, new Date("2026-12-17T08:00:00.000Z"));
  assert.equal(lerUltimaCopia(s), "2026-12-17T08:00:00.000Z");
});
