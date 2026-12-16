import { realMetricPerfis } from "../gamificacao/cenarios-teste.mjs";
import { completedRegistrosAnuais } from "./frequencia-anual.mjs";
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";

export function localMonthPrefix(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function treinoMensalDays(dates, date = new Date()) {
  const prefix = localMonthPrefix(date);
  return new Set((dates || []).filter(value => typeof value === "string" && value.startsWith(prefix))).size;
}

/** Datas (civis) dos treinos concluídos de um praticante: o mesmo critério do calendário do Perfil. */
export function completedTreinoDates(registros) {
  return completedRegistrosAnuais(registros).map(registro => registro.date);
}

/**
 * Ranking do Hall: dias treinados no mês, lidos do HISTÓRICO DE TREINOS (a mesma fonte do Perfil),
 * para o Hall e o Perfil nunca mostrarem números diferentes. `workoutHistory` é { id do aluno: registros[] }.
 */
export function mensalAlunoRanking(perfis, historicoTreinos, date = new Date()) {
  return realMetricPerfis(perfis)
    .filter(profile => (profile.role || "practitioner") === "practitioner" && profile.active && !profile.quarantined)
    .map(profile => ({ ...profile, points: treinoMensalDays(completedTreinoDates(propriaDe(historicoTreinos, profile.id)), date) }))
    .sort((left, right) => right.points - left.points || left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" }));
}
