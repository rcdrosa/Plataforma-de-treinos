export const DEFAULT_INITIAL_NIVEL = 1;

export function validateInitialNivel(value) {
  const normalized = String(value).trim();
  if (!/^\d+$/.test(normalized)) {
    return { valid: false, message: "Informe um nível inteiro igual ou maior que zero." };
  }
  const level = Number(normalized);
  if (!Number.isSafeInteger(level)) {
    return { valid: false, message: "Informe um nível inteiro igual ou maior que zero." };
  }
  if (level < DEFAULT_INITIAL_NIVEL) {
    return { valid: false, message: "Informe um nível inteiro igual ou maior que um." };
  }
  return { valid: true, level };
}

export function createAlunoWithNivel(profile, value) {
  const validation = validateInitialNivel(value);
  if (!validation.valid) return null;
  return { ...profile, level: DEFAULT_INITIAL_NIVEL };
}
