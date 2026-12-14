const numericCargaPattern = /^\s*(\d[\d.,]*)\s*(.*?)\s*$/;
const groupedBrazilianNumberPattern = /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/;
const simpleNumberPattern = /^\d+(?:[.,]\d+)?$/;

function normalizeCargaExercicioNumber(value) {
  const text = String(value).trim();
  if (groupedBrazilianNumberPattern.test(text)) return text.replaceAll(".", "").replace(",", ".");
  if (simpleNumberPattern.test(text)) return text.replace(",", ".");
  return null;
}

export function splitCargaExercicio(load) {
  const original = typeof load === "string" ? load : "";
  const match = original.match(numericCargaPattern);
  const number = match ? normalizeCargaExercicioNumber(match[1]) : null;
  if (!match || number === null) return { editable: false, number: "", reference: "", original };
  return { editable: true, number, reference: match[2], original };
}

export function validateCargaExercicioNumber(value) {
  const normalized = normalizeCargaExercicioNumber(value);
  if (normalized === null) {
    return { valid: false, message: "Informe um número válido e não negativo." };
  }
  const number = Number(normalized);
  if (!Number.isFinite(number) || number < 0) {
    return { valid: false, message: "Informe um número válido e não negativo." };
  }
  return { valid: true, number };
}

export function replaceCargaExercicioNumber(load, value) {
  const parts = splitCargaExercicio(load);
  const validation = validateCargaExercicioNumber(value);
  if (!validation.valid || (parts.original && !parts.editable)) return null;
  const reference = parts.reference || "kg";
  return `${String(value).trim()} ${reference}`;
}
