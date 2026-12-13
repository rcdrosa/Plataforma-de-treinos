import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { normalizePickerSearch, prescriptionPickerGroups } from "../app/prescription-picker.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const page = () => readAppSource();
const css = () => readFile(new URL("../app/globals.css", import.meta.url), "utf8");

test("busca ignora caixa e acentos sem alterar nomes", () => {
  const name = "Lendário Força";
  assert.equal(normalizePickerSearch(name), "lendario forca");
  assert.ok(normalizePickerSearch(name).includes(normalizePickerSearch("FORCA")));
  assert.equal(name, "Lendário Força");
});

test("Mestre e Conselheiro usam o mesmo fluxo com responsabilidade revalidada", async () => {
  const source = await page();
  for (const fragment of [
    "prescriptionPractitioners(adminStudents, currentRole, route.accessProfileId, teachers)",
    'adminTab === "workouts" && <TrainerWorkoutsTab',
    "canAccessPractitioner(currentRole, expectedAdministrativeId, target.id, teachers)",
    "canAccessPractitioner(currentRole, expectedAdministrativeId, item.id, teachers)",
    "completedCyclePlans.filter(([name]) => prescriptionStudents.some"
  ]) assert.ok(source.includes(fragment), fragment);
});

test("alerta seleciona o praticante e leva foco ao construtor", async () => {
  const source = await page();
  for (const fragment of ["onClick={() => { setView(\"prescribe\"); focusPrescriptionStudent(name); }}", "prescriptionSearchRef.current?.focus", "prescriptionSearchRef.current?.scrollIntoView"]) assert.ok(source.includes(fragment), fragment);
});

test("busca, nível, ordem, nomes longos e estados dos cartões", async () => {
  const source = await page();
  for (const fragment of [
    "prescriptionPickerGroups(sortedWorkoutLibrary, cyclePrescription.workoutIds, prescriptionSearch, prescriptionTier, normalizeWorkoutTier)",
    "selectedPickerWorkouts.map((workout, index)",
    "filteredPickerWorkouts.map(workout",
    "Nenhum treino encontrado", "Todos os níveis", "Limpar busca",
    "title={workout.name}", "aria-pressed={true}", "Na prescrição atual"
  ]) assert.ok(source.includes(fragment), fragment);
});

test("rascunhos locais separados e confirmação de saída", async () => {
  const source = await page();
  for (const fragment of [
    "prescriptionDrafts = useRef<Record<string",
    "prescriptionDrafts.current[cyclePrescription.student]",
    "if (prescriptionDrafts.current[name])",
    "delete prescriptionDrafts.current[confirmation.studentName]",
    "prescriptionEditedStudents.current.delete(confirmation.studentName)",
    "confirmPrescriptionExit()", "beforeunload", "clearPrescriptionSequence"
  ]) assert.ok(source.includes(fragment), fragment);
});

test("substituição, progresso e resumo final", async () => {
  const source = await page();
  for (const fragment of [
    "Esta prescrição substituirá a sequência ativa",
    "previous.completed.length",
    "pendingPrescriptionConfirmation.totalCycles * pendingPrescriptionConfirmation.workoutIds.length",
    "onClick={closePrescriptionConfirmation}"
  ]) assert.ok(source.includes(fragment), fragment);
});

test("foco e layout adaptado", async () => {
  const source = await css();
  for (const fragment of [
    "overflow-wrap:anywhere", ".prescription-actions{position:sticky",
    "@media(max-width:700px){.prescription-actions{position:static",
    "cycle-alert-actions button:focus-visible"
  ]) assert.ok(source.includes(fragment), fragment);
});

test("agrupador preserva A–D, exclui duplicados e combina filtros", () => {
  const workouts = [
    {id:"a", name:"Força", tier:"escudeiro"},
    {id:"b", name:"Lendário", tier:"lendario"},
    {id:"c", name:"Outra Força", tier:"aventureiro"}
  ];
  const original = JSON.stringify(workouts);
  const groups = prescriptionPickerGroups(workouts, ["c","a"], "FORCA", "aventureiro", tier => tier);
  assert.deepEqual(groups.selected.map(item => item.id), ["c","a"]);
  assert.deepEqual(groups.available, []);
  const all = prescriptionPickerGroups(workouts, ["a"], "lendario", "lendario", tier => tier);
  assert.deepEqual(all.available.map(item => item.id), ["b"]);
  assert.equal(JSON.stringify(workouts), original);
});
