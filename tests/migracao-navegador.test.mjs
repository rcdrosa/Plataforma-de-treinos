import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createBackupPayload, canonicalStringify, sha256Hex } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { decryptValidatedEnvelope, parseAndValidateEnvelope } from "../src/funcionalidades/backup/verificacao-backup.mjs";
import { lerPacoteLegado, verificarIntegridadeLegado } from "../src/funcionalidades/backup/backup-legado.mjs";
import { createMemoryActiveStore, createMemoryRecoveryStore, recoverPendingRestoration } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { documentosComNomesNovos, planImport } from "../src/funcionalidades/nuvem/importacao-nuvem.mjs";
import { MARCA_MIGRACAO, chaveNova } from "../src/compartilhado/armazenamento/mapa-legado.mjs";
import { migracaoConcluida, migrarNavegador } from "../src/compartilhado/armazenamento/migracao-navegador.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

// Backup de demonstração gerado pelo app ANTIGO (Etapa 0), sem dado real.
const BACKUP_ANTIGO = new URL("../docs/renomeacao/backup-antigo-demo.rpgterra", import.meta.url);
const SENHA_DEMO = "senha-teste-demo-2026";
const noDatabase = { databases: async () => [] };

function memory(initial = {}, { falharNaGravacao = 0 } = {}) {
  const data = new Map(Object.entries(initial)), gravacoes = [];
  return {
    gravacoes,
    get length() { return data.size; },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem(key, value) {
      if (falharNaGravacao && gravacoes.length + 1 === falharNaGravacao) throw new Error("QuotaExceededError (simulado)");
      gravacoes.push(key);
      data.set(key, String(value));
    },
    removeItem: (key) => data.delete(key),
    snapshot: () => Object.fromEntries(data),
  };
}

/** Pacote antigo exatamente como o app antigo gravou (nomes rpg-terra-*), decifrado sem converter. */
async function pacoteAntigo() {
  const parsed = parseAndValidateEnvelope(await readFile(BACKUP_ANTIGO, "utf8"));
  assert.equal(parsed.envelope.format, "rpg-terra-encrypted-backup");
  return decryptValidatedEnvelope(parsed, SENHA_DEMO);
}
const documentosAntigos = (pacote) => Object.fromEntries(pacote.localStorage.documents.map((item) => [item.key, item.value]));

test("migração do navegador: copia cada chave antiga para a nova, não apaga nada e grava a marca por último", async () => {
  const antigos = documentosAntigos(await pacoteAntigo());
  assert.equal(Object.keys(antigos).length, 19);
  assert.ok(Object.keys(antigos).every((chave) => chave.startsWith("rpg-terra-")));
  const storage = memory({ ...antigos, "outro-app": "intacto" });
  const resultado = await migrarNavegador({ storage, indexedDB: noDatabase });
  assert.equal(resultado.status, "migrado");
  assert.equal(resultado.copiadas.length, 19);
  for (const [antiga, valor] of Object.entries(antigos)) {
    assert.equal(storage.getItem(antiga), valor, `${antiga} continua no navegador, idêntica`);
    assert.equal(storage.getItem(chaveNova(antiga)), valor, `${chaveNova(antiga)} recebeu o mesmo texto`);
  }
  assert.equal(storage.getItem("outro-app"), "intacto");
  assert.equal(storage.gravacoes.at(-1), MARCA_MIGRACAO, "a marca é a última gravação");
  assert.equal(storage.gravacoes.filter((chave) => chave.startsWith("rpg-terra-")).length, 0, "nenhuma gravação em chave antiga");
  const json = (chave) => JSON.parse(storage.getItem(chave));
  assert.equal(json("terra-alunos").length, 8);
  assert.equal(json("terra-biblioteca-treinos").length, 6);
  assert.equal(Object.values(json("terra-historico-treinos")).flat().length, 8);
  // segunda abertura: nada a fazer, nada gravado
  const antes = storage.gravacoes.length;
  assert.deepEqual(await migrarNavegador({ storage, indexedDB: noDatabase }), { status: "ja-migrado", copiadas: [] });
  assert.equal(storage.gravacoes.length, antes);
});

