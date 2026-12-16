import { canonicalExercicioId } from "../exercicios/memoria-exercicio.mjs";

// C7 (regra do Ricardo): cargas digitadas em blocos NÃO concluídos não somem em silêncio; o app pergunta.
export const PERGUNTA_CARGAS_NAO_CONCLUIDAS = "Você digitou cargas em blocos não concluídos. Salvar?";

const temCarga = (valor) => String(valor ?? "").trim() !== "";
const idsDosExercicios = (blocos) => new Set(blocos.flatMap(bloco => bloco.exercises || []).map(canonicalExercicioId));

/** Cargas (não vazias) digitadas em exercícios que estão SÓ em blocos não concluídos: { [id do exercício]: carga }. */
export function cargasDigitadasEmBlocosNaoConcluidos(conclusaoBloco, pendingCargas = {}) {
  const concluidos = idsDosExercicios(conclusaoBloco?.completedBlocks || []);
  const naoConcluidos = idsDosExercicios(conclusaoBloco?.incompleteBlocks || []);
  return Object.fromEntries(Object.entries(pendingCargas || {}).filter(([id, carga]) => naoConcluidos.has(id) && !concluidos.has(id) && temCarga(carga)));
}

/**
 * O que vai para a memória de cargas ao encerrar o treino (entrada de commitExecutedCargas).
 * Descartar (padrão, como antes): só os exercícios dos blocos concluídos. Salvar: também os dos não concluídos
 * (o bloco continua não concluído no registro do treino).
 * @param {{ conclusaoBloco?: any, pendingCargas?: Record<string, string>, salvarNaoConcluidos?: boolean }} [input]
 */
export function cargasParaGuardarNaConclusao(input = {}) {
  const { conclusaoBloco, pendingCargas = {}, salvarNaoConcluidos = false } = input;
  const blocos = [...(conclusaoBloco?.completedBlocks || []), ...(salvarNaoConcluidos ? conclusaoBloco?.incompleteBlocks || [] : [])];
  const exercicios = blocos.flatMap(bloco => bloco.exercises || []);
  const ids = idsDosExercicios(blocos);
  return { exercicios, pending: Object.fromEntries(Object.entries(pendingCargas || {}).filter(([id]) => ids.has(id))) };
}

export function conclusaoBlocoTreino(blocos = [], completedBlocoIds = []) {
  const completedSet = new Set(completedBlocoIds);
  const completed = blocos.filter(bloco => completedSet.has(bloco.id));
  const incomplete = blocos.filter(bloco => !completedSet.has(bloco.id));
  return {
    kind: completed.length === 0 ? "empty" : incomplete.length === 0 ? "complete" : "partial",
    totalBlockCount: blocos.length,
    completedBlockIds: completed.map(bloco => bloco.id),
    incompleteBlockIds: incomplete.map(bloco => bloco.id),
    completedBlocks: completed,
    incompleteBlocks: incomplete,
  };
}

export function completedBlocosTreino(blocos = [], completedBlocoIds) {
  if (!Array.isArray(completedBlocoIds)) return blocos;
  const completedSet = new Set(completedBlocoIds);
  return blocos.filter(bloco => completedSet.has(bloco.id));
}

export function conclusaoHistoricoTreino(entry) {
  const blocos = Array.isArray(entry?.blocks) ? entry.blocks : [];
  if (entry?.completionStatus !== "partial") {
    return {
      kind: "complete",
      totalBlockCount: Number.isInteger(entry?.totalBlockCount) ? entry.totalBlockCount : blocos.length,
      completedBlockIds: blocos.map(bloco => bloco.id),
      incompleteBlockIds: [],
      incompleteBlocks: [],
    };
  }
  return {
    kind: "partial",
    totalBlockCount: Math.max(blocos.length, Number(entry.totalBlockCount) || 0),
    completedBlockIds: Array.isArray(entry.completedBlockIds) ? [...new Set(entry.completedBlockIds)] : blocos.map(bloco => bloco.id),
    incompleteBlockIds: Array.isArray(entry.incompleteBlockIds) ? [...new Set(entry.incompleteBlockIds)] : [],
    incompleteBlocks: Array.isArray(entry.incompleteBlocks) ? entry.incompleteBlocks.filter(bloco => bloco && typeof bloco.id === "string").map(bloco => ({ id:bloco.id, name:typeof bloco.name === "string" && bloco.name ? bloco.name : bloco.id })) : [],
  };
}
