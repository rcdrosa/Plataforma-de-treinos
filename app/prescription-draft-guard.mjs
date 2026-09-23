export function prescriptionDraftChanged(draft, baseline) {
  return Boolean(draft && baseline && draft.student === baseline.student
    && (draft.totalCycles !== baseline.totalCycles
      || draft.workoutIds.join("|") !== baseline.workoutIds.join("|")));
}

export function prescriptionNeedsExitWarning({ areaActive, role, currentDraft, drafts, baselines, editedStudents, availableStudents }) {
  if (!areaActive || (role !== "guild-master" && role !== "counselor")) return false;
  const available = new Set(availableStudents);
  const changed = draft => draft && available.has(draft.student)
    && editedStudents.has(draft.student)
    && prescriptionDraftChanged(draft, baselines[draft.student]);
  return changed(currentDraft) || Object.values(drafts).some(changed);
}
