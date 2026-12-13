export function substituicoesForPrescricao(substituicoes, treinoId, prescricaoId) {
  return (substituicoes || []).filter(change => change.workoutId === treinoId && (!change.prescriptionId || change.prescriptionId === prescricaoId));
}

export function createSubstituicaoPrescricao(change, prescricaoId) {
  return { ...change, prescriptionId: prescricaoId };
}
