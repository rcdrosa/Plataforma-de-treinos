// Migração do navegador: copia os dados das chaves antigas (rpg-terra-*) para as chaves novas (terra-*).
// Roda na abertura, ANTES da recuperação de restauração e do portão da nuvem.
// Regras: grava só pelo storage recebido (no app, appStorage); COPIA e NUNCA apaga a chave antiga;
// a marca é gravada por último, então uma cópia pela metade nunca é tratada como válida (na próxima abertura
// a cópia é refeita a partir das chaves antigas, que continuam lá).

import { migrateLegacyPendingRestoration } from "../../funcionalidades/backup/restauracao-backup.mjs";
import { BACKUP_RESTORATION_JOURNAL_KEY } from "../../funcionalidades/backup/contrato-backup.mjs";
import { MARCA_MIGRACAO, chaveAntiga, migrarLegado } from "./mapa-legado.mjs";

// O diário de restauração não é copiado como texto: ele aponta para um registro no formato antigo e é
// convertido à parte (migrateLegacyPendingRestoration).
const DIARIO_ANTIGO = chaveAntiga(BACKUP_RESTORATION_JOURNAL_KEY);

/** Verdadeiro quando este navegador já terminou a migração (a marca existe). */
export function migracaoConcluida(storage) {
  return storage.getItem(MARCA_MIGRACAO) !== null;
}

function lerTudo(storage) {
  const documentos = {};
  for (let index = 0; index < storage.length; index += 1) {
    const chave = storage.key(index);
    if (typeof chave !== "string") continue;
    const valor = storage.getItem(chave);
    if (valor !== null) documentos[chave] = valor;
  }
  return documentos;
}

/**
 * Faz a migração deste navegador. Devolve { status: "ja-migrado" | "migrado", copiadas }.
 * Se algo falhar, lança o erro SEM gravar a marca (o app mostra o aviso de bloqueio e as chaves antigas ficam intactas).
 */
export async function migrarNavegador({ storage, indexedDB, cryptoApi = globalThis.crypto, recoveryStore, now = () => new Date() } = {}) {
  if (!storage) throw new TypeError("migrarNavegador precisa do storage.");
  if (migracaoConcluida(storage)) return { status: "ja-migrado", copiadas: [] };
  const antes = lerTudo(storage);
  const entrada = { ...antes };
  delete entrada[DIARIO_ANTIGO];
  const { documentos, copiadas } = migrarLegado(entrada);
  if (antes[DIARIO_ANTIGO]) await migrateLegacyPendingRestoration({ storage, indexedDB, cryptoApi, ...(recoveryStore ? { recoveryStore } : {}) });
  for (const [, nova] of copiadas) storage.setItem(nova, documentos[nova]);
  // conferência: cada cópia ficou exatamente como deveria, e nenhuma chave antiga mudou
  for (const [antiga, nova] of copiadas) if (storage.getItem(nova) !== documentos[nova] || storage.getItem(antiga) !== antes[antiga]) throw new Error(`migracao-verificacao-falhou:${nova}`);
  storage.setItem(MARCA_MIGRACAO, JSON.stringify({ v: 1, em: now().toISOString(), copiadas: copiadas.length }));
  return { status: "migrado", copiadas };
}
