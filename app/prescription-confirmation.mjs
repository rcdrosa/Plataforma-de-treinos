export function buildPrescriptionConfirmation({ studentName, totalCycles, workoutIds, workoutLibrary }) {
  const cycles = Number(totalCycles);
  if (!String(studentName || "").trim() || !Number.isInteger(cycles) || cycles < 1 || cycles > 20 || !Array.isArray(workoutIds) || !Array.isArray(workoutLibrary)) return null;
  const orderedIds = [...new Set(workoutIds)].slice(0, 4);
  const workouts = orderedIds.map(id => workoutLibrary.find(workout => workout.id === id)).filter(Boolean);
  if (!workouts.length || workouts.length !== orderedIds.length) return null;
  return { studentName: String(studentName), totalCycles: cycles, workoutIds: workouts.map(workout => workout.id), workouts: structuredClone(workouts) };
}

export function prescriptionWorkoutNames(confirmation) {
  return (confirmation?.workouts || []).map(workout => workout.name);
}

export function prescriptionCountLabel(count) {
  return `${count} ${count === 1 ? "treino" : "treinos"}`;
}
