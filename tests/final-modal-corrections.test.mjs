import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { closeDialogAndRestoreFocus, closeOnDirectBackdrop } from "../src/compartilhado/ui/interacoes-modal.mjs";
import { formatPrescricaoExercicio, validatePrescricaoExercicio } from "../src/funcionalidades/treinos/prescricao-exercicio.mjs";
import { isPerfilPinValid } from "../src/funcionalidades/alunos/pin-perfil.mjs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const calendario = readFileSync(new URL("../src/funcionalidades/acompanhamento/componentes/CalendarioTreinos.tsx", import.meta.url), "utf8");

test("backdrop do calendário fecha somente na interação direta e preserva snapshots", () => {
  const snapshots = [{ id: "snapshot-1", blocks: [{ id: "block-1" }] }];
  const before = structuredClone(snapshots);
  let closes = 0;
  const backdrop = {};

  assert.equal(closeOnDirectBackdrop({ target: backdrop, currentTarget: backdrop }, () => closes++), true);
  for (const target of [{ role: "dialog" }, { role: "card" }, { role: "scrollbar" }]) {
    assert.equal(closeOnDirectBackdrop({ target, currentTarget: backdrop }, () => closes++), false);
  }
  assert.equal(closes, 1);
  assert.deepEqual(snapshots, before);
});

test("X e Escape compartilham fechamento e devolvem foco ao dia disparador", () => {
  let closes = 0;
  let focused = 0;
  const opener = { focus: () => focused++ };
  const schedule = callback => callback();

  closeDialogAndRestoreFocus(() => closes++, opener, schedule);
  closeDialogAndRestoreFocus(() => closes++, opener, schedule);
  assert.deepEqual({ closes, focused }, { closes: 2, focused: 2 });
  assert.match(calendario, /event\.key === "Escape"\) closeSelectedDay\(\)/);
  assert.match(calendario, /onClick=\{closeSelectedDay\}/);
  assert.match(calendario, /openerRef\.current=event\.currentTarget/);
});

test("modal de substituição usa duas áreas horizontais e empilha sem overflow horizontal", () => {
  assert.match(css, /\.exercise-edit-modal\{[^}]*width:min\(740px,100%\)[^}]*overflow-x:hidden[^}]*overflow-y:auto/);
  assert.match(css, /\.exercise-replacement-form\{grid-template-columns:minmax\(250px,\.9fr\) minmax\(340px,1\.1fr\)/);
  assert.match(css, /@media\(max-width:700px\)[^{]*\{[^}]*\.exercise-edit-backdrop\{padding:12px\}[^}]*\.exercise-edit-modal\{[^}]*width:100%/);
  assert.match(css, /\.exercise-replacement-form\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.exercise-edit-actions\{display:flex;justify-content:flex-end/);
});

test("prescrição mantém regras funcionais e PIN durante a mudança visual", () => {
  const exact = { laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "rep", exactValue: 8 };
  const range = { laterality: "unilateral", prescriptionMode: "range", prescriptionUnit: "rep", rangeMin: 4, rangeMax: 6 };
  const seconds = { laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "s", exactValue: 30 };
  const meters = { laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "m", exactValue: 100 };

  assert.equal(formatPrescricaoExercicio(exact), "8 rep");
  assert.equal(formatPrescricaoExercicio(range), "4–6 rep cada lado");
  assert.equal(formatPrescricaoExercicio(seconds), "30s");
  assert.equal(formatPrescricaoExercicio(meters), "100 m");
  assert.equal(validatePrescricaoExercicio({ ...seconds, prescriptionMode: "range" }).valid, false);
  assert.equal(isPerfilPinValid("0000", "0000"), true);
  assert.equal(isPerfilPinValid("9999", "0000"), false);
});
