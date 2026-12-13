export const normalizePickerSearch = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();

export function prescricaoPickerGroups(treinos, selectedIds, search, tier, normalizeNivel) {
  const byId = new Map(treinos.map(workout => [workout.id, workout]));
  const selected = selectedIds.map(id => byId.get(id)).filter(Boolean);
  const selectedSet = new Set(selectedIds);
  const query = normalizePickerSearch(search);
  const available = treinos.filter(workout => !selectedSet.has(workout.id)
    && normalizePickerSearch(workout.name).includes(query)
    && (tier === "all" || normalizeNivel(workout.tier) === tier));
  return { selected, available };
}
