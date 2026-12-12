import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { INITIAL_ACHIEVEMENT_CATALOG, SEASON_TEMPLATE_IDS } from "../app/achievement-catalog.mjs";
import { evaluateSeasonalAchievements } from "../app/seasonal-achievement-evaluator.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const activeCatalog={...INITIAL_ACHIEVEMENT_CATALOG,evaluatorActivationDate:"2025-12-01"};
const record=(id,date,studentId="p1",extra={})=>({id,studentId,studentName:studentId,date,completedAt:`${date}T23:30:00-03:00`,workoutId:"w",workoutName:"Treino",blocks:[],...extra});
const evaluate=(records,date="2026-03-01",catalog=activeCatalog)=>evaluateSeasonalAchievements({catalog,records,evaluationDate:date});
const person=(result,id="p1")=>result.practitioners.find(item=>item.practitionerId===id);
const season=(result,id=SEASON_TEMPLATE_IDS.summer,year=2026)=>person(result).seasons.find(item=>item.definitionId===id&&item.year===year);
const month=(item,id)=>item.months.find(value=>value.id===id);
const codes=result=>[...result.diagnostics,...result.practitioners.flatMap(item=>[...item.diagnostics,...item.annualEditions.flatMap(value=>value.diagnostics)])].map(item=>item.code);
const monthRecords=(year,monthNumber,count,student="p1",startDay=1)=>Array.from({length:count},(_,index)=>record(`${student}-${year}-${monthNumber}-${startDay+index}`,`${year}-${String(monthNumber).padStart(2,"0")}-${String(startDay+index).padStart(2,"0")}`,student));
const seasonRecords=(templateId,year,student="p1")=>{const months={
  [SEASON_TEMPLATE_IDS.summer]:[[year-1,12,2],[year,1,4],[year,2,4]],
  [SEASON_TEMPLATE_IDS.autumn]:[[year,3,4],[year,4,4],[year,5,4]],
  [SEASON_TEMPLATE_IDS.winter]:[[year,6,4],[year,7,4],[year,8,4]],
  [SEASON_TEMPLATE_IDS.spring]:[[year,9,4],[year,10,4],[year,11,4]],
};return months[templateId].flatMap(([y,m,count])=>monthRecords(y,m,count,student));};

test("ativação nula retorna disabled",()=>assert.equal(evaluateSeasonalAchievements({catalog:INITIAL_ACHIEVEMENT_CATALOG,evaluationDate:"2026-01-01"}).state,"disabled"));
test("datas de ativação e avaliação inválidas são diagnosticadas",()=>{assert.ok(codes(evaluate([],"2026-01-01",{...activeCatalog,evaluatorActivationDate:"2025-02-30"})).includes("activation_date_invalid"));assert.ok(codes(evaluate([],"x")).includes("evaluation_date_invalid"))});
test("registros inválidos são isolados e diagnosticados",()=>{const result=evaluate([{},record("person","2025-12-01",""),record("open","2025-12-01","p1",{completedAt:null}),record("bad-date","2025-02-30"),record("ok","2025-12-01")]);for(const code of ["identity_missing","practitioner_identity_missing","workout_not_completed","completion_date_invalid"])assert.ok(codes(result).includes(code));assert.equal(month(season(result),"2025-12").eligibleWorkoutCount,1)});
test("data civil inválida não recebe fallback de completedAt",()=>{const result=evaluate([record("bad","2025-02-30","p1",{completedAt:"2025-12-01T12:00:00Z"}),record("ok","2025-12-01")]);assert.equal(month(season(result),"2025-12").eligibleWorkoutCount,1)});
test("ignora conclusões anteriores à ativação e posteriores à avaliação",()=>{const result=evaluate([record("old","2025-11-30"),record("ok","2025-12-01"),record("future","2026-03-02")]);assert.ok(codes(result).includes("before_activation"));assert.ok(codes(result).includes("after_evaluation_date"))});
test("deduplica exclusivamente pelo ID antes do total mensal",()=>{const same=record("same","2025-12-01"),result=evaluate([same,structuredClone(same),record("other","2025-12-02")]);assert.equal(month(season(result),"2025-12").eligibleWorkoutCount,2);assert.ok(codes(result).includes("duplicate"))});
test("praticantes permanecem independentes",()=>{const result=evaluate([...monthRecords(2025,12,2,"a"),...monthRecords(2025,12,1,"b")]),summerA=person(result,"a").seasons.find(item=>item.definitionId===SEASON_TEMPLATE_IDS.summer&&item.year===2026),summerB=person(result,"b").seasons.find(item=>item.definitionId===SEASON_TEMPLATE_IDS.summer&&item.year===2026);assert.equal(month(summerA,"2025-12").completed,true);assert.equal(month(summerA,"2025-12").requiredWorkoutCount,2);assert.equal(month(summerB,"2025-12").completed,false)});
test("resultado independe da ordem e não altera entradas",()=>{const records=seasonRecords(SEASON_TEMPLATE_IDS.summer,2026),before=structuredClone(records);assert.deepEqual(evaluate(records),evaluate([...records].reverse()));evaluate(records);assert.deepEqual(records,before)});

