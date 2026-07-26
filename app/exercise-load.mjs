const numericLoadPattern = /^\s*(\d+(?:[.,]\d+)?)\s*(.*?)\s*$/;

export function splitExerciseLoad(load) {
  const original = typeof load === "string" ? load : "";
  const match = original.match(numericLoadPattern);
  if (!match) return { editable: false, number: "", reference: "", original };
  return { editable: true, number: match[1], reference: match[2], original };
}

export function validateExerciseLoadNumber(value) {
  const normalized = String(value).trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(normalized)) {
    return { valid: false, message: "Informe um número válido e não negativo." };
  }
  const number = Number(normalized.replace(",", "."));
  if (!Number.isFinite(number) || number < 0) {
    return { valid: false, message: "Informe um número válido e não negativo." };
  }
  return { valid: true, number };
}

export function replaceExerciseLoadNumber(load, value) {
  const parts = splitExerciseLoad(load);
  const validation = validateExerciseLoadNumber(value);
  if (!validation.valid || (parts.original && !parts.editable)) return null;
  const reference = parts.reference || "kg";
  return `${String(value).trim()} ${reference}`;
}
