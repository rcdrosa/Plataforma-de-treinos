export const FREE_WORKOUT_SELECTION_SCHEMA_VERSION = 1;

const workoutLetters = ["A", "B", "C", "D"];

function validPlan(plan) {
  return plan && Array.isArray(plan.workoutIds) && plan.workoutIds.length > 0
    && Array.isArray(plan.completed)
    && Number.isInteger(plan.totalCycles) && plan.totalCycles > 0;
}

export function workoutPrescriptionSignature(practitionerId, plan) {
  if (typeof practitionerId !== "string" || !practitionerId || !validPlan(plan)) return null;
  const identity = typeof plan.updatedAt === "string" && plan.updatedAt
    ? plan.updatedAt
    : plan.assignedAt;
  if (typeof identity !== "string" || !identity) return null;
  return `${practitionerId}|${identity}|${plan.totalCycles}|${plan.workoutIds.map(encodeURIComponent).join("|")}`;
}

export function canChooseOwnWorkout({ role, authenticated, sessionPractitionerId, targetPractitionerId } = {}) {
  return role === "practitioner" && authenticated === true
    && typeof sessionPractitionerId === "string" && sessionPractitionerId === targetPractitionerId;
}

export function readFreeWorkoutSelection(profile, plan) {
  const selection = plan?.nextWorkoutSelection;
  if (!selection) return { state: "none", selection: null };
  if (Number.isInteger(selection.schemaVersion) && selection.schemaVersion > FREE_WORKOUT_SELECTION_SCHEMA_VERSION) {
    return { state: "future", selection: null, preserved: selection };
  }
  const signature = workoutPrescriptionSignature(profile?.id, plan);
  if (selection.schemaVersion !== FREE_WORKOUT_SELECTION_SCHEMA_VERSION
    || selection.practitionerId !== profile?.id
    || selection.prescriptionSignature !== signature
    || !plan.workoutIds.includes(selection.workoutId)
    || plan.completed.length >= plan.totalCycles * plan.workoutIds.length) {
    return { state: "invalid", selection: null };
  }
  return { state: "active", selection };
}

export function prepareFreeWorkoutSelection({ access, profile, plan, workoutId } = {}) {
  if (!canChooseOwnWorkout(access) || access.targetPractitionerId !== profile?.id) {
    return { applied: false, reason: "access-denied", plan };
  }
  if (!validPlan(plan)) return { applied: false, reason: "invalid-prescription", plan };
  if (plan.completed.length >= plan.totalCycles * plan.workoutIds.length) {
    return { applied: false, reason: "cycle-complete", plan };
  }
  if (typeof workoutId !== "string" || !plan.workoutIds.includes(workoutId)) {
    return { applied: false, reason: "workout-not-prescribed", plan };
  }
  const current = readFreeWorkoutSelection(profile, plan);
  if (current.state === "future") return { applied: false, reason: "future-version", plan };
  if (current.selection?.workoutId === workoutId) return { applied: false, reason: "unchanged", plan };
  const selection = {
    schemaVersion: FREE_WORKOUT_SELECTION_SCHEMA_VERSION,
    practitionerId: profile.id,
    prescriptionSignature: workoutPrescriptionSignature(profile.id, plan),
    workoutId,
  };
  return { applied: true, plan: { ...plan, nextWorkoutSelection: selection }, selection };
}

export function recommendedWorkoutId(plan) {
  if (!validPlan(plan)) return null;
  const completed = Array.isArray(plan.completed) ? plan.completed : [];
  const last = completed[completed.length - 1];
  const lastIndex = last?.workoutId ? plan.workoutIds.indexOf(last.workoutId) : -1;
  return plan.workoutIds[lastIndex >= 0 ? (lastIndex + 1) % plan.workoutIds.length : 0];
}

export function selectedOrRecommendedWorkoutId(profile, plan) {
  return readFreeWorkoutSelection(profile, plan).selection?.workoutId || recommendedWorkoutId(plan);
}

export function workoutLetterForId(plan, workoutId) {
  const index = plan?.workoutIds?.indexOf(workoutId) ?? -1;
  return index >= 0 ? workoutLetters[index] : "?";
}

function historyForCompletion(completion, history, usedHistoryIds) {
  if (completion.historyEntryId) {
    const exact = history.find(entry => entry.id === completion.historyEntryId);
    if (exact) { usedHistoryIds.add(exact.id); return exact; }
  }
  const match = history.find(entry => !usedHistoryIds.has(entry.id)
    && entry.date === completion.date
    && (!completion.workoutId || entry.workoutId === completion.workoutId));
  if (match) { usedHistoryIds.add(match.id); return match; }
  return null;
}

/** @param {{profile?: any, plan?: any, history?: any[]}} [input] */
export function projectCycleChronology({ profile, plan, history = [] } = {}) {
  if (!validPlan(plan)) return { total: 0, completedCount: 0, items: [], nextWorkoutId: null };
  const total = plan.totalCycles * plan.workoutIds.length;
  const usedHistoryIds = new Set();
  const completed = (Array.isArray(plan.completed) ? plan.completed : []).slice(0, total).map((completion, completionIndex) => {
    const entry = historyForCompletion(completion, history, usedHistoryIds);
    const workoutId = entry?.workoutId || completion.workoutId || null;
    return {
      kind: "completed",
      sessionId: entry?.id || completion.historyEntryId || `legacy-completion-${completionIndex}`,
      historyEntryId: entry?.id || completion.historyEntryId || null,
      workoutId,
      letter: workoutLetterForId(plan, workoutId) === "?" ? completion.workout : workoutLetterForId(plan, workoutId),
      date: entry?.date || completion.date,
      completedAt: entry?.completedAt || `${completion.date}T12:00:00.000Z`,
      originalIndex: completionIndex,
      completion,
    };
  }).sort((left, right) => left.completedAt.localeCompare(right.completedAt)
    || left.sessionId.localeCompare(right.sessionId)
    || left.originalIndex - right.originalIndex);
  const selection = readFreeWorkoutSelection(profile, plan).selection;
  const anchor = selection?.workoutId || recommendedWorkoutId(plan);
  const anchorIndex = Math.max(0, plan.workoutIds.indexOf(anchor));
  const future = Array.from({ length: Math.max(0, total - completed.length) }, (_, index) => {
    const workoutId = plan.workoutIds[(anchorIndex + index) % plan.workoutIds.length];
    return {
      kind: "future",
      workoutId,
      letter: workoutLetterForId(plan, workoutId),
      selected: Boolean(selection && index === 0),
      recommended: index === 0,
    };
  });
  return { total, completedCount: completed.length, items: [...completed, ...future], nextWorkoutId: anchor };
}

export function clearCompletedFreeWorkoutSelection(profile, plan, completedWorkoutId) {
  const read = readFreeWorkoutSelection(profile, plan);
  if (read.state !== "active" || read.selection.workoutId !== completedWorkoutId) return plan;
  const nextPlan = { ...plan };
  delete nextPlan.nextWorkoutSelection;
  return nextPlan;
}
