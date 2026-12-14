export const PRESCRICAO_UNITS = ["rep", "s", "m"];

export function lateralidadeExercicio(exercicio) {
  return exercicio?.laterality === "unilateral" ? "unilateral" : "bilateral";
}

export function prescricaoMode(exercicio) {
  return exercicio?.prescriptionMode === "range" ? "range" : "exact";
}

export function prescricaoUnit(exercicio) {
  return PRESCRICAO_UNITS.includes(exercicio?.prescriptionUnit) ? exercicio.prescriptionUnit : "rep";
}

function positiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

export function validatePrescricaoExercicio(exercicio) {
  const mode = prescricaoMode(exercicio);
  const unit = prescricaoUnit(exercicio);
  if (mode === "range") {
    if (unit !== "rep") return { valid: false, message: "Faixas são permitidas somente para repetições." };
    const minimum = positiveInteger(exercicio?.rangeMin);
    const maximum = positiveInteger(exercicio?.rangeMax);
    if (!minimum) return { valid: false, message: "Informe um mínimo inteiro maior que zero." };
    if (!maximum) return { valid: false, message: "Informe um máximo inteiro maior que zero." };
    if (maximum === minimum) return { valid: false, message: "Use número exato quando mínimo e máximo forem iguais." };
    if (maximum < minimum) return { valid: false, message: "O máximo deve ser maior que o mínimo." };
    return { valid: true, message: "" };
  }
  if (!positiveInteger(exercicio?.exactValue)) return { valid: false, message: "Informe uma quantidade inteira maior que zero." };
  return { valid: true, message: "" };
}

export function formatPrescricaoExercicio(exercicio) {
  const hasStructuredValue = exercicio?.exactValue != null || exercicio?.rangeMin != null || exercicio?.rangeMax != null;
  if (!hasStructuredValue) return String(exercicio?.repetitions || exercicio?.prescription || "").trim();
  const mode = prescricaoMode(exercicio);
  const unit = prescricaoUnit(exercicio);
  const value = mode === "range" ? `${exercicio.rangeMin}–${exercicio.rangeMax}` : String(exercicio.exactValue || "");
  const unitLabel = unit === "rep" ? "rep" : unit === "s" ? "s" : "m";
  return `${value}${unit === "s" ? "" : " "}${unitLabel}${lateralidadeExercicio(exercicio) === "unilateral" ? " cada lado" : ""}`.trim();
}

export function prescricaoExercicioSummary(exercicio) {
  const lateralidade = lateralidadeExercicio(exercicio) === "unilateral" ? "UNILATERAL" : "BILATERAL";
  const mode = prescricaoMode(exercicio) === "range" ? "FAIXA DE REPETIÇÕES" : "NÚMERO EXATO";
  return `${lateralidade} · ${mode}`;
}

export function normalizeStructuredPrescricao(exercicio) {
  const normalized = {
    ...exercicio,
    laterality: lateralidadeExercicio(exercicio),
    prescriptionMode: prescricaoMode(exercicio),
    prescriptionUnit: prescricaoUnit(exercicio),
  };
  return { ...normalized, repetitions: formatPrescricaoExercicio(normalized) };
}

export function prescricaoFieldsFromCatalogo(item, fallback = {}) {
  const structured = {
    ...fallback,
    catalogExerciseId: item.id,
    name: item.name,
    laterality: lateralidadeExercicio(item),
    prescriptionMode: prescricaoMode(item),
    prescriptionUnit: prescricaoUnit(item),
    exactValue: item.exactValue,
    rangeMin: item.rangeMin,
    rangeMax: item.rangeMax,
  };
  if (validatePrescricaoExercicio(structured).valid) return normalizeStructuredPrescricao(structured);
  return { ...structured, repetitions: item.prescription || fallback.repetitions || "" };
}
