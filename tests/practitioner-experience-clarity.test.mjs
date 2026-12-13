import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { executionLoadSubmissionAllowed, prescriptionProgressLabel, recentWorkoutStatus, weeklyChartDensity } from "../app/practitioner-experience-clarity.mjs";
import { validateExerciseLoadNumber } from "../app/exercise-load.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

test("progresso da prescrição descreve zero, parcial, completo e singular",()=>{
  assert.equal(prescriptionProgressLabel(0,18),"0 de 18 sessões concluídas");
  assert.equal(prescriptionProgressLabel(1,18),"1 de 18 sessões concluídas");
  assert.equal(prescriptionProgressLabel(18,18),"18 de 18 sessões concluídas");
  assert.equal(prescriptionProgressLabel(1,1),"1 de 1 sessão concluída");
});

test("densidade semanal é determinística para zero, poucos e muitos treinos",()=>{
  assert.equal(weeklyChartDensity(0),"empty");
  assert.equal(weeklyChartDensity(1),"sparse");
  assert.equal(weeklyChartDensity(4),"sparse");
  assert.equal(weeklyChartDensity(5),"regular");
});

test("últimos treinos distinguem parcial sem poluir o completo",()=>{
  assert.equal(recentWorkoutStatus({}, {kind:"complete"}),"Treino concluído");
  assert.equal(recentWorkoutStatus({}, {kind:"partial",completedBlockIds:["a"],totalBlockCount:2}),"Parcial · 1 de 2 blocos");
});

test("execução mantém progresso acessível, ação fixa e estados da 1.8.2B",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../app/globals.css",import.meta.url),"utf8")]);
  for(const marker of['className="workout-action-bar"','aria-label="Progresso dos blocos"','aria-valuenow={completedBlocks}','block-complete-status','Encerrar ou abandonar','Encerrar treino mesmo assim','Abandonar treino'])assert.ok(page.includes(marker),marker);
  assert.match(css,/\.workout-action-bar\{position:sticky/);
  assert.match(css,/@media\(max-width:410px\)/);
  assert.doesNotMatch(css,/\.workout-block-list[^}]*overflow-y/);
});

test("perfil oferece próximo treino canônico, matriz, registros e Galeria",async()=>{
  const [page,emblems]=await Promise.all([readAppSource(),readFile(new URL("../components/achievements/PractitionerEarnedEmblems.tsx",import.meta.url),"utf8")]);
  assert.ok(page.includes('{cycleProjection.nextWorkoutId ? <>'));
  assert.ok(page.includes('onClick={()=>setProfileTab("training")}>Iniciar treino {nextWorkoutLetter}</button>'));
  assert.ok(page.includes('{ordinal(position)} de {totalCycleWorkouts} na sequência {studentSequence}'));
  assert.ok(page.includes('setHighlightedHistoryId(entry.id)'));
  assert.ok(page.includes('workoutHistoryCompletion(entry).kind==="partial"'));
  assert.ok(emblems.includes('model.items.slice(0,3)'));
  assert.ok(emblems.includes('Ver galeria'));
});

test("Editar exercício continua sendo substituição protegida da prescrição atual",async()=>{
  const page=await readAppSource();
  assert.ok(page.includes('>Editar exercício</button>'));
  assert.ok(page.includes('ALTERAÇÃO DE PRESCRIÇÃO'));
  assert.ok(page.includes('Continuar com o Mestre'));
  assert.ok(page.includes('PIN do Mestre'));
  assert.ok(page.includes('Todos os treinos já registrados continuam intactos.'));
});

test("praticante sozinho não vê 'Editar exercício'; só o Mestre no acesso assistido",async()=>{
  const tab=(await readFile(new URL("../components/screens/PractitionerTrainingTab.tsx",import.meta.url),"utf8")).replace(/\r\n/g,"\n");
  const buttons=tab.match(/>Editar exercício<\/button>/g)??[];
  assert.equal(buttons.length,1,"um único botão 'Editar exercício' na aba Treino");
  assert.ok(tab.includes('{assistedAccessActive && <button type="button" className="exercise-edit-button" onClick={() => openExerciseEditor(block.id,exercise)}>Editar exercício</button>}'),"o botão só existe com assistedAccessActive verdadeiro");
  assert.match(tab,/const \{\s*assistedAccessActive,[\s\S]*?\} = ctx;/,"assistedAccessActive vem do controlador");
  const controller=await readFile(new URL("../app/hooks/use-app-controller.tsx",import.meta.url),"utf8");
  assert.ok(controller.includes("const assistedAccessActive=isAssistedAccessActive(assistedAccess,{authorizer:guildMasterProfile,target:assistedTargetProfile});"),"modo assistido depende da validação do PIN do Mestre");
  // O modal e os handlers continuam (o Mestre ainda usa).
  assert.ok(controller.includes("openExerciseEditor"));
  const modal=await readFile(new URL("../components/modals/ExerciseEditModal.tsx",import.meta.url),"utf8");
  assert.ok(modal.includes("Editar exercício?"));
});

