// studentId: o aluno da prescrição (é por ele que o plano é gravado). studentName: só o nome mostrado.
export function buildPrescricaoConfirmation({ studentId = "", studentName, totalCycles: totalCiclos, workoutIds: treinoIds, workoutLibrary: bibliotecaTreinos }) {
  const ciclos = Number(totalCiclos);
  if (!String(studentName || "").trim() || !Number.isInteger(ciclos) || ciclos < 1 || ciclos > 20 || !Array.isArray(treinoIds) || !Array.isArray(bibliotecaTreinos)) return null;
  const orderedIds = [...new Set(treinoIds)].slice(0, 4);
  const treinos = orderedIds.map(id => bibliotecaTreinos.find(workout => workout.id === id)).filter(Boolean);
  if (!treinos.length || treinos.length !== orderedIds.length) return null;
  return { studentId: String(studentId || ""), studentName: String(studentName), totalCycles: ciclos, workoutIds: treinos.map(workout => workout.id), workouts: structuredClone(treinos) };
}

export function treinoPrescricaoNomes(confirmation) {
  return (confirmation?.workouts || []).map(workout => workout.name);
}

export function prescricaoCountLabel(count) {
  return `${count} ${count === 1 ? "treino" : "treinos"}`;
}
