export const NOTAS_EXERCICIO_STORAGE_KEY = "terra-exercicios-notas";
export const NOTA_EXERCICIO_MAX_LENGTH = 300;

export function notaExercicioKey({ practitionerId, prescriptionId: prescricaoId, workoutId: treinoId, blockId: blocoId, exerciseSlotId: exercicioSlotId }) {
  return [practitionerId, prescricaoId, treinoId, blocoId, exercicioSlotId].map(value => encodeURIComponent(String(value || ""))).join("|");
}

export function normalizeNotaExercicio(value) {
  return String(value ?? "").slice(0, NOTA_EXERCICIO_MAX_LENGTH).trim();
}

export function normalizeNotasExercicio(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, nota]) => {
    const normalized = normalizeNotaExercicio(nota);
    return key && normalized ? [[key, normalized]] : [];
  }));
}

export function saveNotaExercicio(notas, key, value) {
  const normalized = normalizeNotaExercicio(value);
  if (!normalized) {
    if (!Object.hasOwn(notas || {}, key)) return notas || {};
    const next = { ...(notas || {}) };
    delete next[key];
    return next;
  }
  return { ...(notas || {}), [key]: normalized };
}

export function notaExercicioFor(notas, key) {
  return normalizeNotaExercicio(notas?.[key]);
}
