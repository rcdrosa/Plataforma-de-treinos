import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { calendarCountLabel, calendarMonth, calendarYears, entriesByDay, formatCalendarDate, shiftMonth } from "../app/training-calendar.mjs";
import { createPrescriptionSubstitution, substitutionsForPrescription } from "../app/prescription-customization.mjs";
import { historicalWorkoutTier, normalizeWorkoutTier, TERRA_INSTITUTIONAL_ORANGE, WORKOUT_TIERS, workoutTierMeta } from "../app/workout-tiers.mjs";
import { matchesPermanentDeleteConfirmation } from "../app/workout-operations.mjs";
import { isProfilePinValid } from "../app/profile-pin.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

test("categorias possuem uma fonte única e Escudeiro não reutiliza o laranja institucional", () => {
  assert.deepEqual(WORKOUT_TIERS.map(item => item.value), ["escudeiro", "aventureiro", "lendario"]);
  assert.equal(workoutTierMeta("escudeiro").accent.toUpperCase(), "#D2B56B");
  assert.notEqual(workoutTierMeta("escudeiro").accent.toUpperCase(), TERRA_INSTITUTIONAL_ORANGE);
  assert.equal(normalizeWorkoutTier("desconhecido"), "escudeiro");
});

test("categoria histórica preservada vence mudanças posteriores da Biblioteca e legado tem fallback", () => {
  const editedLibrary = [{ id: "workout-a", tier: "lendario" }];
  assert.equal(historicalWorkoutTier({ workoutId: "workout-a", workoutTier: "escudeiro" }, editedLibrary), "escudeiro");
  assert.equal(historicalWorkoutTier({ workoutId: "workout-a" }, editedLibrary), "lendario");
  assert.equal(historicalWorkoutTier({ workoutId: "ausente" }, editedLibrary), "escudeiro");
});

test("calendário trata viradas de ano, ano bissexto e quantidade por dia", () => {
  assert.deepEqual(shiftMonth({ year: 2026, month: 0 }, -1), { year: 2025, month: 11 });
  assert.deepEqual(shiftMonth({ year: 2025, month: 11 }, 1), { year: 2026, month: 0 });
  assert.equal(calendarMonth(2024, 1, []).totalDays, 29);
  assert.equal(calendarMonth(2025, 1, []).totalDays, 28);
  assert.equal(calendarMonth(2026, 3, []).totalDays, 30);
  assert.equal(calendarMonth(2026, 6, []).totalDays, 31);
  const entries = [{ id: "a", date: "2026-07-26" }, { id: "b", date: "2026-07-26" }, { id: "c", date: "2026-07-25" }];
  assert.equal(entriesByDay(entries, 2026, 6).get(26).length, 2);
  assert.equal(entriesByDay(entries, 2026, 7).size, 0);
});

test("calendário conta snapshots únicos e usa singular e plural corretos", () => {
  const entries = [
    { id: "snapshot-a", date: "2026-07-26", blocks: [{ id: "a" }, { id: "b" }] },
    { id: "snapshot-a", date: "2026-07-26", blocks: [{ id: "a" }, { id: "b" }] },
    { id: "snapshot-b", date: "2026-07-26", blocks: [{ id: "c" }] },
  ];
  const day = entriesByDay(entries, 2026, 6).get(26);
  assert.deepEqual(day.map(entry => entry.id), ["snapshot-a", "snapshot-b"]);
  assert.equal(calendarCountLabel(day.length), "2 treinos realizados");
  assert.equal(calendarCountLabel(1), "1 treino realizado");
});

test("data completa preserva preposições minúsculas em português", () => {
  assert.equal(formatCalendarDate(new Date(2026, 6, 26, 12)), "Domingo, 26 de julho de 2026");
});

test("anos do calendário começam no primeiro registro e terminam no atual", () => {
  assert.deepEqual(calendarYears([{ date: "2024-02-29" }, { date: "2026-07-26" }], new Date(2026, 7, 20)), [2024, 2025, 2026]);
  assert.deepEqual(calendarYears([], new Date(2026, 7, 20)), [2026]);
});