test("um treino em dezembro não cumpre o mês",()=>assert.equal(month(season(evaluate(monthRecords(2025,12,1))),"2025-12").completed,false));
test("dois treinos até 20 de dezembro cumprem o mês",()=>assert.equal(month(season(evaluate([record("a","2025-12-19"),record("b","2025-12-20")])) ,"2025-12").completed,true));
test("mais de dois treinos válidos também cumprem dezembro",()=>assert.equal(month(season(evaluate(monthRecords(2025,12,3))),"2025-12").completed,true));
test("treino em 20 de dezembro conta",()=>assert.equal(month(season(evaluate([record("a","2025-12-01"),record("b","2025-12-20")])) ,"2025-12").eligibleWorkoutCount,2));
test("treinos em 21 e 31 de dezembro não contam",()=>{const result=evaluate([record("base","2025-12-01"),record("d21","2025-12-21"),record("d31","2025-12-31")]);assert.equal(month(season(result),"2025-12").eligibleWorkoutCount,1);assert.equal(codes(result).filter(code=>code==="during_december_freeze").length,2)});
test("um treino anterior ao congelamento e outro congelado não cumprem dezembro",()=>assert.equal(month(season(evaluate([record("a","2025-12-20"),record("b","2025-12-21")])) ,"2025-12").completed,false));
test("dois treinos válidos mais treinos congelados mantêm dezembro cumprido",()=>assert.equal(month(season(evaluate([record("a","2025-12-19"),record("b","2025-12-20"),record("c","2025-12-21"),record("d","2025-12-31")])) ,"2025-12").completed,true));
test("janeiro e fevereiro continuam exigindo quatro treinos",()=>{const item=season(evaluate([...monthRecords(2025,12,2),...monthRecords(2026,1,3),...monthRecords(2026,2,4)]));assert.equal(month(item,"2026-01").requiredWorkoutCount,4);assert.equal(month(item,"2026-01").completed,false);assert.equal(month(item,"2026-02").requiredWorkoutCount,4);assert.equal(month(item,"2026-02").completed,true)});
test("regra especial de dezembro vem do catálogo fornecido",()=>{const custom={...activeCatalog,definitions:activeCatalog.definitions.map(item=>item.id===SEASON_TEMPLATE_IDS.summer?{...item,seasonal:{...item.seasonal,decemberMinimumCompletedWorkouts:3}}:item)},item=season(evaluate(monthRecords(2025,12,2),"2026-03-01",custom));assert.equal(month(item,"2025-12").requiredWorkoutCount,3);assert.equal(month(item,"2025-12").completed,false)});

