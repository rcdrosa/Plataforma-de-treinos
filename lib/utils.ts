// Funções puras e pequenas, sem dependência de outros módulos de lib/ (exceto tipos).
import type { ExerciseMovementPattern, ExerciseSubstitution, WorkoutLetter, WorkoutTemplate } from "../types";
import type { SingleExerciseFilterType, StoredStateUpdate } from "./types";

export function normalizeIdentityForId(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const exerciseFilterField = (type:SingleExerciseFilterType):"equipmentId"|"movementPatternId"|"categoryId" => `${type}Id` as "equipmentId"|"movementPatternId"|"categoryId";

export function subscribeLocation(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

export function getLocationSearch() {
  return window.location.search;
}

export function resolveStateUpdate<T>(update: StoredStateUpdate<T>, current: T) {
  return typeof update === "function"
    ? (update as (current: T) => T)(current)
    : update;
}

export const workoutLetters: WorkoutLetter[] = ["A", "B", "C", "D"];

export function sequenceLabel(count: number) {
  return workoutLetters.slice(0, Math.max(1, Math.min(4, count))).join("");
}

export function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function movementPatternLabel(pattern: ExerciseMovementPattern) {
  return pattern || "Sem padrão de movimento";
}

export function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function normalizeExerciseSearch(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

export function applyExerciseSubstitutions(workout: WorkoutTemplate, substitutions: ExerciseSubstitution[]) {
  if (!substitutions.length) return workout;
  return {
    ...workout,
    blocks: workout.blocks.map((block) => ({
      ...block,
      exercises: block.exercises.map((exercise) => {
        const latest = [...substitutions].reverse().find((change) => change.blockId === block.id && change.exerciseId === exercise.id);
        return latest ? {
          ...exercise,
          catalogExerciseId: latest.replacementCatalogExerciseId,
          name: latest.replacementName,
          repetitions: latest.repetitions,
          laterality: latest.laterality,
          prescriptionMode: latest.prescriptionMode,
          prescriptionUnit: latest.prescriptionUnit,
          exactValue: latest.exactValue,
          rangeMin: latest.rangeMin,
          rangeMax: latest.rangeMax,
        } : exercise;
      }),
    })),
  };
}
