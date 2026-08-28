import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ACHIEVEMENT_DEFINITION_IDS,
  INITIAL_ACHIEVEMENT_CATALOG,
  SEASON_TEMPLATE_IDS,
} from "../app/achievement-catalog.mjs";
import { INITIAL_TEST_EXERCISES, TEST_EXERCISE_IDS } from "../app/exercise-library.mjs";
import { achievementCandidateId, evaluateAchievementEngine } from "../app/achievement-engine.mjs";

const catalog=(activation="2025-01-01")=>({...structuredClone(INITIAL_ACHIEVEMENT_CATALOG),evaluatorActivationDate:activation});
const record=(id,date,studentId="practitioner-1",overrides={})=>({id,studentId,studentName:`Visible ${studentId}`,date,completedAt:`${date}T12:00:00-03:00`,workoutId:"workout-1",workoutName:"Synthetic",letter:"A",sequence:"ABC",cycleNumber:1,prescriptionAssignedAt:"2025-01-01",blocks:[],...overrides});
const addDays=(value,days)=>{const [year,month,day]=value.split("-").map(Number);return new Date(Date.UTC(year,month-1,day+days)).toISOString().slice(0,10)};
const weekRecords=(start,count,prefix="week",studentId="practitioner-1")=>Array.from({length:count},(_,index)=>record(`${prefix}-${index+1}`,addDays(start,index*7),studentId));
const monthRecords=(year,month,count,prefix=`${year}-${month}`,studentId="practitioner-1")=>Array.from({length:count},(_,index)=>record(`${prefix}-${index+1}`,`${year}-${String(month).padStart(2,"0")}-${String(index+1).padStart(2,"0")}`,studentId));
const seasonYearRecords=(year,studentId="practitioner-1")=>[
  ...monthRecords(year-1,12,2,`summer-dec-${year}`,studentId),
  ...monthRecords(year,1,4,`summer-jan-${year}`,studentId),...monthRecords(year,2,4,`summer-feb-${year}`,studentId),
  ...[3,4,5,6,7,8,9,10,11].flatMap(month=>monthRecords(year,month,4,`month-${year}-${month}`,studentId)),
];
const evaluate=(records,options={})=>evaluateAchievementEngine({catalog:options.catalog||catalog(),records,exerciseCatalog:options.exerciseCatalog||INITIAL_TEST_EXERCISES,evaluationDate:options.evaluationDate||"2026-12-01",inventories:options.inventories||[]});
const person=(result,id="practitioner-1")=>result.practitioners.find(item=>item.practitionerId===id);
const candidatesFor=(result,definitionId)=>result.candidates.filter(item=>item.definitionId===definitionId);

test("ativação nula desabilita motor, candidatos e inventários",()=>{
  const result=evaluateAchievementEngine({catalog:INITIAL_ACHIEVEMENT_CATALOG,records:[record("x","2026-01-01")],evaluationDate:"2026-01-01"});
  assert.equal(result.state,"disabled");assert.deepEqual(result.candidates,[]);assert.deepEqual(result.inventories,[]);assert.deepEqual(result.practitioners,[]);
});

test("data de avaliação inválida não usa relógio nem cria estado técnico",()=>{
  for(const date of [undefined,"x","2024-12-31"]){const result=evaluateAchievementEngine({catalog:catalog(),evaluationDate:date});assert.equal(result.state,"disabled");assert.ok(result.diagnostics.some(item=>item.code==="evaluation_date_invalid"));assert.equal(result.inventories.length,0)}
});

test("resultado reúne os três avaliadores e separa linhas de progresso",()=>{
  const result=evaluate([...weekRecords("2026-01-05",4),...seasonYearRecords(2026)],{evaluationDate:"2026-12-01"}),progress=person(result).progress;
  assert.equal(result.evaluators.continuous.state,"evaluated");assert.equal(result.evaluators.consecutiveWeeks.state,"evaluated");assert.equal(result.evaluators.seasonal.state,"evaluated");
  assert.ok(progress.continuous.some(item=>item.achievementId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts));assert.equal(progress.consecutiveWeeks.bestStreak>=4,true);assert.ok(progress.seasons.length);assert.ok(progress.annualEditions.length);
});