test("Verão usa dezembro do ano anterior e janeiro e fevereiro do ano identificador",()=>assert.deepEqual(season(evaluate([record("x","2025-12-01")])).months.map(item=>item.id),["2025-12","2026-01","2026-02"]));
test("Outono, Inverno e Primavera usam seus limites civis exatos",()=>{const result=evaluate([record("x","2025-12-01")],"2026-09-01");for(const [id,start,end]of [[SEASON_TEMPLATE_IDS.autumn,"2026-03-01","2026-05-31"],[SEASON_TEMPLATE_IDS.winter,"2026-06-01","2026-08-31"],[SEASON_TEMPLATE_IDS.spring,"2026-09-01","2026-11-30"]]){const item=season(result,id,2026);assert.equal(item.startDate,start);assert.equal(item.endDate,end)}});
test("fevereiro bissexto termina em 29 e ano comum em 28",()=>{const leapCatalog={...activeCatalog,evaluatorActivationDate:"2023-12-01"},leap=season(evaluate([record("x","2023-12-01")],"2024-03-01",leapCatalog),SEASON_TEMPLATE_IDS.summer,2024),regular=season(evaluate([record("x","2025-12-01")]),SEASON_TEMPLATE_IDS.summer,2026);assert.equal(leap.endDate,"2024-02-29");assert.equal(regular.endDate,"2026-02-28")});
test("campo date preserva calendário civil apesar do offset de completedAt",()=>{const result=evaluate([record("offset","2025-12-20","p1",{completedAt:"2025-12-21T01:30:00+14:00"}),record("other","2025-12-01")]);assert.equal(month(season(result),"2025-12").eligibleWorkoutCount,2)});
test("IDs são determinísticos, únicos e anos diferentes independentes",()=>{const result=evaluate([record("a","2025-12-01"),record("b","2026-12-01")],"2027-03-01");const ids=person(result).seasons.map(item=>item.editionId);assert.equal(new Set(ids).size,ids.length);assert.ok(ids.includes(`${SEASON_TEMPLATE_IDS.summer}:2026`));assert.ok(ids.includes(`${SEASON_TEMPLATE_IDS.summer}:2027`))});

test("estação futura fica upcoming e estação iniciada fica in_progress",()=>{const result=evaluate([record("x","2025-12-01")],"2026-03-01");assert.equal(season(result,SEASON_TEMPLATE_IDS.autumn,2026).state,"in_progress");assert.equal(season(result,SEASON_TEMPLATE_IDS.winter,2026).state,"upcoming")});
test("estação não conclui antecipadamente mesmo com todos os meses já contabilizados",()=>{const result=evaluate(seasonRecords(SEASON_TEMPLATE_IDS.autumn,2026),"2026-05-30");assert.equal(season(result,SEASON_TEMPLATE_IDS.autumn,2026).state,"in_progress");assert.equal(season(result,SEASON_TEMPLATE_IDS.autumn,2026).mathematicallyCompleted,false)});
test("estação encerrada completa ou incompleta recebe estado exato",()=>{assert.equal(season(evaluate(seasonRecords(SEASON_TEMPLATE_IDS.summer,2026))).state,"completed");assert.equal(season(evaluate(monthRecords(2025,12,2))).state,"not_completed")});
test("um mês incompleto impede a estação e informa meses restantes",()=>{const item=season(evaluate([...monthRecords(2025,12,2),...monthRecords(2026,1,4),...monthRecords(2026,2,3)]));assert.equal(item.mathematicallyCompleted,false);assert.deepEqual(item.remainingMonths,["2026-02"]);assert.ok(item.diagnostics.some(value=>value.code==="month_requirement_not_met"))});
test("ativação depois do começo torna a edição inelegível sem fabricar retroatividade",()=>{const catalog={...activeCatalog,evaluatorActivationDate:"2026-01-01"},item=season(evaluate([...monthRecords(2026,1,4),...monthRecords(2026,2,4)],"2026-03-01",catalog));assert.equal(item.state,"ineligible_activation_boundary");assert.ok(item.diagnostics.some(value=>value.code==="activation_boundary_incomplete"))});
test("percentuais permanecem limitados entre zero e cem",()=>{for(const item of person(evaluate([...seasonRecords(SEASON_TEMPLATE_IDS.summer,2026),...monthRecords(2026,1,20)])).seasons)assert.ok(item.progressPercentage>=0&&item.progressPercentage<=100)});