test("personalização fica vinculada à prescrição atual e não passa à seguinte", () => {
  const change = createPrescriptionSubstitution({ workoutId: "a", exerciseId: "terra", replacementName: "Stiff" }, "prescricao-1");
  assert.equal(substitutionsForPrescription([change], "a", "prescricao-1").length, 1);
  assert.equal(substitutionsForPrescription([change], "a", "prescricao-2").length, 0);
  assert.equal(substitutionsForPrescription([change], "b", "prescricao-1").length, 0);
});

test("exclusão permanente exige excluir e edição exige PIN correto do Mestre", () => {
  assert.equal(matchesPermanentDeleteConfirmation("errado"), false);
  assert.equal(matchesPermanentDeleteConfirmation("excluir"), true);
  assert.equal(isProfilePinValid("0000", "0000"), true);
  assert.equal(isProfilePinValid("1000", "0000"), false);
});

test("interface mantém fundos, aplica categorias e oferece proteções e calendário acessível", async () => {
  const [page, css, calendar, workoutHistory] = await Promise.all([
    readAppSource(),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../components/workout/TrainingCalendar.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/practitioners/PractitionerWorkoutHistory.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(css, /\.history-session-card\[class\*="tier-"\][^{]*\{[^}]*border-left/);
  assert.match(css, /\.workout-history-view\{background:transparent\}/);
  assert.match(page, /className=\{`app-shell \$\{screen === "workout" && profileTab !== "training" \? "practitioner-neutral-shell" : ""\}`\}/);
  assert.match(css, /\.app-shell\.practitioner-neutral-shell\s*\{\s*background:linear-gradient\(135deg,var\(--panel\),var\(--bg\) 65%\);\s*\}/);
  assert.doesNotMatch(css, /\.app-shell\.practitioner-neutral-shell[^}]*#312017/);
  assert.match(page, /className=\{`quest-panel \$\{profileTab === "training" \? `workout-tier-view \$\{currentWorkoutTier\}` : ""\}`\}/);
  assert.doesNotMatch(page, /workout-history-panel/);
  assert.doesNotMatch(css, /quest-panel\.workout-history-panel/);
  assert.match(css, /\.calendar-session-modal\{[^}]*overflow:auto[^}]*background:var\(--panel\)/);
  assert.match(css, /\.calendar-session-card\{[^}]*background:var\(--panel\)/);
  assert.match(css, /\.load-history-strip\{[^}]*overflow-y:hidden/);
  assert.match(css, /\.load-history-strip\{[^}]*overflow-x:auto/);
  assert.match(css, /\.previous-load\{[^}]*flex:0 0 112px[^}]*height:72px/);
  assert.match(css, /\.previous-load small,\.previous-load b\{[^}]*text-overflow:clip[^}]*white-space:nowrap/);
  assert.match(page, /\[\.\.\.history\]\.reverse\(\)/);
  assert.match(page, /"execução anterior mais recente" : "execução anterior"/);
  assert.match(page, /positionLatestLoadInView\(stripRef\.current\)/);
  assert.doesNotMatch(page, /scrollTo\(\{ left: strip\.scrollWidth, behavior: "smooth" \}\)/);
  assert.match(page, /appStorage\.setItem\("rpg-terra-exercise-loads", JSON\.stringify\(nextLoadHistory\)\)/);
  assert.doesNotMatch(css, /\.calendar-session-modal h2\{[^}]*text-transform:capitalize/);
  assert.match(css, /#d2b56b/i);
  assert.match(page, /workout-tier-view \$\{currentWorkoutTier\}/);
  assert.match(workoutHistory, /history-session-card tier-\$\{tier\}/);
  assert.match(page, /<PractitionerWorkoutHistory/);
  assert.match(page, /historyDeleteStep === "initial"/);
  assert.match(page, /matchesPermanentDeleteConfirmation\(historyDeleteConfirmation\)/);
  assert.match(page, /exerciseEdit\.step === "master-pin"/);
  assert.match(page, /studentPrescriptionSignature/);
  assert.match(calendar, /aria-label="Selecionar mês"/);
  assert.match(calendar, /aria-label="Selecionar ano"/);
  assert.match(calendar, /Mês atual/);
  assert.match(calendar, /event\.key === "Escape"/);
  assert.match(calendar, /entry\.blocks\.map/);
  assert.doesNotMatch(calendar, /deleteWorkoutHistory/);
});
