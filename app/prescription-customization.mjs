export function substitutionsForPrescription(substitutions, workoutId, prescriptionId) {
  return (substitutions || []).filter(change => change.workoutId === workoutId && (!change.prescriptionId || change.prescriptionId === prescriptionId));
}

export function createPrescriptionSubstitution(change, prescriptionId) {
  return { ...change, prescriptionId };
}