test("Quatro Estações exige as quatro edições do mesmo ano",()=>{const records=Object.values(SEASON_TEMPLATE_IDS).filter(id=>id!==SEASON_TEMPLATE_IDS.fourSeasons).flatMap(id=>seasonRecords(id,2026)),annual=person(evaluate(records,"2026-12-01")).annualEditions.find(item=>item.year===2026);assert.equal(annual.state,"completed");assert.equal(annual.completedSeasonIds.length,4);assert.equal(annual.mathematicallyCompleted,true)});
test("três estações não completam Quatro Estações e individuais permanecem",()=>{const ids=[SEASON_TEMPLATE_IDS.summer,SEASON_TEMPLATE_IDS.autumn,SEASON_TEMPLATE_IDS.winter],result=evaluate(ids.flatMap(id=>seasonRecords(id,2026)),"2026-12-01"),annual=person(result).annualEditions.find(item=>item.year===2026);assert.equal(annual.state,"not_completed");assert.equal(annual.completedSeasonIds.length,3);assert.equal(annual.remainingSeasonIds.length,1);assert.equal(person(result).seasons.filter(item=>item.mathematicallyCompleted).length,3)});
test("nenhuma estação concluída mantém quatro dependências restantes",()=>{const annual=person(evaluate([record("x","2025-12-01")],"2026-12-01")).annualEditions.find(item=>item.year===2026);assert.equal(annual.completedSeasonIds.length,0);assert.equal(annual.remainingSeasonIds.length,4)});
test("Quatro Estações não mistura edições de anos diferentes",()=>{const records=[...seasonRecords(SEASON_TEMPLATE_IDS.summer,2026),...seasonRecords(SEASON_TEMPLATE_IDS.autumn,2026),...seasonRecords(SEASON_TEMPLATE_IDS.winter,2026),...seasonRecords(SEASON_TEMPLATE_IDS.spring,2027)],annual=person(evaluate(records,"2027-12-01")).annualEditions.find(item=>item.year===2026);assert.equal(annual.mathematicallyCompleted,false)});
test("dependências anuais vêm do catálogo",()=>{const custom={...activeCatalog,definitions:activeCatalog.definitions.map(item=>item.id===SEASON_TEMPLATE_IDS.fourSeasons?{...item,seasonal:{...item.seasonal,requires:[SEASON_TEMPLATE_IDS.summer]}}:item)},annual=person(evaluate(seasonRecords(SEASON_TEMPLATE_IDS.summer,2026),"2026-12-01",custom)).annualEditions.find(item=>item.year===2026);assert.deepEqual(annual.requiredEditionIds,[`${SEASON_TEMPLATE_IDS.summer}:2026`]);assert.equal(annual.mathematicallyCompleted,true)});

test("definições alheias são ignoradas explicitamente",()=>{const result=evaluate([record("x","2025-12-01")]);for(const definition of result.definitions.filter(item=>![...Object.values(SEASON_TEMPLATE_IDS)].includes(item.achievementId)))assert.equal(definition.state,"ignored_by_other_evaluator")});
test("avaliador não persiste, concede, usa relógio implícito, React ou UI",async()=>{const source=await readFile(new URL("../app/seasonal-achievement-evaluator.mjs",import.meta.url),"utf8");assert.doesNotMatch(source,/localStorage|setItem|AchievementAward|xpGranted|Date\.now|new Date\(\)|react|page\.tsx|globals\.css|<section|<button/)});
test("avaliador semanal permanece inalterado e isolado",async()=>{const [seasonal,weekly,page]=await Promise.all([readFile(new URL("../app/seasonal-achievement-evaluator.mjs",import.meta.url),"utf8"),readFile(new URL("../app/consecutive-weeks-evaluator.mjs",import.meta.url),"utf8"),readAppSource()]);assert.doesNotMatch(weekly,/seasonal-achievement-evaluator/);assert.doesNotMatch(page,/seasonal-achievement-evaluator/);assert.doesNotMatch(seasonal,/localStorage|kudos/)});

