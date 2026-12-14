export const FREE_TREINO_SELECTION_SCHEMA_VERSION = 1;

const letrasTreino = ["A", "B", "C", "D"];

function validPlan(plan) {
  return plan && Array.isArray(plan.workoutIds) && plan.workoutIds.length > 0
    && Array.isArray(plan.completed)
    && Number.isInteger(plan.totalCycles) && plan.totalCycles > 0;
}

export function prescricaoTreinoSignature(practitionerId, plan) {
  if (typeof practitionerId !== "string" || !practitionerId || !validPlan(plan)) return null;
  const identity = typeof plan.updatedAt === "string" && plan.updatedAt
    ? plan.updatedAt
    : plan.assignedAt;
  if (typeof identity !== "string" || !identity) return null;
  return `${practitionerId}|${identity}|${plan.totalCycles}|${plan.workoutIds.map(encodeURIComponent).join("|")}`;
}

export function canChooseOwnTreino({ role, authenticated, sessionPractitionerId: sessionAlunoId, targetPractitionerId: targetAlunoId } = {}) {
  return role === "practitioner" && authenticated === true
    && typeof sessionAlunoId === "string" && sessionAlunoId === targetAlunoId;
}

export function readFreeTreinoSelection(profile, plan) {
  const selection = plan?.nextWorkoutSelection;
  if (!selection) return { state: "none", selection: null };
  if (Number.isInteger(selection.schemaVersion) && selection.schemaVersion > FREE_TREINO_SELECTION_SCHEMA_VERSION) {
    return { state: "future", selection: null, preserved: selection };
  }
  const signature = prescricaoTreinoSignature(profile?.id, plan);
  if (selection.schemaVersion !== FREE_TREINO_SELECTION_SCHEMA_VERSION
    || selection.practitionerId !== profile?.id
    || selection.prescriptionSignature !== signature
    || !plan.workoutIds.includes(selection.workoutId)
    || plan.completed.length >= plan.totalCycles * plan.workoutIds.length) {
    return { state: "invalid", selection: null };
  }
  return { state: "active", selection };
}

export function prepareFreeTreinoSelection({ access, profile, plan, workoutId: treinoId } = {}) {
  if (!canChooseOwnTreino(access) || access.targetPractitionerId !== profile?.id) {
    return { applied: false, reason: "access-denied", plan };
  }
  if (!validPlan(plan)) return { applied: false, reason: "invalid-prescription", plan };
  if (plan.completed.length >= plan.totalCycles * plan.workoutIds.length) {
    return { applied: false, reason: "cycle-complete", plan };
  }
  if (typeof treinoId !== "string" || !plan.workoutIds.includes(treinoId)) {
    return { applied: false, reason: "workout-not-prescribed", plan };
  }
  const current = readFreeTreinoSelection(profile, plan);
  if (current.state === "future") return { applied: false, reason: "future-version", plan };
  if (current.selection?.workoutId === treinoId) return { applied: false, reason: "unchanged", plan };
  const selection = {
    schemaVersion: FREE_TREINO_SELECTION_SCHEMA_VERSION,
    practitionerId: profile.id,
    prescriptionSignature: prescricaoTreinoSignature(profile.id, plan),
    workoutId: treinoId,
  };
  return { applied: true, plan: { ...plan, nextWorkoutSelection: selection }, selection };
}

export function recommendedTreinoId(plan) {
  if (!validPlan(plan)) return null;
  const completed = Array.isArray(plan.completed) ? plan.completed : [];
  const last = completed[completed.length - 1];
  const lastIndex = last?.workoutId ? plan.workoutIds.indexOf(last.workoutId) : -1;
  return plan.workoutIds[lastIndex >= 0 ? (lastIndex + 1) % plan.workoutIds.length : 0];
}

export function selectedOrRecommendedTreinoId(profile, plan) {
  return readFreeTreinoSelection(profile, plan).selection?.workoutId || recommendedTreinoId(plan);
}

export function letraTreinoForId(plan, treinoId) {
  const index = plan?.workoutIds?.indexOf(treinoId) ?? -1;
  return index >= 0 ? letrasTreino[index] : "?";
}

function historicoForConclusao(conclusao, history, usedHistoricoIds) {
  if (conclusao.historyEntryId) {
    const exact = history.find(entry => entry.id === conclusao.historyEntryId);
    if (exact) { usedHistoricoIds.add(exact.id); return exact; }
  }
  const match = history.find(entry => !usedHistoricoIds.has(entry.id)
    && entry.date === conclusao.date
    && (!conclusao.workoutId || entry.workoutId === conclusao.workoutId));
  if (match) { usedHistoricoIds.add(match.id); return match; }
  return null;
}

/** @param {{profile?: any, plan?: any, history?: any[]}} [input] */
export function projectCicloChronology({ profile, plan, history = [] } = {}) {
  if (!validPlan(plan)) return { total: 0, completedCount: 0, items: [], nextWorkoutId: null };
  const total = plan.totalCycles * plan.workoutIds.length;
  const usedHistoricoIds = new Set();
  const completed = (Array.isArray(plan.completed) ? plan.completed : []).slice(0, total).map((conclusao, conclusaoIndex) => {
    const entry = historicoForConclusao(conclusao, history, usedHistoricoIds);
    const treinoId = entry?.workoutId || conclusao.workoutId || null;
    return {
      kind: "completed",
      sessionId: entry?.id || conclusao.historyEntryId || `legacy-completion-${conclusaoIndex}`,
      historyEntryId: entry?.id || conclusao.historyEntryId || null,
      workoutId: treinoId,
      letter: letraTreinoForId(plan, treinoId) === "?" ? conclusao.workout : letraTreinoForId(plan, treinoId),
      date: entry?.date || conclusao.date,
      completedAt: entry?.completedAt || `${conclusao.date}T12:00:00.000Z`,
      originalIndex: conclusaoIndex,
      completion: conclusao,
    };
  }).sort((left, right) => left.completedAt.localeCompare(right.completedAt)
    || left.sessionId.localeCompare(right.sessionId)
    || left.originalIndex - right.originalIndex);
  const selection = readFreeTreinoSelection(profile, plan).selection;
  const anchor = selection?.workoutId || recommendedTreinoId(plan);
  const anchorIndex = Math.max(0, plan.workoutIds.indexOf(anchor));
  const future = Array.from({ length: Math.max(0, total - completed.length) }, (_, index) => {
    const treinoId = plan.workoutIds[(anchorIndex + index) % plan.workoutIds.length];
    return {
      kind: "future",
      workoutId: treinoId,
      letter: letraTreinoForId(plan, treinoId),
      selected: Boolean(selection && index === 0),
      recommended: index === 0,
    };
  });
  return { total, completedCount: completed.length, items: [...completed, ...future], nextWorkoutId: anchor };
}

export function clearCompletedFreeTreinoSelection(profile, plan, completedTreinoId) {
  const read = readFreeTreinoSelection(profile, plan);
  if (read.state !== "active" || read.selection.workoutId !== completedTreinoId) return plan;
  const nextPlan = { ...plan };
  delete nextPlan.nextWorkoutSelection;
  return nextPlan;
}
