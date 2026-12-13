// Decisão D-06 (redesenho Grimório): o praticante não exclui registro de treino.
// Só o Mestre, no modo assistido (que usa a tela do praticante), mantém o "Excluir registro" de antes;
// a consulta somente leitura do Mestre continua igual e sem excluir.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("D-06: o Registro do praticante só recebe a ação de excluir no modo Mestre assistido", async () => {
  const [history, screen] = await Promise.all([
    read("components/practitioners/PractitionerWorkoutHistory.tsx"),
    read("components/screens/PractitionerScreen.tsx"),
  ]);
  const historyCall = screen.split("<PractitionerWorkoutHistory")[1].split("/>")[0];
  assert.equal((historyCall.match(/onDelete=/g) || []).length, 1);
  assert.match(historyCall, /onDelete=\{assistedAccessActive \? \(entry,button\)=>\{historyDeleteTriggerRef\.current=button;setPendingHistoryDelete\(entry\.id\);setHistoryDeleteStep\("initial"\);setHistoryDeleteConfirmation\(""\);setHistoryNotice\(""\)\} : undefined\}/);
  assert.match(history, /onDelete\?:\(entry:WorkoutHistoryEntry,button:HTMLButtonElement\)=>void/);
  assert.match(history, /\{onDelete&&<button type="button" className="gr-link gr-link-danger history-delete-button" onClick=\{e=>onDelete\(entry,e\.currentTarget\)\}>Excluir registro<\/button>\}/);
  assert.equal((history.match(/Excluir registro/g) || []).length, 1);
  assert.match(history, /onDelete\?"Modo Mestre: este registro pode ser excluído\.":"Este registro é somente leitura\."/);
  assert.match(history, /Cada treino concluído fica salvo aqui e não pode ser alterado\./);
});

test("D-06: a janela de exclusão continua montada (usada só pelo Mestre assistido)", async () => {
  const page = await read("app/page.tsx");
  assert.match(page, /<HistoryDeleteModal ctx=\{ctx\} \/>/);
  assert.match(page, /\{screen === "workout" && !assistedAccessInvalid && <PractitionerScreen ctx=\{ctx\} \/>\}/);
  assert.equal((page.match(/<PractitionerScreen /g) || []).length, 1);
});

test("D-06: a consulta somente leitura do Mestre continua igual e sem excluir", async () => {
  const consultation = await read("components/practitioners/MasterReadOnlyConsultation.tsx");
  assert.doesNotMatch(consultation, /onDelete|Excluir|deleteWorkoutHistoryEntry/);
  assert.match(consultation, /CONSULTA DO MESTRE · SOMENTE LEITURA/);
  assert.match(consultation, /Nenhuma sessão de praticante foi criada\./);
});
