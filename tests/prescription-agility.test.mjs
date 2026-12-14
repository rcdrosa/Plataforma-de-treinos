import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { normalizePickerSearch, prescricaoPickerGroups } from "../src/funcionalidades/treinos/seletor-prescricao.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const page = () => readAppSource();
const css = () => readFile(new URL("../src/app/globals.css", import.meta.url), "utf8");

test("busca ignora caixa e acentos sem alterar nomes", () => {
  const name = "Lendário Força";
  assert.equal(normalizePickerSearch(name), "lendario forca");
  assert.ok(normalizePickerSearch(name).includes(normalizePickerSearch("FORCA")));
  assert.equal(name, "Lendário Força");
});

test("Mestre e Conselheiro usam o mesmo fluxo com responsabilidade revalidada", async () => {
  const source = await page();
  for (const fragment of [
    "prescriptionPractitioners(adminAlunos, currentRole, route.accessProfileId, treinadores)",
    'adminAba === "workouts" && <AbaTreinosTreinador',
    "canAccessAluno(currentRole, expectedAdministrativeId, target.id, treinadores)",
    "canAccessAluno(currentRole, expectedAdministrativeId, item.id, treinadores)",
    "completedPlanosCiclo.filter(([name]) => prescriptionStudents.some"
  ]) assert.ok(source.includes(fragment), fragment);
});

test("alerta seleciona o praticante e leva foco ao construtor", async () => {
  const source = await page();
  for (const fragment of ["onClick={() => { setView(\"prescribe\"); focusAlunoPrescricao(name); }}", "prescricaoSearchRef.current?.focus", "prescricaoSearchRef.current?.scrollIntoView"]) assert.ok(source.includes(fragment), fragment);
});

test("busca, nível, ordem, nomes longos e estados dos cartões", async () => {
  const source = await page();
  for (const fragment of [
    "prescricaoPickerGroups(sortedBibliotecaTreinos, prescricaoCiclo.workoutIds, prescricaoSearch, nivelPrescricao, normalizeNivelTreino)",
    "selectedPickerTreinos.map((workout, index)",
    "filteredPickerTreinos.map(workout",
    "Nenhum treino encontrado", "Todos os níveis", "Limpar busca",
    "title={workout.name}", "aria-pressed={true}", "Na prescrição atual"
  ]) assert.ok(source.includes(fragment), fragment);
});

test("rascunhos locais separados e confirmação de saída", async () => {
  const source = await page();
  for (const fragment of [
    "prescricaoDrafts = useRef<Record<string",
    "prescricaoDrafts.current[prescricaoCiclo.student]",
    "if (prescricaoDrafts.current[name])",
    "delete prescricaoDrafts.current[confirmation.studentName]",
    "prescricaoEditedAlunos.current.delete(confirmation.studentName)",
    "confirmPrescricaoExit()", "beforeunload", "clearSequenciaPrescricao"
  ]) assert.ok(source.includes(fragment), fragment);
});

test("substituição, progresso e resumo final", async () => {
  const source = await page();
  for (const fragment of [
    "Esta prescrição substituirá a sequência ativa",
    "previous.completed.length",
    "pendingPrescricaoConfirmation.totalCycles * pendingPrescricaoConfirmation.workoutIds.length",
    "onClick={closePrescricaoConfirmation}"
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
  const treinos = [
    {id:"a", name:"Força", tier:"escudeiro"},
    {id:"b", name:"Lendário", tier:"lendario"},
    {id:"c", name:"Outra Força", tier:"aventureiro"}
  ];
  const original = JSON.stringify(treinos);
  const groups = prescricaoPickerGroups(treinos, ["c","a"], "FORCA", "aventureiro", tier => tier);
  assert.deepEqual(groups.selected.map(item => item.id), ["c","a"]);
  assert.deepEqual(groups.available, []);
  const all = prescricaoPickerGroups(treinos, ["a"], "lendario", "lendario", tier => tier);
  assert.deepEqual(all.available.map(item => item.id), ["b"]);
  assert.equal(JSON.stringify(treinos), original);
});
