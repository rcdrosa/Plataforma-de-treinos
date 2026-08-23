export const EXERCISE_NOTES_STORAGE_KEY = "rpg-terra-exercise-notes";
export const EXERCISE_NOTE_MAX_LENGTH = 300;

export function exerciseNoteKey({ practitionerId, prescriptionId, workoutId, blockId, exerciseSlotId }) {
  return [practitionerId, prescriptionId, workoutId, blockId, exerciseSlotId].map(value => encodeURIComponent(String(value || ""))).join("|");
}

export function normalizeExerciseNote(value) {
  return String(value ?? "").slice(0, EXERCISE_NOTE_MAX_LENGTH).trim();
}

export function normalizeExerciseNotes(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, note]) => {
    const normalized = normalizeExerciseNote(note);
    return key && normalized ? [[key, normalized]] : [];
  }));
}

export function saveExerciseNote(notes, key, value) {
  const normalized = normalizeExerciseNote(value);
  if (!normalized) {
    if (!Object.hasOwn(notes || {}, key)) return notes || {};
    const next = { ...(notes || {}) };
    delete next[key];
    return next;
  }
  return { ...(notes || {}), [key]: normalized };
}

export function exerciseNoteFor(notes, key) {
  return normalizeExerciseNote(notes?.[key]);
}
