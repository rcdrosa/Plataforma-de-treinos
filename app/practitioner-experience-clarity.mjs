export function prescricaoProgressLabel(completed = 0, total = 0) {
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeCompleted = Math.min(safeTotal, Math.max(0, Number(completed) || 0));
  return `${safeCompleted} de ${safeTotal} ${safeTotal === 1 ? "sessão concluída" : "sessões concluídas"}`;
}

export function semanalChartDensity(total = 0) {
  const count = Math.max(0, Number(total) || 0);
  return count === 0 ? "empty" : count <= 4 ? "sparse" : "regular";
}

export function recentTreinoStatus(entry, conclusao) {
  if (conclusao?.kind !== "partial") return "Treino concluído";
  const completed = conclusao.completedBlockIds?.length || 0;
  const total = conclusao.totalBlockCount || 0;
  return `Parcial · ${completed} de ${total} blocos`;
}

export function executionCargaSubmissionAllowed(draft, validation, busy = false) {
  return !busy && (!String(draft ?? "").trim() || validation?.valid === true);
}

export function latestCargaScrollTarget(element) {
  if (!element) return null;
  const scrollWidth = Number(element.scrollWidth) || 0;
  const clientWidth = Number(element.clientWidth) || 0;
  return scrollWidth > clientWidth ? scrollWidth - clientWidth : null;
}

export function positionLatestCargaInView(element) {
  const target = latestCargaScrollTarget(element);
  if (target === null) return false;
  element.scrollLeft = target;
  return true;
}
export function registroCargaIdentity(entry) {
  return typeof entry?.recordedAt === "string" && entry.recordedAt.trim()
    ? `recorded:${entry.recordedAt.trim()}`
    : null;
}

export function previousExecutionCargas(entries, currentExecutionRegistroIds = []) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  const currentIds = new Set(currentExecutionRegistroIds);
  return entries.filter(entry => {
    const identity = registroCargaIdentity(entry);
    return identity === null || !currentIds.has(identity);
  });
}