test("migração interrompida (sem espaço) não grava a marca, mantém as antigas e é refeita por inteiro na próxima abertura", async () => {
  const antigos = documentosAntigos(await pacoteAntigo());
  const quebrado = memory(antigos, { falharNaGravacao: 6 });
  await assert.rejects(() => migrarNavegador({ storage: quebrado, indexedDB: noDatabase }), /QuotaExceeded/);
  assert.equal(migracaoConcluida(quebrado), false, "sem a marca, nenhuma chave nova pela metade vale");
  for (const [antiga, valor] of Object.entries(antigos)) assert.equal(quebrado.getItem(antiga), valor);
  const parcial = quebrado.snapshot();
  assert.ok(Object.keys(parcial).some((chave) => chave.startsWith("terra-")), "houve cópia parcial");
  // uma cópia parcial adulterada é corrigida a partir da antiga
  parcial["terra-alunos"] = '["parcial"]';
  const storage = memory(parcial);
  assert.equal((await migrarNavegador({ storage, indexedDB: noDatabase })).status, "migrado");
  for (const [antiga, valor] of Object.entries(antigos)) assert.equal(storage.getItem(chaveNova(antiga)), valor);
  assert.equal(storage.gravacoes.at(-1), MARCA_MIGRACAO);
});

test("depois da migração o backup sai só com os nomes novos e as mesmas contagens", async () => {
  const antigos = documentosAntigos(await pacoteAntigo());
  const storage = memory(antigos);
  await migrarNavegador({ storage, indexedDB: noDatabase });
  const payload = await createBackupPayload({ storage, indexedDB: noDatabase, now: () => new Date("2026-12-14T12:00:00.000Z"), randomUUID: () => "teste-migracao" });
  assert.equal(payload.format, "terra-backup");
  assert.equal(payload.manifest.canonicalization, "terra-json-canonico-v1");
  assert.equal(payload.localStorage.totalDocuments, 19);
  assert.ok(payload.localStorage.documents.every((item) => item.key.startsWith("terra-")), "nenhum nome antigo no backup novo");
});

test("backup antigo: hashes conferidos como foram gravados; qualquer adulteração é recusada antes da conversão", async () => {
  const original = await pacoteAntigo();
  assert.equal(await verificarIntegridadeLegado(original), true);
  const alterarValor = structuredClone(original);
  alterarValor.localStorage.documents[0].value += " ";
  await assert.rejects(() => lerPacoteLegado(alterarValor), (error) => error.code === "size-mismatch" || error.code === "hash-mismatch");
  const alterarHash = structuredClone(original);
  alterarHash.integrity.payloadSha256 = "0".repeat(64);
  await assert.rejects(() => lerPacoteLegado(alterarHash), (error) => error.code === "hash-mismatch");
  const alterarCampo = structuredClone(original);
  alterarCampo.createdAt = "2020-01-01T00:00:00.000Z";
  await assert.rejects(() => lerPacoteLegado(alterarCampo), (error) => error.code === "hash-mismatch");
  const convertido = await lerPacoteLegado(original);
  assert.equal(convertido.format, "terra-backup");
  assert.deepEqual(convertido.localStorage.documents.map((item) => item.value), original.localStorage.documents.map((item) => item.value), "conteúdo idêntico");
  assert.deepEqual(convertido.localStorage.documents.map((item) => item.key), original.localStorage.documents.map((item) => chaveNova(item.key)));
});

test("envio para a nuvem nunca sobe nome antigo: backup antigo convertido e documentos com os dois nomes", async () => {
  const plano = planImport(await lerPacoteLegado(await pacoteAntigo()));
  assert.ok(plano.docs.length > 0);
  assert.equal(plano.docs.filter((doc) => doc.key.startsWith("rpg-terra-")).length, 0);
  assert.equal(plano.history.length, 8);
  const avisos = [];
  const saida = documentosComNomesNovos([{ key: "rpg-terra-practitioners", value: '["velho"]' }, { key: "terra-alunos", value: '["novo"]' }, { key: "rpg-terra-cycle-plans", value: "{}" }, { key: "rpg-terra-desconhecida", value: "1" }], avisos);
  assert.deepEqual(saida, [{ key: "terra-alunos", value: '["novo"]' }, { key: "terra-planos-ciclo", value: "{}" }]);
  assert.equal(avisos.length, 1);
  assert.equal(planImport({ localStorage: { documents: [{ key: "rpg-terra-training-log", value: "{}" }] } }).docs[0].key, "terra-registro-frequencia");
});