test("cargas, observações e gráfico preservam confirmação e estados vazios",async()=>{
  const [page,frequency,loads,css]=await Promise.all([readAppSource(),readFile(new URL("../components/practitioners/AnnualFrequency.tsx",import.meta.url),"utf8"),readFile(new URL("../components/practitioners/LoadHistory.tsx",import.meta.url),"utf8"),readFile(new URL("../app/globals.css",import.meta.url),"utf8")]);
  for(const marker of['Registrar carga','Observação pessoal','persistExerciseNote(exerciseNoteKeyValue)'])assert.ok(page.includes(marker));
  assert.ok(frequency.includes('weeklyChartDensity(model.total)'));
  assert.ok(frequency.includes('Linha de referência: 5'));
  assert.ok(loads.includes('Nenhum exercício possui carga válida e rastreável.'));
  assert.match(css,/\.load-history-empty\{/);
});
test("perfil não renderiza resíduo literal entre próximo treino e ciclo",async()=>{
  const page=await readAppSource();
  assert.equal(page.includes(String.fromCharCode(96)+"n"),false);
  assert.match(page,/<\/>\s*:\s*<div className="gr-next-copy">|<div className="gr-seq cycle-grid"/);
});

test("emblemas recentes limitam três sem alterar interação",async()=>{
  const [component,css]=await Promise.all([readFile(new URL("../components/achievements/PractitionerEarnedEmblems.tsx",import.meta.url),"utf8"),readFile(new URL("../app/globals.css",import.meta.url),"utf8")]);
  assert.ok(component.includes("model.items.slice(0,3)"));
  assert.ok(component.includes('aria-haspopup="dialog"'));
  assert.ok(component.includes('event.key==="Escape"'));
  assert.ok(component.includes("requestAnimationFrame(()=>trigger?.focus())"));
  assert.match(css,/practitioner-earned-emblems-grid\{grid-template-columns:repeat\(2,/);
  assert.match(css,/@media\(max-width:410px\)[\s\S]*practitioner-earned-emblems-heading/);
});

test("submissão de carga aceita válida e decimal, rejeita inválida e bloqueia repetição",()=>{
  assert.equal(executionLoadSubmissionAllowed("80",validateExerciseLoadNumber("80")),true);
  assert.equal(executionLoadSubmissionAllowed("80.5",validateExerciseLoadNumber("80.5")),true);
  assert.equal(executionLoadSubmissionAllowed("-1",validateExerciseLoadNumber("-1")),false);
  assert.equal(executionLoadSubmissionAllowed("abc",validateExerciseLoadNumber("abc")),false);
  assert.equal(executionLoadSubmissionAllowed("80",validateExerciseLoadNumber("80"),true),false);
});

test("editor de carga usa formulário semântico, botão compartilhado e cancelamento isolado",async()=>{
  const page=await readAppSource();
  assert.ok(page.includes('<form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmLoad) saveExerciseLoad(exercise,loadReference,loadHistoryStripId); }}>'));
  assert.ok(page.includes('<button type="submit" disabled={!canConfirmLoad}>'));
  assert.ok(page.includes('<button type="button" className="secondary" onClick={() => { setEditingLoad(null); setLoadDraft(""); }}>Cancelar</button>'));
  assert.ok(page.includes("loadSubmissionRef.current=true"));
  assert.ok(page.includes("executionLoadSubmissionAllowed(loadDraft, validateExerciseLoadNumber(loadDraft), loadSubmissionRef.current)"));
  assert.equal((page.match(/onSubmit=\{event => \{ event\.preventDefault\(\); if\(canConfirmLoad\) saveExerciseLoad\(exercise,loadReference,loadHistoryStripId\); \}\}/g)||[]).length,1);
});
