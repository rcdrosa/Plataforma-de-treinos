export const EXERCISE_LATERALITIES = ["bilateral", "unilateral"];
export const PRESCRIPTION_MODES = ["exact", "range"];
export const PRESCRIPTION_UNITS = ["rep", "s", "m"];

export function exerciseLaterality(exercise) {
  return exercise?.laterality === "unilateral" ? "unilateral" : "bilateral";
}

export function prescriptionMode(exercise) {
  return exercise?.prescriptionMode === "range" ? "range" : "exact";
}

export function prescriptionUnit(exercise) {
  return PRESCRIPTION_UNITS.includes(exercise?.prescriptionUnit) ? exercise.prescriptionUnit : "rep";
}

function positiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

export function validateExercisePrescription(exercise) {
  const mode = prescriptionMode(exercise);
  const unit = prescriptionUnit(exercise);
  if (mode === "range") {
    if (unit !== "rep") return { valid: false, message: "Faixas são permitidas somente para repetições." };
    const minimum = positiveInteger(exercise?.rangeMin);
    const maximum = positiveInteger(exercise?.rangeMax);
    if (!minimum) return { valid: false, message: "Informe um mínimo inteiro maior que zero." };
    if (!maximum) return { valid: false, message: "Informe um máximo inteiro maior que zero." };
    if (maximum === minimum) return { valid: false, message: "Use número exato quando mínimo e máximo forem iguais." };
    if (maximum < minimum) return { valid: false, message: "O máximo deve ser maior que o mínimo." };
    return { valid: true, message: "" };
  }
  if (!positiveInteger(exercise?.exactValue)) return { valid: false, message: "Informe uma quantidade inteira maior que zero." };
  return { valid: true, message: "" };
}

export function formatExercisePrescription(exercise) {
  const hasStructuredValue = exercise?.exactValue != null || exercise?.rangeMin != null || exercise?.rangeMax != null;
  if (!hasStructuredValue) return String(exercise?.repetitions || exercise?.prescription || "").trim();
  const mode = prescriptionMode(exercise);
  const unit = prescriptionUnit(exercise);
  const value = mode === "range" ? `${exercise.rangeMin}–${exercise.rangeMax}` : String(exercise.exactValue || "");
  const unitLabel = unit === "rep" ? "rep" : unit === "s" ? "s" : "m";
  return `${value}${unit === "s" ? "" : " "}${unitLabel}${exerciseLaterality(exercise) === "unilateral" ? " cada lado" : ""}`.trim();
}

export function exercisePrescriptionSummary(exercise) {
  const laterality = exerciseLaterality(exercise) === "unilateral" ? "UNILATERAL" : "BILATERAL";
  const mode = prescriptionMode(exercise) === "range" ? "FAIXA DE REPETIÇÕES" : "NÚMERO EXATO";
  return `${laterality} · ${mode}`;
}

export function normalizeStructuredPrescription(exercise) {
  const normalized = {
    ...exercise,
    laterality: exerciseLaterality(exercise),
    prescriptionMode: prescriptionMode(exercise),
    prescriptionUnit: prescriptionUnit(exercise),
  };
  return { ...normalized, repetitions: formatExercisePrescription(normalized) };
}

export function prescriptionFieldsFromCatalog(item, fallback = {}) {
  const structured = {
    ...fallback,
    catalogExerciseId: item.id,
    name: item.name,
    laterality: exerciseLaterality(item),
    prescriptionMode: prescriptionMode(item),
    prescriptionUnit: prescriptionUnit(item),
    exactValue: item.exactValue,
    rangeMin: item.rangeMin,
    rangeMax: item.rangeMax,
  };
  if (validateExercisePrescription(structured).valid) return normalizeStructuredPrescription(structured);
  return { ...structured, repetitions: item.prescription || fallback.repetitions || "" };
}
