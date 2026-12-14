// Funções puras e pequenas, sem dependência de outros módulos de lib/ (exceto tipos).
import type { MovimentoExercicioPattern, SubstituicaoExercicio, LetraTreino, ModeloTreino } from "../tipos";
import { baseDoSite, lerRota } from "../../app/rotas.mjs";
import type { SingleExercicioFilterType, StoredStateUpdate } from "../tipos/tipos-estado";

export function normalizeIdentityForId(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const exercicioFilterField = (type:SingleExercicioFilterType):"equipmentId"|"movementPatternId"|"categoryId" => `${type}Id` as "equipmentId"|"movementPatternId"|"categoryId";

export function subscribeLocation(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

// Devolve os parâmetros INTERNOS do endereço (papel, area, aba, perfil…), lidos tanto do endereço novo
// (/aluno/ana, /treinador/treinos…) quanto de um link antigo (?papel=…). Ver src/app/rotas.mjs.
export function getLocationSearch() {
  const interno = lerRota(window.location.pathname, window.location.search, baseDoSite()).toString();
  return interno ? `?${interno}` : "";
}

export function resolveStateUpdate<T>(update: StoredStateUpdate<T>, current: T) {
  return typeof update === "function"
    ? (update as (current: T) => T)(current)
    : update;
}

export const letrasTreino: LetraTreino[] = ["A", "B", "C", "D"];

export function sequenciaLabel(count: number) {
  return letrasTreino.slice(0, Math.max(1, Math.min(4, count))).join("");
}

export function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function movimentoPatternLabel(pattern: MovimentoExercicioPattern) {
  return pattern || "Sem padrão de movimento";
}

export function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function normalizeExercicioSearch(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

export function applySubstituicoesExercicio(workout: ModeloTreino, substituicoes: SubstituicaoExercicio[]) {
  if (!substituicoes.length) return workout;
  return {
    ...workout,
    blocks: workout.blocks.map((bloco) => ({
      ...bloco,
      exercises: bloco.exercises.map((exercicio) => {
        const latest = [...substituicoes].reverse().find((change) => change.blockId === bloco.id && change.exerciseId === exercicio.id);
        return latest ? {
          ...exercicio,
          catalogExerciseId: latest.replacementCatalogExerciseId,
          name: latest.replacementName,
          repetitions: latest.repetitions,
          laterality: latest.laterality,
          prescriptionMode: latest.prescriptionMode,
          prescriptionUnit: latest.prescriptionUnit,
          exactValue: latest.exactValue,
          rangeMin: latest.rangeMin,
          rangeMax: latest.rangeMax,
        } : exercicio;
      }),
    })),
  };
}
