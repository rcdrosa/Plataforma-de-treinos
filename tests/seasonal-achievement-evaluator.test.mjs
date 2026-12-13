import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { INITIAL_CATALOGO_CONQUISTAS, MODELO_TEMPORADA_IDS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { evaluateConquistasSazonais } from "../src/funcionalidades/gamificacao/avaliador-conquistas-temporada.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const activeCatalogo={...INITIAL_CATALOGO_CONQUISTAS,evaluatorActivationDate:"2025-12-01"};
const registro=(id,date,studentId="p1",extra={})=>({id,studentId,studentName:studentId,date,completedAt:`${date}T23:30:00-03:00`,workoutId:"w",workoutName:"Treino",blocks:[],...extra});
const evaluate=(registros,date="2026-03-01",catalogo=activeCatalogo)=>evaluateConquistasSazonais({catalog: catalogo,records: registros,evaluationDate:date});
const person=(result,id="p1")=>result.practitioners.find(item=>item.practitionerId===id);
const temporada=(result,id=MODELO_TEMPORADA_IDS.summer,year=2026)=>person(result).seasons.find(item=>item.definitionId===id&&item.year===year);
const month=(item,id)=>item.months.find(value=>value.id===id);
const codes=result=>[...result.diagnostics,...result.practitioners.flatMap(item=>[...item.diagnostics,...item.annualEditions.flatMap(value=>value.diagnostics)])].map(item=>item.code);
const monthRegistros=(year,monthNumber,count,student="p1",startDay=1)=>Array.from({length:count},(_,index)=>registro(`${student}-${year}-${monthNumber}-${startDay+index}`,`${year}-${String(monthNumber).padStart(2,"0")}-${String(startDay+index).padStart(2,"0")}`,student));
const registrosTemporada=(modeloId,year,student="p1")=>{const months={
  [MODELO_TEMPORADA_IDS.summer]:[[year-1,12,2],[year,1,4],[year,2,4]],
  [MODELO_TEMPORADA_IDS.autumn]:[[year,3,4],[year,4,4],[year,5,4]],
  [MODELO_TEMPORADA_IDS.winter]:[[year,6,4],[year,7,4],[year,8,4]],
  [MODELO_TEMPORADA_IDS.spring]:[[year,9,4],[year,10,4],[year,11,4]],
};return months[modeloId].flatMap(([y,m,count])=>monthRegistros(y,m,count,student));};

test("ativação nula retorna disabled",()=>assert.equal(evaluateConquistasSazonais({catalog:INITIAL_CATALOGO_CONQUISTAS,evaluationDate:"2026-01-01"}).state,"disabled"));
test("datas de ativação e avaliação inválidas são diagnosticadas",()=>{assert.ok(codes(evaluate([],"2026-01-01",{...activeCatalogo,evaluatorActivationDate:"2025-02-30"})).includes("activation_date_invalid"));assert.ok(codes(evaluate([],"x")).includes("evaluation_date_invalid"))});
test("registros inválidos são isolados e diagnosticados",()=>{const result=evaluate([{},registro("person","2025-12-01",""),registro("open","2025-12-01","p1",{completedAt:null}),registro("bad-date","2025-02-30"),registro("ok","2025-12-01")]);for(const code of ["identity_missing","practitioner_identity_missing","workout_not_completed","completion_date_invalid"])assert.ok(codes(result).includes(code));assert.equal(month(temporada(result),"2025-12").eligibleWorkoutCount,1)});
test("data civil inválida não recebe fallback de completedAt",()=>{const result=evaluate([registro("bad","2025-02-30","p1",{completedAt:"2025-12-01T12:00:00Z"}),registro("ok","2025-12-01")]);assert.equal(month(temporada(result),"2025-12").eligibleWorkoutCount,1)});
test("ignora conclusões anteriores à ativação e posteriores à avaliação",()=>{const result=evaluate([registro("old","2025-11-30"),registro("ok","2025-12-01"),registro("future","2026-03-02")]);assert.ok(codes(result).includes("before_activation"));assert.ok(codes(result).includes("after_evaluation_date"))});
test("deduplica exclusivamente pelo ID antes do total mensal",()=>{const same=registro("same","2025-12-01"),result=evaluate([same,structuredClone(same),registro("other","2025-12-02")]);assert.equal(month(temporada(result),"2025-12").eligibleWorkoutCount,2);assert.ok(codes(result).includes("duplicate"))});
test("praticantes permanecem independentes",()=>{const result=evaluate([...monthRegistros(2025,12,2,"a"),...monthRegistros(2025,12,1,"b")]),summerA=person(result,"a").seasons.find(item=>item.definitionId===MODELO_TEMPORADA_IDS.summer&&item.year===2026),summerB=person(result,"b").seasons.find(item=>item.definitionId===MODELO_TEMPORADA_IDS.summer&&item.year===2026);assert.equal(month(summerA,"2025-12").completed,true);assert.equal(month(summerA,"2025-12").requiredWorkoutCount,2);assert.equal(month(summerB,"2025-12").completed,false)});
test("resultado independe da ordem e não altera entradas",()=>{const registros=registrosTemporada(MODELO_TEMPORADA_IDS.summer,2026),before=structuredClone(registros);assert.deepEqual(evaluate(registros),evaluate([...registros].reverse()));evaluate(registros);assert.deepEqual(registros,before)});

test("um treino em dezembro não cumpre o mês",()=>assert.equal(month(temporada(evaluate(monthRegistros(2025,12,1))),"2025-12").completed,false));
test("dois treinos até 20 de dezembro cumprem o mês",()=>assert.equal(month(temporada(evaluate([registro("a","2025-12-19"),registro("b","2025-12-20")])) ,"2025-12").completed,true));
test("mais de dois treinos válidos também cumprem dezembro",()=>assert.equal(month(temporada(evaluate(monthRegistros(2025,12,3))),"2025-12").completed,true));
test("treino em 20 de dezembro conta",()=>assert.equal(month(temporada(evaluate([registro("a","2025-12-01"),registro("b","2025-12-20")])) ,"2025-12").eligibleWorkoutCount,2));
test("treinos em 21 e 31 de dezembro não contam",()=>{const result=evaluate([registro("base","2025-12-01"),registro("d21","2025-12-21"),registro("d31","2025-12-31")]);assert.equal(month(temporada(result),"2025-12").eligibleWorkoutCount,1);assert.equal(codes(result).filter(code=>code==="during_december_freeze").length,2)});
test("um treino anterior ao congelamento e outro congelado não cumprem dezembro",()=>assert.equal(month(temporada(evaluate([registro("a","2025-12-20"),registro("b","2025-12-21")])) ,"2025-12").completed,false));
test("dois treinos válidos mais treinos congelados mantêm dezembro cumprido",()=>assert.equal(month(temporada(evaluate([registro("a","2025-12-19"),registro("b","2025-12-20"),registro("c","2025-12-21"),registro("d","2025-12-31")])) ,"2025-12").completed,true));
test("janeiro e fevereiro continuam exigindo quatro treinos",()=>{const item=temporada(evaluate([...monthRegistros(2025,12,2),...monthRegistros(2026,1,3),...monthRegistros(2026,2,4)]));assert.equal(month(item,"2026-01").requiredWorkoutCount,4);assert.equal(month(item,"2026-01").completed,false);assert.equal(month(item,"2026-02").requiredWorkoutCount,4);assert.equal(month(item,"2026-02").completed,true)});
test("regra especial de dezembro vem do catálogo fornecido",()=>{const custom={...activeCatalogo,definitions:activeCatalogo.definitions.map(item=>item.id===MODELO_TEMPORADA_IDS.summer?{...item,seasonal:{...item.seasonal,decemberMinimumCompletedWorkouts:3}}:item)},item=temporada(evaluate(monthRegistros(2025,12,2),"2026-03-01",custom));assert.equal(month(item,"2025-12").requiredWorkoutCount,3);assert.equal(month(item,"2025-12").completed,false)});

test("Verão usa dezembro do ano anterior e janeiro e fevereiro do ano identificador",()=>assert.deepEqual(temporada(evaluate([registro("x","2025-12-01")])).months.map(item=>item.id),["2025-12","2026-01","2026-02"]));
test("Outono, Inverno e Primavera usam seus limites civis exatos",()=>{const result=evaluate([registro("x","2025-12-01")],"2026-09-01");for(const [id,start,end]of [[MODELO_TEMPORADA_IDS.autumn,"2026-03-01","2026-05-31"],[MODELO_TEMPORADA_IDS.winter,"2026-06-01","2026-08-31"],[MODELO_TEMPORADA_IDS.spring,"2026-09-01","2026-11-30"]]){const item=temporada(result,id,2026);assert.equal(item.startDate,start);assert.equal(item.endDate,end)}});
test("fevereiro bissexto termina em 29 e ano comum em 28",()=>{const leapCatalogo={...activeCatalogo,evaluatorActivationDate:"2023-12-01"},leap=temporada(evaluate([registro("x","2023-12-01")],"2024-03-01",leapCatalogo),MODELO_TEMPORADA_IDS.summer,2024),regular=temporada(evaluate([registro("x","2025-12-01")]),MODELO_TEMPORADA_IDS.summer,2026);assert.equal(leap.endDate,"2024-02-29");assert.equal(regular.endDate,"2026-02-28")});
test("campo date preserva calendário civil apesar do offset de completedAt",()=>{const result=evaluate([registro("offset","2025-12-20","p1",{completedAt:"2025-12-21T01:30:00+14:00"}),registro("other","2025-12-01")]);assert.equal(month(temporada(result),"2025-12").eligibleWorkoutCount,2)});
test("IDs são determinísticos, únicos e anos diferentes independentes",()=>{const result=evaluate([registro("a","2025-12-01"),registro("b","2026-12-01")],"2027-03-01");const ids=person(result).seasons.map(item=>item.editionId);assert.equal(new Set(ids).size,ids.length);assert.ok(ids.includes(`${MODELO_TEMPORADA_IDS.summer}:2026`));assert.ok(ids.includes(`${MODELO_TEMPORADA_IDS.summer}:2027`))});

test("estação futura fica upcoming e estação iniciada fica in_progress",()=>{const result=evaluate([registro("x","2025-12-01")],"2026-03-01");assert.equal(temporada(result,MODELO_TEMPORADA_IDS.autumn,2026).state,"in_progress");assert.equal(temporada(result,MODELO_TEMPORADA_IDS.winter,2026).state,"upcoming")});
test("estação não conclui antecipadamente mesmo com todos os meses já contabilizados",()=>{const result=evaluate(registrosTemporada(MODELO_TEMPORADA_IDS.autumn,2026),"2026-05-30");assert.equal(temporada(result,MODELO_TEMPORADA_IDS.autumn,2026).state,"in_progress");assert.equal(temporada(result,MODELO_TEMPORADA_IDS.autumn,2026).mathematicallyCompleted,false)});
test("estação encerrada completa ou incompleta recebe estado exato",()=>{assert.equal(temporada(evaluate(registrosTemporada(MODELO_TEMPORADA_IDS.summer,2026))).state,"completed");assert.equal(temporada(evaluate(monthRegistros(2025,12,2))).state,"not_completed")});
test("um mês incompleto impede a estação e informa meses restantes",()=>{const item=temporada(evaluate([...monthRegistros(2025,12,2),...monthRegistros(2026,1,4),...monthRegistros(2026,2,3)]));assert.equal(item.mathematicallyCompleted,false);assert.deepEqual(item.remainingMonths,["2026-02"]);assert.ok(item.diagnostics.some(value=>value.code==="month_requirement_not_met"))});
test("ativação depois do começo torna a edição inelegível sem fabricar retroatividade",()=>{const catalogo={...activeCatalogo,evaluatorActivationDate:"2026-01-01"},item=temporada(evaluate([...monthRegistros(2026,1,4),...monthRegistros(2026,2,4)],"2026-03-01",catalogo));assert.equal(item.state,"ineligible_activation_boundary");assert.ok(item.diagnostics.some(value=>value.code==="activation_boundary_incomplete"))});
test("percentuais permanecem limitados entre zero e cem",()=>{for(const item of person(evaluate([...registrosTemporada(MODELO_TEMPORADA_IDS.summer,2026),...monthRegistros(2026,1,20)])).seasons)assert.ok(item.progressPercentage>=0&&item.progressPercentage<=100)});

test("Quatro Estações exige as quatro edições do mesmo ano",()=>{const registros=Object.values(MODELO_TEMPORADA_IDS).filter(id=>id!==MODELO_TEMPORADA_IDS.fourSeasons).flatMap(id=>registrosTemporada(id,2026)),anual=person(evaluate(registros,"2026-12-01")).annualEditions.find(item=>item.year===2026);assert.equal(anual.state,"completed");assert.equal(anual.completedSeasonIds.length,4);assert.equal(anual.mathematicallyCompleted,true)});
test("três estações não completam Quatro Estações e individuais permanecem",()=>{const ids=[MODELO_TEMPORADA_IDS.summer,MODELO_TEMPORADA_IDS.autumn,MODELO_TEMPORADA_IDS.winter],result=evaluate(ids.flatMap(id=>registrosTemporada(id,2026)),"2026-12-01"),anual=person(result).annualEditions.find(item=>item.year===2026);assert.equal(anual.state,"not_completed");assert.equal(anual.completedSeasonIds.length,3);assert.equal(anual.remainingSeasonIds.length,1);assert.equal(person(result).seasons.filter(item=>item.mathematicallyCompleted).length,3)});
test("nenhuma estação concluída mantém quatro dependências restantes",()=>{const anual=person(evaluate([registro("x","2025-12-01")],"2026-12-01")).annualEditions.find(item=>item.year===2026);assert.equal(anual.completedSeasonIds.length,0);assert.equal(anual.remainingSeasonIds.length,4)});
test("Quatro Estações não mistura edições de anos diferentes",()=>{const registros=[...registrosTemporada(MODELO_TEMPORADA_IDS.summer,2026),...registrosTemporada(MODELO_TEMPORADA_IDS.autumn,2026),...registrosTemporada(MODELO_TEMPORADA_IDS.winter,2026),...registrosTemporada(MODELO_TEMPORADA_IDS.spring,2027)],anual=person(evaluate(registros,"2027-12-01")).annualEditions.find(item=>item.year===2026);assert.equal(anual.mathematicallyCompleted,false)});
test("dependências anuais vêm do catálogo",()=>{const custom={...activeCatalogo,definitions:activeCatalogo.definitions.map(item=>item.id===MODELO_TEMPORADA_IDS.fourSeasons?{...item,seasonal:{...item.seasonal,requires:[MODELO_TEMPORADA_IDS.summer]}}:item)},anual=person(evaluate(registrosTemporada(MODELO_TEMPORADA_IDS.summer,2026),"2026-12-01",custom)).annualEditions.find(item=>item.year===2026);assert.deepEqual(anual.requiredEditionIds,[`${MODELO_TEMPORADA_IDS.summer}:2026`]);assert.equal(anual.mathematicallyCompleted,true)});

test("definições alheias são ignoradas explicitamente",()=>{const result=evaluate([registro("x","2025-12-01")]);for(const definition of result.definitions.filter(item=>![...Object.values(MODELO_TEMPORADA_IDS)].includes(item.achievementId)))assert.equal(definition.state,"ignored_by_other_evaluator")});
test("avaliador não persiste, concede, usa relógio implícito, React ou UI",async()=>{const source=await readFile(new URL("../src/funcionalidades/gamificacao/avaliador-conquistas-temporada.mjs",import.meta.url),"utf8");assert.doesNotMatch(source,/localStorage|setItem|AchievementAward|xpGranted|Date\.now|new Date\(\)|react|page\.tsx|globals\.css|<section|<button/)});
test("avaliador semanal permanece inalterado e isolado",async()=>{const [sazonal,semanal,page]=await Promise.all([readFile(new URL("../src/funcionalidades/gamificacao/avaliador-conquistas-temporada.mjs",import.meta.url),"utf8"),readFile(new URL("../src/funcionalidades/gamificacao/avaliador-semanas-consecutivas.mjs",import.meta.url),"utf8"),readAppSource()]);assert.doesNotMatch(semanal,/seasonal-achievement-evaluator/);assert.doesNotMatch(page,/seasonal-achievement-evaluator/);assert.doesNotMatch(sazonal,/localStorage|kudos/)});

test("cada último dia da janela inicial mantém a edição elegível",()=>{
  const cases=[
    [MODELO_TEMPORADA_IDS.autumn,2026,"2026-03-31"],
    [MODELO_TEMPORADA_IDS.winter,2026,"2026-06-30"],
    [MODELO_TEMPORADA_IDS.spring,2026,"2026-09-30"],
    [MODELO_TEMPORADA_IDS.summer,2027,"2026-12-20"],
  ];
  for(const [id,year,ativacao] of cases){
    const catalogo={...activeCatalogo,evaluatorActivationDate:ativacao},item=temporada(evaluate([registro(`at-${ativacao}`,ativacao)],ativacao,catalogo),id,year);
    assert.equal(item.state,"in_progress",ativacao);
    assert.equal(item.activationWindowEnd,ativacao);
  }
});

test("primeiro dia do segundo mês torna a edição iniciada após o prazo",()=>{
  const cases=[
    [MODELO_TEMPORADA_IDS.autumn,2026,"2026-04-01"],
    [MODELO_TEMPORADA_IDS.winter,2026,"2026-07-01"],
    [MODELO_TEMPORADA_IDS.spring,2026,"2026-10-01"],
    [MODELO_TEMPORADA_IDS.summer,2027,"2027-01-01"],
  ];
  for(const [id,year,ativacao] of cases){
    const catalogo={...activeCatalogo,evaluatorActivationDate:ativacao},item=temporada(evaluate([registro(`at-${ativacao}`,ativacao)],ativacao,catalogo),id,year);
    assert.equal(item.state,"ineligible_activation_boundary",ativacao);
  }
});

test("ativação em 20 de dezembro é elegível e em 21 de dezembro não é",()=>{
  const eligibleCatalogo={...activeCatalogo,evaluatorActivationDate:"2026-12-20"},lateCatalogo={...activeCatalogo,evaluatorActivationDate:"2026-12-21"};
  assert.equal(temporada(evaluate([registro("d20","2026-12-20")],"2026-12-20",eligibleCatalogo),MODELO_TEMPORADA_IDS.summer,2027).state,"in_progress");
  assert.equal(temporada(evaluate([registro("jan","2027-01-01")],"2027-01-01",lateCatalogo),MODELO_TEMPORADA_IDS.summer,2027).state,"ineligible_activation_boundary");
});

test("treino anterior à ativação é excluído e treino no próprio dia é incluído",()=>{
  const catalogo={...activeCatalogo,evaluatorActivationDate:"2026-09-02"},item=temporada(evaluate([registro("before","2026-09-01"),registro("same-day","2026-09-02")],"2026-09-24",catalogo),MODELO_TEMPORADA_IDS.spring,2026);
  assert.equal(item.state,"in_progress");
  assert.equal(month(item,"2026-09").eligibleWorkoutCount,1);
  assert.ok(codes(evaluate([registro("before","2026-09-01"),registro("same-day","2026-09-02")],"2026-09-24",catalogo)).includes("before_activation"));
});

test("ativação tardia dentro da janela preserva a meta mensal integral",()=>{
  const catalogo={...activeCatalogo,evaluatorActivationDate:"2026-09-30"},item=temporada(evaluate([registro("same-day","2026-09-30")],"2026-09-30",catalogo),MODELO_TEMPORADA_IDS.spring,2026);
  assert.equal(month(item,"2026-09").requiredWorkoutCount,4);
  assert.equal(month(item,"2026-09").eligibleWorkoutCount,1);
  assert.equal(month(item,"2026-09").completed,false);
});
