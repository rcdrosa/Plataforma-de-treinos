export const WORKOUT_TIERS = [
  { value: "escudeiro", label: "Escudeiro", description: "Fundamentos, adaptação e domínio inicial", accent: "#D2B56B", strong: "#B89543", border: "#7D6A37", soft: "rgba(210,181,107,.16)" },
  { value: "aventureiro", label: "Aventureiro", description: "Progressão, volume e novos desafios", accent: "#7DC6B8", strong: "#62AD9E", border: "#3F665F", soft: "rgba(48,105,94,.2)" },
  { value: "lendario", label: "Lendário", description: "Alta exigência e domínio avançado", accent: "#C7A6E4", strong: "#AA7AD0", border: "#66527A", soft: "rgba(94,66,116,.22)" },
];

export const TERRA_INSTITUTIONAL_ORANGE = "#D85F24";

export function normalizeWorkoutTier(value, fallback = "escudeiro") {
  return WORKOUT_TIERS.some(option => option.value === value) ? value : fallback;
}

export function workoutTierMeta(value) {
  const tier = normalizeWorkoutTier(value);
  return WORKOUT_TIERS.find(option => option.value === tier) || WORKOUT_TIERS[0];
}

export function historicalWorkoutTier(entry, templates = []) {
  if (WORKOUT_TIERS.some(option => option.value === entry?.workoutTier)) return entry.workoutTier;
  return normalizeWorkoutTier(templates.find(item => item.id === entry?.workoutId)?.tier);
}
