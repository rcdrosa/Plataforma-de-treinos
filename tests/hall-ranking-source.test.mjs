// Ranking do Hall (decisão (c) do redesenho): lê a MESMA fonte do Perfil, o histórico de treinos,
// com o mesmo critério de "dia treinado" (treino concluído, data civil), para os dois números
// nunca se contradizerem. Nada é gravado ou apagado: só muda o que o ranking lê.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { practitionerMonthlyRanking } from "../app/monthly-frequency.mjs";
import { monthView } from "../app/annual-frequency.mjs";

const december = new Date(2026, 11, 14);
const done = (id, date, extra = {}) => ({ id, date, completedAt: `${date}T10:00:00.000Z`, workoutId: "w1", workoutName: "Treino A", ...extra });
const ana = { id: "p-ana", name: "Ana", role: "practitioner", active: true, quarantined: false };
const bia = { id: "p-bia", name: "Bia", role: "practitioner", active: true, quarantined: false };

// como nos dados de demonstração: o registro antigo (trainingLog) dizia 7 dias em dezembro,
// mas o histórico que o Perfil mostra tinha 2 treinos, ambos em julho
const trainingLog = { Ana: ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"] };
const workoutHistory = {
  Ana: [done("h1", "2026-07-26"), done("h2", "2026-07-26")],
  Bia: [
    done("h3", "2026-12-01"), done("h4", "2026-12-01"), done("h5", "2026-12-03"),
    done("h6", "2026-12-04", { completed: false }), // não concluído: o Perfil não conta
    done("h7", "2026-11-30"),
  ],
};
const profileDaysInMonth = (records, date) => monthView(date.getFullYear(), date.getMonth(), records).days.filter((day) => day.count > 0).length;

test("ranking do Hall conta os mesmos dias que o calendário do Perfil, a partir do histórico de treinos", () => {
  const ranking = practitionerMonthlyRanking([ana, bia], workoutHistory, december);
  const points = Object.fromEntries(ranking.map((item) => [item.name, item.points]));
  assert.equal(points.Ana, profileDaysInMonth(workoutHistory.Ana, december));
  assert.equal(points.Bia, profileDaysInMonth(workoutHistory.Bia, december));
  assert.deepEqual(points, { Ana: 0, Bia: 2 });
  assert.deepEqual(ranking.map((item) => item.name), ["Bia", "Ana"]);
});

test("o registro antigo (trainingLog) não influencia mais o ranking", () => {
  const fromLog = practitionerMonthlyRanking([ana], trainingLog, december);
  assert.equal(fromLog[0].points, 0, "listas de datas soltas não são registros de treino concluído");
});

test("histórico ausente ou ilegível dá zero, sem erro e sem alterar o objeto recebido", () => {
  const frozen = Object.freeze({ Ana: Object.freeze([Object.freeze(done("h1", "2026-12-02"))]), Bia: "texto solto" });
  const ranking = practitionerMonthlyRanking([ana, bia, { ...ana, id: "p-caio", name: "Caio" }], frozen, december);
  assert.deepEqual(ranking.map((item) => [item.name, item.points]), [["Ana", 1], ["Bia", 0], ["Caio", 0]]);
});

test("o Hall usa o histórico de treinos e espera ele carregar antes de mostrar números", async () => {
  const controller = await readFile(new URL("../app/hooks/use-app-controller.tsx", import.meta.url), "utf8");
  assert.match(controller, /const ranking = useMemo\(\(\) => \(workoutHistoryLoaded \? practitionerMonthlyRanking\(adminStudents, workoutHistory\) : \[\]\) as RankedPractitioner\[\], \[adminStudents, workoutHistory, workoutHistoryLoaded\]\);/);
  assert.doesNotMatch(controller, /practitionerMonthlyRanking\(adminStudents, trainingLog\)/);
  assert.match(controller, /setWorkoutHistory\(cachedHistory\);\s*setWorkoutHistoryLoaded\(true\);/);
});