test("restauração interrompida no app antigo: o registro é convertido, ganha id novo e a recuperação termina com os nomes novos", async () => {
  const pacote = await pacoteAntigo();
  const registro = { schemaVersion: 1, operationId: "op-antiga", phase: "committed", createdAt: "2026-12-13T10:00:00.000Z", previousPayload: pacote, candidatePayload: pacote, previousIdentity: { localStorageSha256: pacote.localStorage.sha256, indexedDBSha256: pacote.indexedDB.databases[0].sha256 }, candidateIdentity: { localStorageSha256: pacote.localStorage.sha256, indexedDBSha256: pacote.indexedDB.databases[0].sha256 }, recordSha256: "" };
  const semHash = structuredClone(registro);
  delete semHash.recordSha256;
  registro.recordSha256 = await sha256Hex(canonicalStringify(semHash));
  const recoveryStore = createMemoryRecoveryStore();
  await recoveryStore.put(registro);
  const diarioAntigo = JSON.stringify({ schemaVersion: 1, operationId: "op-antiga", phase: "committed", recordSha256: registro.recordSha256 });
  const storage = memory({ ...documentosAntigos(pacote), "rpg-terra-pending-data-restoration-v1": diarioAntigo });
  assert.equal((await migrarNavegador({ storage, indexedDB: noDatabase, recoveryStore })).status, "migrado");
  assert.equal(storage.getItem("rpg-terra-pending-data-restoration-v1"), diarioAntigo, "diário antigo fica intacto");
  const diarioNovo = JSON.parse(storage.getItem("terra-pendente-restauracao-dados-v1"));
  assert.equal(diarioNovo.operationId, "op-antiga-terra");
  const convertido = recoveryStore.snapshot();
  assert.equal(convertido.previousPayload.format, "terra-backup");
  assert.ok(convertido.candidatePayload.localStorage.documents.every((item) => item.key.startsWith("terra-")));
  const resultado = await recoverPendingRestoration({ storage, sessionStorage: memory(), indexedDB: noDatabase, recoveryStore, activeStore: createMemoryActiveStore() });
  assert.equal(resultado.status, "completed");
  assert.equal(storage.getItem("terra-pendente-restauracao-dados-v1"), null);
  assert.equal(JSON.parse(storage.getItem("terra-alunos")).length, 8);
});

test("restauração antiga com registro adulterado: a migração falha, a marca não é gravada e nada é apagado", async () => {
  const pacote = await pacoteAntigo();
  const recoveryStore = createMemoryRecoveryStore();
  await recoveryStore.put({ schemaVersion: 1, operationId: "op-x", phase: "committed", previousPayload: pacote, candidatePayload: pacote, recordSha256: "f".repeat(64) });
  const antigos = { ...documentosAntigos(pacote), "rpg-terra-pending-data-restoration-v1": JSON.stringify({ schemaVersion: 1, operationId: "op-x", phase: "committed", recordSha256: "f".repeat(64) }) };
  const storage = memory(antigos);
  await assert.rejects(() => migrarNavegador({ storage, indexedDB: noDatabase, recoveryStore }), (error) => error.code === "recovery-record-invalid");
  assert.equal(migracaoConcluida(storage), false);
  for (const [chave, valor] of Object.entries(antigos)) assert.equal(storage.getItem(chave), valor);
});

// Pureza, executando: a migração só usa o storage e o IndexedDB recebidos (nada de localStorage global, window, fetch…).
// (A ordem na abertura do app — migração antes de montar o app — é conferida no navegador: tests/navegador-dados-locais.test.mjs.)
test("migração do navegador não toca o navegador global", async () => {
  const antigos = documentosAntigos(await pacoteAntigo());
  const storage = memory({ ...antigos });
  const armadilha = armarNavegador();
  let resultado;
  try { resultado = await migrarNavegador({ storage, indexedDB: noDatabase }); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.equal(resultado.status, "migrado");
  for (const antiga of Object.keys(antigos)) assert.equal(storage.getItem(antiga), antigos[antiga]);
});
