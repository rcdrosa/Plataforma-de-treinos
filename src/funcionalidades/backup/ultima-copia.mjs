// C17: data da última cópia de segurança gerada NESTE navegador e a linha "Última cópia: há N dias".
// A chave é "exclude" no catálogo do backup: não entra no arquivo de backup nem sobe para a nuvem (o backup
// continua com 28 documentos). Consequência: em outro computador a data não aparece.
// Regra pura: recebe o storage (no app, o appStorage) e a hora; não toca no navegador.

export const ULTIMA_COPIA_KEY = "terra-ultima-copia-v1";
export const DIAS_PARA_AVISO_COPIA = 30;
const DIA_MS = 86_400_000;

/** @param {{ setItem(key: string, value: string): void }} storage @param {Date} data */
export function registrarUltimaCopia(storage, data) {
  const quando = data instanceof Date && !Number.isNaN(data.getTime()) ? data : new Date();
  storage.setItem(ULTIMA_COPIA_KEY, JSON.stringify({ version: 1, geradaEm: quando.toISOString() }));
}

/**
 * Registra a data de uma cópia que acabou de ser gerada (o resultado de generateEncryptedBackup).
 * Vale para «Gerar cópia» e, desde o segundo lote (F9a), para a cópia de segurança de «Iniciar restauração segura».
 * @param {{ setItem(key: string, value: string): void }} storage
 * @param {{ payloadSummary?: { createdAt?: unknown } } | null | undefined} resultado
 * @param {Date} [agora] usada quando o resultado não traz data válida
 */
export function registrarCopiaGerada(storage, resultado, agora = new Date()) {
  if (!resultado || typeof resultado !== "object") return;
  const criadoEm = resultado.payloadSummary?.createdAt;
  const data = typeof criadoEm === "string" && !Number.isNaN(Date.parse(criadoEm)) ? new Date(criadoEm) : agora;
  registrarUltimaCopia(storage, data);
}

/** Data (ISO) da última cópia gerada aqui, ou null (nunca, ou conteúdo estragado). */
export function lerUltimaCopia(storage) {
  let valor;
  try { valor = JSON.parse(storage.getItem(ULTIMA_COPIA_KEY) || "null"); } catch { return null; }
  const geradaEm = valor && typeof valor === "object" ? valor.geradaEm : null;
  return typeof geradaEm === "string" && !Number.isNaN(Date.parse(geradaEm)) ? geradaEm : null;
}

/** Texto da linha e se a cópia passou de 30 dias. */
export function situacaoUltimaCopia(geradaEm, agora = new Date()) {
  const quando = typeof geradaEm === "string" ? Date.parse(geradaEm) : NaN;
  if (Number.isNaN(quando)) return { dias: null, texto: "Nenhuma cópia registrada neste computador.", atrasada: false };
  const dias = Math.max(0, Math.floor((agora.getTime() - quando) / DIA_MS));
  const texto = dias === 0 ? "Última cópia: hoje" : `Última cópia: há ${dias} ${dias === 1 ? "dia" : "dias"}`;
  return { dias, texto, atrasada: dias > DIAS_PARA_AVISO_COPIA };
}