test("Café e Chá aguardam fonte e nunca geram candidatos",()=>{
  const result=evaluate([record("x","2026-01-01")]),pending=person(result).progress.awaitingDataSource;
  assert.deepEqual(pending.map(item=>item.definitionId),[ACHIEVEMENT_DEFINITION_IDS.coffee,ACHIEVEMENT_DEFINITION_IDS.tea]);assert.equal(pending.every(item=>item.state==="awaiting_data_source"),true);
  assert.equal(candidatesFor(result,ACHIEVEMENT_DEFINITION_IDS.coffee).length,0);assert.equal(candidatesFor(result,ACHIEVEMENT_DEFINITION_IDS.tea).length,0);
});

test("praticantes são independentes e a ordem de entrada não altera o resultado",()=>{
  const records=[...weekRecords("2026-01-05",4,"a","practitioner-a"),...weekRecords("2026-02-02",2,"b","practitioner-b")],before=structuredClone(records);
  const first=evaluate(records,{evaluationDate:"2026-03-01"}),second=evaluate([...records].reverse(),{evaluationDate:"2026-03-01"});
  assert.deepEqual(first,second);assert.deepEqual(records,before);assert.equal(person(first,"practitioner-a").progress.consecutiveWeeks.bestStreak,4);assert.equal(person(first,"practitioner-b").progress.consecutiveWeeks.bestStreak,2);
});

test("décimo treino cria candidato na data civil do registro que atravessa o marco",()=>{
  const records=Array.from({length:10},(_,index)=>record(`workout-${index+1}`,`2026-01-${String(index+1).padStart(2,"0")}`)),result=evaluate(records,{evaluationDate:"2026-01-10"}),items=candidatesFor(result,ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);
  assert.equal(items.length,1);assert.equal(items[0].earnedAt,"2026-01-10");assert.equal(items[0].trigger.recordId,"workout-10");assert.equal(items[0].requiredValue,10);
});

test("um registro pode atravessar mais de um marco sem inventar horários",()=>{
  const exercise={id:"slot",catalogExerciseId:TEST_EXERCISE_IDS.squat,prescriptionMode:"exact",prescriptionUnit:"rep",exactValue:100,load:60};
  const source=record("heavy","2026-02-10","practitioner-1",{blocks:[{id:"block",rounds:1,exercises:[exercise]}]}),result=evaluate([source],{evaluationDate:"2026-02-10"}),items=candidatesFor(result,ACHIEVEMENT_DEFINITION_IDS.squat);
  assert.deepEqual(items.map(item=>item.requiredValue),[1000,5000]);assert.equal(items.every(item=>item.earnedAt==="2026-02-10"),true);assert.equal(items.every(item=>item.trigger.recordId==="heavy"),true);
});

test("mês ativo usa a data do quarto treino que cumpriu o requisito",()=>{
  const result=evaluate(monthRecords(2026,3,4),{evaluationDate:"2026-03-04"}),item=candidatesFor(result,ACHIEVEMENT_DEFINITION_IDS.activeMonths)[0];
  assert.equal(item.earnedAt,"2026-03-04");assert.equal(item.trigger.recordId,"2026-3-4");
});

test("dezembro sazonal é cumprido no segundo treino válido e ignora congelamento",()=>{
  const records=[record("valid-1","2025-12-01"),record("frozen","2025-12-21"),record("valid-2","2025-12-20")],result=evaluate(records,{evaluationDate:"2026-01-01"});
  const summer=person(result).progress.seasons.find(item=>item.definitionId===SEASON_TEMPLATE_IDS.summer&&item.year===2026),december=summer.months.find(item=>item.id==="2025-12");
  assert.equal(december.completed,true);assert.equal(december.requirementMetAt,"2025-12-20");assert.notEqual(december.requirementMetAt,"2025-12-21");
});

test("marco semanal usa o primeiro treino elegível da semana que o completou",()=>{
  const records=weekRecords("2026-01-05",4),result=evaluate(records,{evaluationDate:"2026-01-26"}),item=candidatesFor(result,ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks)[0];
  assert.equal(item.requiredValue,4);assert.equal(item.earnedAt,"2026-01-26");assert.equal(item.trigger.weekId,"2026-01-26");assert.equal(item.trigger.firstEligibleWorkoutId,"week-4");
});

