const numericLoadPattern = /^\s*(\d[\d.,]*)\s*(.*?)\s*$/;
const groupedBrazilianNumberPattern = /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/;
const simpleNumberPattern = /^\d+(?:[.,]\d+)?$/;

function normalizeExerciseLoadNumber(value) {
  const text = String(value).trim();
  if (groupedBrazilianNumberPattern.test(text)) return text.replaceAll(".", "").replace(",", ".");
  if (simpleNumberPattern.test(text)) return text.replace(",", ".");
  return null;
}

export function splitExerciseLoad(load) {
  const original = typeof load === "string" ? load : "";
  const match = original.match(numericLoadPattern);
  const number = match ? normalizeExerciseLoadNumber(match[1]) : null;
  if (!match || number === null) return { editable: false, number: "", reference: "", original };
  return { editable: true, number, reference: match[2], original };
}

export function validateExerciseLoadNumber(value) {
  const normalized = normalizeExerciseLoadNumber(value);
  if (normalized === null) {
    return { valid: false, message: "Informe um número válido e não negativo." };
  }
  const number = Number(normalized);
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
