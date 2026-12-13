import { realMetricProfiles } from "./test-scenarios.mjs";
import { completedAnnualRecords } from "./annual-frequency.mjs";

export function localMonthPrefix(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthlyTrainingDays(dates, date = new Date()) {
  const prefix = localMonthPrefix(date);
  return new Set((dates || []).filter(value => typeof value === "string" && value.startsWith(prefix))).size;
}

/** Datas (civis) dos treinos concluídos de um praticante: o mesmo critério do calendário do Perfil. */
export function completedTrainingDates(records) {
  return completedAnnualRecords(records).map(record => record.date);
}

/**
 * Ranking do Hall: dias treinados no mês, lidos do HISTÓRICO DE TREINOS (a mesma fonte do Perfil),
 * para o Hall e o Perfil nunca mostrarem números diferentes. `workoutHistory` é { nome: registros[] }.
 */
export function practitionerMonthlyRanking(profiles, workoutHistory, date = new Date()) {
  return realMetricProfiles(profiles)
    .filter(profile => (profile.role || "practitioner") === "practitioner" && profile.active && !profile.quarantined)
    .map(profile => ({ ...profile, points: monthlyTrainingDays(completedTrainingDates(workoutHistory?.[profile.name]), date) }))
    .sort((left, right) => right.points - left.points || left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" }));
}
