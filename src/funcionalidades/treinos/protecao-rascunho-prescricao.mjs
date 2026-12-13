export function prescricaoDraftChanged(draft, baseline) {
  return Boolean(draft && baseline && draft.student === baseline.student
    && (draft.totalCycles !== baseline.totalCycles
      || draft.workoutIds.join("|") !== baseline.workoutIds.join("|")));
}

export function prescricaoNeedsExitWarning({ areaActive, role, currentDraft, drafts, baselines, editedStudents: editedAlunos, availableStudents: availableAlunos }) {
  if (!areaActive || (role !== "guild-master" && role !== "counselor")) return false;
  const available = new Set(availableAlunos);
  const changed = draft => draft && available.has(draft.student)
    && editedAlunos.has(draft.student)
    && prescricaoDraftChanged(draft, baselines[draft.student]);
  return changed(currentDraft) || Object.values(drafts).some(changed);
}
