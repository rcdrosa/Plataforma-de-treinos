import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";

export function substituicoesForPrescricao(substituicoes, treinoId, prescricaoId) {
  return (substituicoes || []).filter(change => change.workoutId === treinoId && (!change.prescriptionId || change.prescriptionId === prescricaoId));
}

export function createSubstituicaoPrescricao(change, prescricaoId) {
  return { ...change, prescriptionId: prescricaoId };
}

// C16: a troca de exercício é DO ALUNO. O mapa é { [id do aluno]: trocas[] } (terra-exercicios-substituicoes);
// o treino da biblioteca e o plano não mudam. Funções puras, usadas pelo controlador.
export function registrarSubstituicaoDoAluno(mapa, alunoId, change) {
  return { ...(mapa || {}), [alunoId]: [...(propriaDe(mapa, alunoId) || []), change] };
}

export function substituicoesDoAluno(mapa, alunoId, treinoId, prescricaoId) {
  return substituicoesForPrescricao(propriaDe(mapa, alunoId), treinoId, prescricaoId);
}
