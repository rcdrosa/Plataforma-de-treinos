// A1 (M-20261230-02): lista de exclusões EXPLÍCITAS do histórico de treinos.
//
// A nuvem só marca um registro de treino como apagado (deleted_at) se o id dele estiver nesta lista. Sumir do
// histórico deste computador (aba antiga que regrava, cópia velha na memória da tela) NUNCA basta: o motor de
// sincronização traz o registro de volta da nuvem. Quem põe ids aqui são só as remoções que o usuário faz de
// propósito: excluir um registro de treino, excluir o aluno de demonstração, descartar um grupo em pendentes por
// nome e a restauração de backup respondida com «Sim» (esta, dentro do próprio motor).
//
// A lista mora DENTRO do JSON da fila de envio que já existe (terra-nuvem-fila-v1, classificada como "exclude" no
// BACKUP_STORAGE_CATALOG: só deste navegador), no campo "exclusoesHistorico". Não há chave nova. Fila antiga, sem o
// campo, vale como lista vazia; o resto da fila (pendências e conflitos guardados) nunca é tocado aqui.
// Regra pura: o armazenamento vem de fora (no app, appStorage; no motor, o localStorage cru).
export const FILA_NUVEM_KEY = "terra-nuvem-fila-v1";
export const CAMPO_EXCLUSOES = "exclusoesHistorico";

const ehObjeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const idsValidos = (ids) => [...new Set((Array.isArray(ids) ? ids : [...(ids || [])]).filter((id) => typeof id === "string" && id))];

/** { ok, fila }: fila null quando ainda não existe; ok=false quando o texto guardado é ilegível (nunca sobrescrever). */
function lerFila(storage) {
  const raw = storage.getItem(FILA_NUVEM_KEY);
  if (raw === null || raw === undefined) return { ok: true, fila: null };
  try { const valor = JSON.parse(raw); return ehObjeto(valor) ? { ok: true, fila: valor } : { ok: false, fila: null }; } catch { return { ok: false, fila: null }; }
}

/** Ids da lista guardada agora (Set). Fila ausente, antiga ou ilegível: vazio. */
export function lerExclusoesHistorico(storage) {
  const { fila } = lerFila(storage);
  return new Set(idsValidos(fila?.[CAMPO_EXCLUSOES]));
}

function gravarLista(storage, fila, lista) {
  const base = fila ?? { v: 1, pending: [], conflicts: [] };
  const proxima = { ...base };
  if (lista.length) proxima[CAMPO_EXCLUSOES] = lista; else delete proxima[CAMPO_EXCLUSOES];
  storage.setItem(FILA_NUVEM_KEY, JSON.stringify(proxima));
}

/**
 * Acrescenta ids à lista (sem repetir). Devolve true se a lista ficou com eles (ou não havia o que gravar); false se a
 * fila guardada está ilegível (ela não é sobrescrita) ou se o navegador recusou a gravação.
 */
export function registrarExclusoesHistorico(storage, ids) {
  const novos = idsValidos(ids);
  if (!novos.length) return true;
  const { ok, fila } = lerFila(storage);
  if (!ok) return false;
  const atuais = idsValidos(fila?.[CAMPO_EXCLUSOES]);
  const lista = [...new Set([...atuais, ...novos])];
  if (lista.length === atuais.length) return true;
  try { gravarLista(storage, fila, lista); return true; } catch { return false; }
}

/** Tira ids da lista (quando a nuvem já confirmou o deleted_at). Fila ilegível ou sem esses ids: não grava nada. */
export function retirarExclusoesHistorico(storage, ids) {
  const sair = new Set(idsValidos(ids));
  if (!sair.size) return;
  const { ok, fila } = lerFila(storage);
  if (!ok || !fila) return;
  const atuais = idsValidos(fila[CAMPO_EXCLUSOES]);
  const lista = atuais.filter((id) => !sair.has(id));
  if (lista.length === atuais.length) return;
  try { gravarLista(storage, fila, lista); } catch { /* sem espaço: fica na lista; a próxima confirmação tira */ }
}

/**
 * Ids de registros num documento de histórico ({ [aluno]: registros[] }, com os grupos-lista de pendentesPorNome),
 * pela mesma regra do motor da nuvem (historicoGroups em sincronizacao-nuvem.mjs).
 */
export function idsDoHistorico(historico, pendentesPorNome = "pendentesPorNome") {
  const ids = new Set();
  if (!ehObjeto(historico)) return ids;
  const juntar = (lista) => { if (Array.isArray(lista)) for (const item of lista) if (item && typeof item.id === "string" && item.id) ids.add(item.id); };
  for (const [nome, lista] of Object.entries(historico)) {
    if (nome === pendentesPorNome) { if (ehObjeto(lista)) for (const grupo of Object.values(lista)) juntar(grupo); continue; }
    juntar(lista);
  }
  return ids;
}

/** Ids que estavam no histórico `antes` e não estão no `depois` (os dois são documentos já lidos). */
export function idsQueSairam(antes, depois, pendentesPorNome = "pendentesPorNome") {
  const ficam = idsDoHistorico(depois, pendentesPorNome);
  return [...idsDoHistorico(antes, pendentesPorNome)].filter((id) => !ficam.has(id));
}
