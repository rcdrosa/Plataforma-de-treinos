import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { executionCargaSubmissionAllowed, prescricaoProgressLabel, recentTreinoStatus, semanalChartDensity } from "../src/funcionalidades/alunos/clareza-experiencia-aluno.mjs";
import { validateCargaExercicioNumber } from "../src/funcionalidades/exercicios/carga-exercicio.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

test("progresso da prescrição descreve zero, parcial, completo e singular",()=>{
  assert.equal(prescricaoProgressLabel(0,18),"0 de 18 sessões concluídas");
  assert.equal(prescricaoProgressLabel(1,18),"1 de 18 sessões concluídas");
  assert.equal(prescricaoProgressLabel(18,18),"18 de 18 sessões concluídas");
  assert.equal(prescricaoProgressLabel(1,1),"1 de 1 sessão concluída");
});

test("densidade semanal é determinística para zero, poucos e muitos treinos",()=>{
  assert.equal(semanalChartDensity(0),"empty");
  assert.equal(semanalChartDensity(1),"sparse");
  assert.equal(semanalChartDensity(4),"sparse");
  assert.equal(semanalChartDensity(5),"regular");
});

test("últimos treinos distinguem parcial sem poluir o completo",()=>{
  assert.equal(recentTreinoStatus({}, {kind:"complete"}),"Treino concluído");
  assert.equal(recentTreinoStatus({}, {kind:"partial",completedBlockIds:["a"],totalBlockCount:2}),"Parcial · 1 de 2 blocos");
});

test("execução mantém progresso acessível, ação fixa e estados da 1.8.2B",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  for(const marker of['className="workout-action-bar"','aria-label="Progresso dos blocos"','aria-valuenow={completedBlocos}','block-complete-status','Encerrar ou abandonar','Encerrar treino mesmo assim','Abandonar treino'])assert.ok(page.includes(marker),marker);
  assert.match(css,/\.workout-action-bar\{position:sticky/);
  assert.match(css,/@media\(max-width:410px\)/);
  assert.doesNotMatch(css,/\.workout-block-list[^}]*overflow-y/);
});

test("perfil oferece próximo treino canônico, matriz, registros e Galeria",async()=>{
  const [page,emblemas]=await Promise.all([readAppSource(),readFile(new URL("../src/funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas.tsx",import.meta.url),"utf8")]);
  assert.ok(page.includes('{cicloProjection.nextWorkoutId ? <>'));
  assert.ok(page.includes('onClick={()=>setAbaPerfil("training")}>Iniciar treino {nextLetraTreino}</button>'));
  assert.ok(page.includes('{ordinal(position)} de {totalTreinosCiclo} na sequência {sequenciaAluno}'));
  assert.ok(page.includes('setHighlightedHistoricoId(entry.id)'));
  assert.ok(page.includes('conclusaoHistoricoTreino(entry).kind==="partial"'));
  assert.ok(emblemas.includes('model.items.slice(0,3)'));
  assert.ok(emblemas.includes('Ver galeria'));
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
  const aba=(await readFile(new URL("../src/funcionalidades/alunos/componentes/AbaTreinoAluno.tsx",import.meta.url),"utf8")).replace(/\r\n/g,"\n");
  const buttons=aba.match(/>Editar exercício<\/button>/g)??[];
  assert.equal(buttons.length,1,"um único botão 'Editar exercício' na aba Treino");
  assert.ok(aba.includes('{assistidoAccessActive && <button type="button" className="exercise-edit-button" onClick={() => openExercicioEditor(bloco.id,exercicio)}>Editar exercício</button>}'),"o botão só existe com assistidoAccessActive verdadeiro");
  assert.match(aba,/const \{\s*assistidoAccessActive,[\s\S]*?\} = ctx;/,"assistidoAccessActive vem do controlador");
  const controller=await readFile(new URL("../src/app/hooks/use-app-controller.tsx",import.meta.url),"utf8");
  assert.ok(controller.includes("const assistidoAccessActive=isAssistidoAccessActive(assistidoAccess,{authorizer:guildMasterProfile,target:assistidoTargetPerfil});"),"modo assistido depende da validação do PIN do Mestre");
  // O modal e os handlers continuam (o Mestre ainda usa).
  assert.ok(controller.includes("openExercicioEditor"));
  const modal=await readFile(new URL("../src/funcionalidades/treinos/componentes/ExercicioEditModal.tsx",import.meta.url),"utf8");
  assert.ok(modal.includes("Editar exercício?"));
});

