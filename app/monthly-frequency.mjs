import { realMetricProfiles } from "./test-scenarios.mjs";

export function localMonthPrefix(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthlyTrainingDays(dates, date = new Date()) {
  const prefix = localMonthPrefix(date);
  return new Set((dates || []).filter(value => typeof value === "string" && value.startsWith(prefix))).size;
}

export function practitionerMonthlyRanking(profiles, trainingLog, date = new Date()) {
  return realMetricProfiles(profiles)
    .filter(profile => (profile.role || "practitioner") === "practitioner" && profile.active && !profile.quarantined)
    .map(profile => ({ ...profile, points: monthlyTrainingDays(trainingLog[profile.name], date) }))
    .sort((left, right) => right.points - left.points || left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" }));
}
