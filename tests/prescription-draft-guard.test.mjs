import assert from "node:assert/strict";
import test from "node:test";
import { prescricaoDraftChanged, prescricaoNeedsExitWarning } from "../src/funcionalidades/treinos/protecao-rascunho-prescricao.mjs";
import { INITIAL_PERFIL_PIN, isPerfilPinValid } from "../src/funcionalidades/alunos/pin-perfil.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const ana = { student: "Ana", totalCycles: 6, workoutIds: ["a", "b"] };
const bia = { student: "Bia", totalCycles: 4, workoutIds: ["c"] };
const changed = overrides => ({ ...ana, ...overrides });
const guard = (overrides = {}) => prescricaoNeedsExitWarning({
  areaActive: true,
  role: "guild-master",
  currentDraft: ana,
  drafts: {},
  baselines: { Ana: ana, Bia: bia },
  editedStudents: new Set(),
  availableStudents: ["Ana", "Bia"],
  ...overrides,
});

test("PIN correto do Mestre redireciona sem proteção de prescrição", () => {
  assert.equal(isPerfilPinValid("0000", INITIAL_PERFIL_PIN), true);
  assert.equal(guard({ areaActive: false, role: "guild-master", currentDraft: changed({ workoutIds: ["a"] }) }), false);
});

test("PIN correto do Conselheiro redireciona sem proteção de prescrição", () => {
  assert.equal(isPerfilPinValid("0000", INITIAL_PERFIL_PIN), true);
  assert.equal(guard({ areaActive: false, role: "counselor", currentDraft: changed({ totalCycles: 8 }) }), false);
});

test("Praticante não recebe proteção administrativa", () => {
  assert.equal(guard({ role: "practitioner", editedStudents: new Set(["Ana"]), currentDraft: changed({ totalCycles: 8 }) }), false);
});

test("abrir Treinos, selecionar pelo alerta e carregar plano salvo não sujam rascunho", () => {
  assert.equal(guard(), false);
  assert.equal(guard({ currentDraft: bia }), false);
  assert.equal(guard({ currentDraft: changed({ workoutIds: ["a"] }) }), false);
  assert.equal(guard({ role: "counselor", currentDraft: changed({ totalCycles: 8 }) }), false);
});

test("adicionar, remover e reordenar treinos por ação manual ativam proteção", () => {
  for (const treinoIds of [["a", "b", "c"], ["a"], ["b", "a"]]) {
    assert.equal(guard({ editedStudents: new Set(["Ana"]), currentDraft: changed({ workoutIds: treinoIds }) }), true);
  }
});

test("alterar ciclos manualmente ativa proteção", () => {
  assert.equal(guard({ editedStudents: new Set(["Ana"]), currentDraft: changed({ totalCycles: 7 }) }), true);
});

test("cancelar saída preserva rascunho e guard", () => {
  const draft = changed({ workoutIds: ["b", "a"] });
  const drafts = { Ana: draft };
  assert.equal(guard({ editedStudents: new Set(["Ana"]), currentDraft: draft, drafts }), true);
  assert.deepEqual(drafts.Ana, draft);
});

test("reverter, limpar até a base ou salvar remove proteção", () => {
  assert.equal(prescricaoDraftChanged(ana, ana), false);
  assert.equal(guard({ editedStudents: new Set(["Ana"]), currentDraft: ana }), false);
  assert.equal(guard({ editedStudents: new Set(), currentDraft: changed({ workoutIds: [] }) }), false);
});

test("rascunhos de praticantes são independentes e só os realmente editados contam", () => {
  const biaDraft = { ...bia, totalCycles: 5 };
  assert.equal(guard({ currentDraft: ana, drafts: { Bia: biaDraft }, editedStudents: new Set(["Bia"]) }), true);
  assert.equal(guard({ currentDraft: ana, drafts: { Bia: biaDraft }, editedStudents: new Set() }), false);
  assert.equal(guard({ currentDraft: ana, drafts: { Bia: biaDraft }, editedStudents: new Set(["Bia"]), availableStudents: ["Ana"] }), false);
});

test("sair da área ou não montar o componente desliga proteção da prescrição", () => {
  assert.equal(guard({ areaActive: false, editedStudents: new Set(["Ana"]), currentDraft: changed({ totalCycles: 7 }) }), false);
});

test("interface marca apenas edições manuais e condiciona beforeunload à área", async () => {
  const page = await readAppSource();
  for (const fragment of [
    'areaActive: mountAdministrativePainel && adminAba === "workouts"',
    'editedStudents: prescricaoEditedAlunos.current',
    'if (!hasUnsavedNotaExercicio && !hasUnsavedPrescricao) return;',
    'function markPrescricaoEdited()',
    'markPrescricaoEdited();setPrescricaoCiclo({...prescricaoCiclo,totalCycles:',
    'delete prescricaoBaselines.current[confirmation.studentName]',
    'prescricaoEditedAlunos.current.delete(confirmation.studentName)',
    'window.location.assign',
    'queueMicrotask(() =>',
    'if (!cancelled && !prescricaoEditedAlunos.current.has(selected)) setPrescricaoCiclo(base)',
  ]) assert.ok(page.includes(fragment), fragment);
  const editSection = page.slice(page.indexOf("function markPrescricaoEdited()"), page.indexOf("function toggleAluno("));
  assert.ok(editSection.split("markPrescricaoEdited();").length >= 4);
  const loginSection = page.slice(page.indexOf("function submitPerfilPin("), page.indexOf("function enterDigit("));
  assert.equal(loginSection.includes("markPrescricaoEdited"), false);
});