test("cada último dia da janela inicial mantém a edição elegível",()=>{
  const cases=[
    [SEASON_TEMPLATE_IDS.autumn,2026,"2026-03-31"],
    [SEASON_TEMPLATE_IDS.winter,2026,"2026-06-30"],
    [SEASON_TEMPLATE_IDS.spring,2026,"2026-09-30"],
    [SEASON_TEMPLATE_IDS.summer,2027,"2026-12-20"],
  ];
  for(const [id,year,activation] of cases){
    const catalog={...activeCatalog,evaluatorActivationDate:activation},item=season(evaluate([record(`at-${activation}`,activation)],activation,catalog),id,year);
    assert.equal(item.state,"in_progress",activation);
    assert.equal(item.activationWindowEnd,activation);
  }
});

test("primeiro dia do segundo mês torna a edição iniciada após o prazo",()=>{
  const cases=[
    [SEASON_TEMPLATE_IDS.autumn,2026,"2026-04-01"],
    [SEASON_TEMPLATE_IDS.winter,2026,"2026-07-01"],
    [SEASON_TEMPLATE_IDS.spring,2026,"2026-10-01"],
    [SEASON_TEMPLATE_IDS.summer,2027,"2027-01-01"],
  ];
  for(const [id,year,activation] of cases){
    const catalog={...activeCatalog,evaluatorActivationDate:activation},item=season(evaluate([record(`at-${activation}`,activation)],activation,catalog),id,year);
    assert.equal(item.state,"ineligible_activation_boundary",activation);
  }
});

test("ativação em 20 de dezembro é elegível e em 21 de dezembro não é",()=>{
  const eligibleCatalog={...activeCatalog,evaluatorActivationDate:"2026-12-20"},lateCatalog={...activeCatalog,evaluatorActivationDate:"2026-12-21"};
  assert.equal(season(evaluate([record("d20","2026-12-20")],"2026-12-20",eligibleCatalog),SEASON_TEMPLATE_IDS.summer,2027).state,"in_progress");
  assert.equal(season(evaluate([record("jan","2027-01-01")],"2027-01-01",lateCatalog),SEASON_TEMPLATE_IDS.summer,2027).state,"ineligible_activation_boundary");
});

test("treino anterior à ativação é excluído e treino no próprio dia é incluído",()=>{
  const catalog={...activeCatalog,evaluatorActivationDate:"2026-09-02"},item=season(evaluate([record("before","2026-09-01"),record("same-day","2026-09-02")],"2026-09-24",catalog),SEASON_TEMPLATE_IDS.spring,2026);
  assert.equal(item.state,"in_progress");
  assert.equal(month(item,"2026-09").eligibleWorkoutCount,1);
  assert.ok(codes(evaluate([record("before","2026-09-01"),record("same-day","2026-09-02")],"2026-09-24",catalog)).includes("before_activation"));
});

test("ativação tardia dentro da janela preserva a meta mensal integral",()=>{
  const catalog={...activeCatalog,evaluatorActivationDate:"2026-09-30"},item=season(evaluate([record("same-day","2026-09-30")],"2026-09-30",catalog),SEASON_TEMPLATE_IDS.spring,2026);
  assert.equal(month(item,"2026-09").requiredWorkoutCount,4);
  assert.equal(month(item,"2026-09").eligibleWorkoutCount,1);
  assert.equal(month(item,"2026-09").completed,false);
});