test("quebra posterior reinicia progresso atual e preserva quatro e oito semanas",()=>{
  const firstRecords=weekRecords("2026-01-05",8),first=evaluate(firstRecords,{evaluationDate:"2026-02-23"});
  assert.deepEqual(candidatesFor(first,ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks).map(item=>item.requiredValue),[4,8]);
  const afterBreak=evaluate([...firstRecords,record("after-break","2026-03-09")],{evaluationDate:"2026-03-09",inventories:first.inventories}),inventory=person(afterBreak).inventory;
  assert.equal(person(afterBreak).progress.consecutiveWeeks.currentStreak,1);assert.equal(inventory.items.filter(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks).length,2);
});

test("novo alcance semanal não duplica nem substitui a primeira data",()=>{
  const old=evaluate(weekRecords("2026-01-05",4),{evaluationDate:"2026-01-26"}),laterRecords=weekRecords("2026-03-02",4,"later");
  const later=evaluate(laterRecords,{evaluationDate:"2026-03-23",inventories:old.inventories}),items=person(later).inventory.items.filter(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks);
  assert.equal(items.length,1);assert.equal(items[0].earnedAt,"2026-01-26");
});

test("IDs de candidatos e inventário são determinísticos e idempotentes",()=>{
  const records=Array.from({length:10},(_,index)=>record(`id-${index+1}`,`2026-04-${String(index+1).padStart(2,"0")}`)),first=evaluate(records,{evaluationDate:"2026-04-10"}),second=evaluate(records,{evaluationDate:"2026-04-10",inventories:first.inventories});
  assert.deepEqual(second.candidates,first.candidates);assert.deepEqual(second.inventories,first.inventories);assert.equal(new Set(first.candidates.map(item=>item.id)).size,first.candidates.length);
  assert.equal(first.candidates[0].id,achievementCandidateId(first.candidates[0]));
});

test("estações usam seus encerramentos civis e Quatro Estações encerra na Primavera",()=>{
  const result=evaluate(seasonYearRecords(2026),{evaluationDate:"2026-12-01"});
  const earned=new Map(result.candidates.filter(item=>item.targetType!=="milestone").map(item=>[item.definitionId,item.earnedAt]));
  assert.equal(earned.get(SEASON_TEMPLATE_IDS.summer),"2026-02-28");assert.equal(earned.get(SEASON_TEMPLATE_IDS.autumn),"2026-05-31");assert.equal(earned.get(SEASON_TEMPLATE_IDS.winter),"2026-08-31");assert.equal(earned.get(SEASON_TEMPLATE_IDS.spring),"2026-11-30");assert.equal(earned.get(SEASON_TEMPLATE_IDS.fourSeasons),"2026-11-30");
});

test("Verão bissexto recebe 29 de fevereiro",()=>{
  const records=[...monthRecords(2023,12,2),...monthRecords(2024,1,4),...monthRecords(2024,2,4)],result=evaluate(records,{catalog:catalog("2023-01-01"),evaluationDate:"2024-03-01"});
  assert.equal(candidatesFor(result,SEASON_TEMPLATE_IDS.summer)[0].earnedAt,"2024-02-29");
});

test("estação não produz candidato antes do encerramento",()=>{
  const result=evaluate([...monthRecords(2026,3,4),...monthRecords(2026,4,4),...monthRecords(2026,5,4)],{evaluationDate:"2026-05-30"});
  assert.equal(candidatesFor(result,SEASON_TEMPLATE_IDS.autumn).length,0);assert.equal(person(result).progress.seasons.find(item=>item.definitionId===SEASON_TEMPLATE_IDS.autumn&&item.year===2026).state,"in_progress");
});

test("edições e anos sazonais permanecem independentes",()=>{
  const records=[...seasonYearRecords(2026),...seasonYearRecords(2027)],result=evaluate(records,{evaluationDate:"2027-12-01"}),summer=candidatesFor(result,SEASON_TEMPLATE_IDS.summer);
  assert.deepEqual(summer.map(item=>item.targetId),[`${SEASON_TEMPLATE_IDS.summer}:2026`,`${SEASON_TEMPLATE_IDS.summer}:2027`]);assert.notEqual(summer[0].id,summer[1].id);
});