test("cargas, observações e gráfico preservam confirmação e estados vazios",async()=>{
  const [page,frequencia,cargas,css]=await Promise.all([readAppSource(),readFile(new URL("../src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx",import.meta.url),"utf8"),readFile(new URL("../src/funcionalidades/exercicios/componentes/HistoricoCargas.tsx",import.meta.url),"utf8"),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  for(const marker of['Registrar carga','Observação pessoal','persistNotaExercicio(notaExercicioKeyValue)'])assert.ok(page.includes(marker));
  assert.ok(frequencia.includes('semanalChartDensity(model.total)'));
  assert.ok(frequencia.includes('Linha de referência: 5'));
  assert.ok(cargas.includes('Nenhum exercício possui carga válida e rastreável.'));
  assert.match(css,/\.load-history-empty\{/);
});
test("perfil não renderiza resíduo literal entre próximo treino e ciclo",async()=>{
  const page=await readAppSource();
  assert.equal(page.includes(String.fromCharCode(96)+"n"),false);
  assert.match(page,/<\/>\s*:\s*<div className="gr-next-copy">|<div className="gr-seq cycle-grid"/);
});

test("emblemas recentes limitam três sem alterar interação",async()=>{
  const [component,css]=await Promise.all([readFile(new URL("../src/funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas.tsx",import.meta.url),"utf8"),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  assert.ok(component.includes("model.items.slice(0,3)"));
  assert.ok(component.includes('aria-haspopup="dialog"'));
  assert.ok(component.includes('event.key==="Escape"'));
  assert.ok(component.includes("requestAnimationFrame(()=>trigger?.focus())"));
  assert.match(css,/practitioner-earned-emblems-grid\{grid-template-columns:repeat\(2,/);
  assert.match(css,/@media\(max-width:410px\)[\s\S]*practitioner-earned-emblems-heading/);
});

test("submissão de carga aceita válida e decimal, rejeita inválida e bloqueia repetição",()=>{
  assert.equal(executionCargaSubmissionAllowed("80",validateCargaExercicioNumber("80")),true);
  assert.equal(executionCargaSubmissionAllowed("80.5",validateCargaExercicioNumber("80.5")),true);
  assert.equal(executionCargaSubmissionAllowed("-1",validateCargaExercicioNumber("-1")),false);
  assert.equal(executionCargaSubmissionAllowed("abc",validateCargaExercicioNumber("abc")),false);
  assert.equal(executionCargaSubmissionAllowed("80",validateCargaExercicioNumber("80"),true),false);
});

test("editor de carga usa formulário semântico, botão compartilhado e cancelamento isolado",async()=>{
  const page=await readAppSource();
  assert.ok(page.includes('<form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmCarga) saveCargaExercicio(exercicio,cargaReference,historicoCargasStripId); }}>'));
  assert.ok(page.includes('<button type="submit" disabled={!canConfirmCarga}>'));
  assert.ok(page.includes('<button type="button" className="secondary" onClick={() => { setEditingCarga(null); setCargaDraft(""); }}>Cancelar</button>'));
  assert.ok(page.includes("cargaSubmissionRef.current=true"));
  assert.ok(page.includes("executionCargaSubmissionAllowed(cargaDraft, validateCargaExercicioNumber(cargaDraft), cargaSubmissionRef.current)"));
  assert.equal((page.match(/onSubmit=\{event => \{ event\.preventDefault\(\); if\(canConfirmCarga\) saveCargaExercicio\(exercicio,cargaReference,historicoCargasStripId\); \}\}/g)||[]).length,1);
});
