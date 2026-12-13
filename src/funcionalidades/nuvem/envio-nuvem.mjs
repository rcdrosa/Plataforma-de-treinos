// RPG TERRA — "Enviar os dados deste computador para a nuvem" (Segurança dos Dados).
// Mesmo caminho do backup: lê tudo SEM gravar nada aqui (createBackupPayload), monta o plano
// (planImport), mostra o resumo e só envia depois da confirmação explícita. Por padrão nada que
// já está na nuvem é trocado. No fim, confere na nuvem se cada documento e registro chegou.
import { createBackupPayload } from "../backup/exportacao-backup.mjs";
import { planImport, runImport, summarize, verifyUpload } from "./importacao-nuvem.mjs";

export const CLOUD_UPLOAD_CONFIRMATION = "Confirmo que quero enviar os dados deste computador para a nuvem da equipe.";

/** Passo 1: prepara e resume. Não grava nada, nem aqui nem na nuvem. */
export async function prepareCloudUpload({ storage, indexedDB, writer, cryptoApi = globalThis.crypto }) {
  const payload = await createBackupPayload({ storage, indexedDB, cryptoApi });
  const plan = planImport(payload);
  const existing = await writer.existingVersions();
  return { plan, summary: summarize(plan), alreadyInCloud: plan.docs.map((doc) => doc.key).filter((key) => existing.has(key)), cloudDocuments: existing.size };
}

/** Passo 2: envia (só com confirmação) e confere. `writer` precisa ter sido criado com o mesmo `overwrite`. */
export async function executeCloudUpload(prepared, { confirmed = false, overwrite = false, writer, log = () => {} } = {}) {
  if (confirmed !== true) return { applied: false, reason: "confirmation-required" };
  if (!prepared?.plan) return { applied: false, reason: "not-prepared" };
  const result = await runImport(prepared.plan, writer, { overwrite, log });
  const check = verifyUpload(prepared.plan, await writer.inventory());
  return { applied: true, result, check };
}
