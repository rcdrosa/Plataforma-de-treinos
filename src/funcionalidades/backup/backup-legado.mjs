// Leitura dos backups no formato ANTIGO (antes da renomeação: "rpg-terra-backup", chaves rpg-terra-*, extensão .rpgterra).
// NÃO renomear: contrato de leitura de backups antigos. Este leitor fica para sempre.
//
// Como funciona:
// 1. verificarIntegridadeLegado: confere o pacote antigo EXATAMENTE como foi gravado (tamanho e sha256 de cada
//    documento, sha256 da seção, do manifesto e do pacote inteiro), sem trocar nenhum nome antes.
// 2. converterPacoteLegado: troca só os NOMES das chaves (mapa-legado), marca o formato novo e recalcula os hashes.
//    Os valores (o conteúdo dos documentos) passam por migrarValor, que nesta entrega não muda nada.
// 3. O pacote convertido passa depois pela validação completa do formato novo (backup-verification).

import { BACKUP_CANONICALIZATION, BACKUP_FORMAT, BACKUP_FORMAT_VERSION, BACKUP_STORAGE_CATALOGO, LEGACY_BACKUP_CANONICALIZATION, LEGACY_BACKUP_FORMAT } from "./contrato-backup.mjs";
import { createConverterRegistry } from "./compatibilidade-backup.mjs";
import { canonicalStringify, sha256Hex, utf8Bytes } from "./exportacao-backup.mjs";
import { chaveNova, migrarValor } from "../../compartilhado/armazenamento/mapa-legado.mjs";

export class BackupLegadoError extends Error {
  constructor(code) {
    super(code);
    this.name = "BackupLegadoError";
    this.code = code;
  }
}

const fail = (code) => {
  throw new BackupLegadoError(code);
};
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const hex = /^[0-9a-f]{64}$/;

/** Chave antiga aceita no backup antigo: precisa ter nome novo e o nome novo precisa entrar no backup. */
function chaveAntigaDeBackup(chave) {
  if (typeof chave !== "string" || !chave.startsWith("rpg-terra-")) return false;
  const nova = chaveNova(chave);
  return nova !== chave && BACKUP_STORAGE_CATALOGO[nova] === "include";
}

/** Confere os hashes do pacote antigo como ele está (nomes antigos). Lança BackupLegadoError("hash-mismatch") se algo não bater. */
export async function verificarIntegridadeLegado(payload, cryptoApi = globalThis.crypto) {
  if (!isObject(payload) || payload.format !== LEGACY_BACKUP_FORMAT || payload.formatVersion !== 1) fail("payload-format-invalid");
  if (!isObject(payload.manifest) || payload.manifest.canonicalization !== LEGACY_BACKUP_CANONICALIZATION) fail("canonicalization-incompatible");
  const section = payload.localStorage;
  if (!isObject(section) || !Array.isArray(section.documents) || !Array.isArray(section.presentKeys) || !Array.isArray(section.absentKeys)) fail("payload-section-invalid");
  for (const item of section.documents) {
    if (!isObject(item) || !chaveAntigaDeBackup(item.key)) fail("storage-key-unknown");
    if (typeof item.value !== "string") fail("document-format-invalid");
    const bytes = utf8Bytes(item.value);
    if (bytes.length !== item.utf8Bytes) fail("size-mismatch");
    if (!hex.test(item.sha256) || (await sha256Hex(bytes, cryptoApi)) !== item.sha256) fail("hash-mismatch");
  }
  for (const key of [...section.presentKeys, ...section.absentKeys]) if (!chaveAntigaDeBackup(key)) fail("storage-key-unknown");
  const semHash = { ...section };
  delete semHash.sha256;
  if (!hex.test(section.sha256) || (await sha256Hex(canonicalStringify(semHash), cryptoApi)) !== section.sha256) fail("hash-mismatch");
  if (!isObject(payload.manifest.localStorage) || payload.manifest.localStorage.sha256 !== section.sha256) fail("manifest-mismatch");
  if (!isObject(payload.integrity)) fail("hash-mismatch");
  if ((await sha256Hex(canonicalStringify(payload.manifest), cryptoApi)) !== payload.integrity.manifestSha256 || payload.integrity.localStorageSha256 !== section.sha256) fail("hash-mismatch");
  const hashable = structuredClone(payload);
  delete hashable.integrity.payloadSha256;
  if ((await sha256Hex(canonicalStringify(hashable), cryptoApi)) !== payload.integrity.payloadSha256) fail("hash-mismatch");
  return true;
}

/** Converte um pacote antigo JÁ VERIFICADO para o formato novo: nomes novos e hashes recalculados. Não muda o conteúdo dos documentos. */
export async function converterPacoteLegado(payload, cryptoApi = globalThis.crypto) {
  const novo = structuredClone(payload);
  novo.format = BACKUP_FORMAT;
  novo.formatVersion = BACKUP_FORMAT_VERSION;
  const section = novo.localStorage;
  section.documents = section.documents.map((item) => {
    const value = migrarValor(item.key, item.value);
    if (value !== item.value) fail("legacy-value-changed");
    return { ...item, key: chaveNova(item.key) };
  });
  section.presentKeys = section.presentKeys.map(chaveNova);
  section.absentKeys = section.absentKeys.map(chaveNova);
  delete section.sha256;
  section.sha256 = await sha256Hex(canonicalStringify(section), cryptoApi);
  novo.manifest.canonicalization = BACKUP_CANONICALIZATION;
  novo.manifest.localStorage.sha256 = section.sha256;
  novo.integrity.manifestSha256 = await sha256Hex(canonicalStringify(novo.manifest), cryptoApi);
  novo.integrity.localStorageSha256 = section.sha256;
  novo.integrity.payloadSha256 = "";
  const hashable = structuredClone(novo);
  delete hashable.integrity.payloadSha256;
  novo.integrity.payloadSha256 = await sha256Hex(canonicalStringify(hashable), cryptoApi);
  return novo;
}

export const BACKUP_LEGADO_CONVERTER = Object.freeze({
  source: "rpg-terra-backup-v1",
  target: "terra-backup-v1",
  contract: "rpg-terra-backup-v1->terra-backup-v1",
  convert: (payload) => converterPacoteLegado(payload),
  validateInput: async (payload) => {
    await verificarIntegridadeLegado(payload);
    return true;
  },
  validateOutput: (payload) => isObject(payload) && payload.format === BACKUP_FORMAT && payload.manifest?.canonicalization === BACKUP_CANONICALIZATION,
});

export const backupLegadoRegistry = createConverterRegistry([BACKUP_LEGADO_CONVERTER]);

/** Caminho completo: verifica o pacote antigo como está e devolve o pacote no formato novo; `validarFinal` recebe o convertido. */
export function lerPacoteLegado(payload, validarFinal) {
  return backupLegadoRegistry.convert(payload, BACKUP_LEGADO_CONVERTER.source, BACKUP_LEGADO_CONVERTER.target, validarFinal);
}