test("definição arquivada não gera candidato novo e item antigo permanece",()=>{
  const records=Array.from({length:10},(_,index)=>record(`arch-${index}`,`2026-06-${String(index+1).padStart(2,"0")}`)),active=evaluate(records,{evaluationDate:"2026-06-10"});
  const archivedCatalog=catalog();archivedCatalog.definitions=archivedCatalog.definitions.map(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts?{...item,status:"archived"}:item);
  const archived=evaluate(records,{catalog:archivedCatalog,evaluationDate:"2026-06-10",inventories:active.inventories});
  assert.equal(candidatesFor(archived,ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).length,0);assert.ok(person(archived).inventory.items.some(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts));
});

test("definição e registro inválidos geram diagnóstico sem interromper as demais linhas",()=>{
  const badCatalog=catalog();badCatalog.definitions=badCatalog.definitions.map(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.swing?{...item,storageUnit:"meter"}:item);
  const result=evaluate([{},record("valid","2026-07-01")],{catalog:badCatalog,evaluationDate:"2026-07-01"});
  assert.ok(result.diagnostics.some(item=>item.code==="definition_invalid"));assert.ok(result.diagnostics.some(item=>item.code==="identity_missing"));assert.ok(person(result).progress.continuous.some(item=>item.achievementId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts));
});

test("versão futura do inventário é preservada pelo motor",()=>{
  const future={schemaVersion:99,practitionerId:"practitioner-1",items:[{future:true}],metadata:{keep:true}},result=evaluate([],{evaluationDate:"2026-01-01",inventories:[future]});
  assert.deepEqual(person(result).inventory,future);assert.ok(person(result).diagnostics.some(item=>item.code==="inventory_schema_unsupported"));
});

test("motor não usa nome visível como identidade estável",()=>{
  const result=evaluate([record("missing-id","2026-01-01","")],{evaluationDate:"2026-01-01"});
  assert.equal(result.practitioners.length,0);assert.ok(result.diagnostics.some(item=>item.code==="stable_practitioner_identity_missing"));
});

test("módulos permanecem puros, sem persistência, concessão real, React ou relógio",async()=>{
  const [engine,inventory,page,css]=await Promise.all(["achievement-engine.mjs","achievement-inventory.mjs"].map(name=>readFile(new URL(`../app/${name}`,import.meta.url),"utf8")).concat([readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),readFile(new URL("../app/globals.css",import.meta.url),"utf8")]));
  for(const source of [engine,inventory])assert.doesNotMatch(source,/localStorage|getItem\(|setItem\(|window\.|Date\.now|new Date\(\)|AchievementAward|xpGranted|react|<section|<button/);
  assert.doesNotMatch(page,/achievement-engine|achievement-inventory-v1/);assert.doesNotMatch(css,/achievement-inventory|achievement-engine/);assert.doesNotMatch(page,/card-badges|home-badge-feed|sidebar-achievements|received-kudos|achievement-feed/);
});

test("chave técnica nova permanece isolada da chave antiga e de perfis",async()=>{
  const [engine,inventory,page]=await Promise.all(["achievement-engine.mjs","achievement-inventory.mjs","page.tsx"].map(name=>readFile(new URL(`../app/${name}`,import.meta.url),"utf8")));
  assert.match(inventory,/rpg-terra-achievement-inventory-v1/);assert.doesNotMatch(engine,/rpg-terra-achievements|rpg-terra-practitioners|Teste Inicial|Teste Avançado/);assert.match(page,/rpg-terra-achievements/);assert.doesNotMatch(page,/rpg-terra-achievement-inventory-v1/);
});

test("XP, níveis, ranking, testes controlados e Família de conquista continuam fora do motor",async()=>{
  const [page,scenarios]=await Promise.all([readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),readFile(new URL("../app/test-scenarios.mjs",import.meta.url),"utf8")]);
  assert.match(page,/totalXp/);assert.match(page,/practitionerMonthlyRanking/);assert.match(page,/Família de conquista/);assert.match(scenarios,/Teste Inicial/);assert.match(scenarios,/Teste Avançado/);assert.match(scenarios,/isTestData/);
});
