import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  CONQUISTA_DEFINITION_IDS,
  INITIAL_CATALOGO_CONQUISTAS,
  MODELO_TEMPORADA_IDS,
} from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { INITIAL_TEST_EXERCICIOS, TEST_EXERCICIO_IDS } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { conquistaCandidateId, evaluateConquistaEngine } from "../src/funcionalidades/gamificacao/motor-conquistas.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const catalogo=(ativacao="2025-01-01")=>({...structuredClone(INITIAL_CATALOGO_CONQUISTAS),evaluatorActivationDate:ativacao});
const registro=(id,date,studentId="practitioner-1",overrides={})=>({id,studentId,studentName:`Visible ${studentId}`,date,completedAt:`${date}T12:00:00-03:00`,workoutId:"workout-1",workoutName:"Synthetic",letter:"A",sequence:"ABC",cycleNumber:1,prescriptionAssignedAt:"2025-01-01",blocks:[],...overrides});
const addDays=(value,days)=>{const [year,month,day]=value.split("-").map(Number);return new Date(Date.UTC(year,month-1,day+days)).toISOString().slice(0,10)};
const weekRegistros=(start,count,prefix="week",studentId="practitioner-1")=>Array.from({length:count},(_,index)=>registro(`${prefix}-${index+1}`,addDays(start,index*7),studentId));
const monthRegistros=(year,month,count,prefix=`${year}-${month}`,studentId="practitioner-1")=>Array.from({length:count},(_,index)=>registro(`${prefix}-${index+1}`,`${year}-${String(month).padStart(2,"0")}-${String(index+1).padStart(2,"0")}`,studentId));
const temporadaYearRegistros=(year,studentId="practitioner-1")=>[
  ...monthRegistros(year-1,12,2,`summer-dec-${year}`,studentId),
  ...monthRegistros(year,1,4,`summer-jan-${year}`,studentId),...monthRegistros(year,2,4,`summer-feb-${year}`,studentId),
  ...[3,4,5,6,7,8,9,10,11].flatMap(month=>monthRegistros(year,month,4,`month-${year}-${month}`,studentId)),
];
const evaluate=(registros,options={})=>evaluateConquistaEngine({catalog:options.catalog||catalogo(),records: registros,exerciseCatalog:options.exerciseCatalog||INITIAL_TEST_EXERCICIOS,evaluationDate:options.evaluationDate||"2026-12-01",inventories:options.inventories||[]});
const person=(result,id="practitioner-1")=>result.practitioners.find(item=>item.practitionerId===id);
const candidatesFor=(result,definitionId)=>result.candidates.filter(item=>item.definitionId===definitionId);

test("ativação nula desabilita motor, candidatos e inventários",()=>{
  const result=evaluateConquistaEngine({catalog:INITIAL_CATALOGO_CONQUISTAS,records:[registro("x","2026-01-01")],evaluationDate:"2026-01-01"});
  assert.equal(result.state,"disabled");assert.deepEqual(result.candidates,[]);assert.deepEqual(result.inventories,[]);assert.deepEqual(result.practitioners,[]);
});

test("data de avaliação inválida não usa relógio nem cria estado técnico",()=>{
  for(const date of [undefined,"x","2024-12-31"]){const result=evaluateConquistaEngine({catalog:catalogo(),evaluationDate:date});assert.equal(result.state,"disabled");assert.ok(result.diagnostics.some(item=>item.code==="evaluation_date_invalid"));assert.equal(result.inventories.length,0)}
});

test("resultado reúne os três avaliadores e separa linhas de progresso",()=>{
  const result=evaluate([...weekRegistros("2026-01-05",4),...temporadaYearRegistros(2026)],{evaluationDate:"2026-12-01"}),progress=person(result).progress;
  assert.equal(result.evaluators.continuous.state,"evaluated");assert.equal(result.evaluators.consecutiveWeeks.state,"evaluated");assert.equal(result.evaluators.seasonal.state,"evaluated");
  assert.ok(progress.continuous.some(item=>item.achievementId===CONQUISTA_DEFINITION_IDS.completedWorkouts));assert.equal(progress.consecutiveWeeks.bestStreak>=4,true);assert.ok(progress.seasons.length);assert.ok(progress.annualEditions.length);
});

test("Caf\u00e9 e Ch\u00e1 geram candidatos independentes na primeira data v\u00e1lida",()=>{
  const result=evaluate([registro("old","2026-01-01"),registro("both","2026-01-02","practitioner-1",{hadCoffee:true,hadTea:true})],{evaluationDate:"2026-01-02"});
  assert.deepEqual(person(result).progress.awaitingDataSource,[]);
  for(const id of [CONQUISTA_DEFINITION_IDS.coffee,CONQUISTA_DEFINITION_IDS.tea]){const candidates=candidatesFor(result,id);assert.equal(candidates.length,1);assert.equal(candidates[0].earnedAt,"2026-01-02");assert.equal(candidates[0].trigger.recordId,"both");}
});

test("praticantes são independentes e a ordem de entrada não altera o resultado",()=>{
  const registros=[...weekRegistros("2026-01-05",4,"a","practitioner-a"),...weekRegistros("2026-02-02",2,"b","practitioner-b")],before=structuredClone(registros);
  const first=evaluate(registros,{evaluationDate:"2026-03-01"}),second=evaluate([...registros].reverse(),{evaluationDate:"2026-03-01"});
  assert.deepEqual(first,second);assert.deepEqual(registros,before);assert.equal(person(first,"practitioner-a").progress.consecutiveWeeks.bestStreak,4);assert.equal(person(first,"practitioner-b").progress.consecutiveWeeks.bestStreak,2);
});

test("décimo treino cria candidato na data civil do registro que atravessa o marco",()=>{
  const registros=Array.from({length:10},(_,index)=>registro(`workout-${index+1}`,`2026-01-${String(index+1).padStart(2,"0")}`)),result=evaluate(registros,{evaluationDate:"2026-01-10"}),items=candidatesFor(result,CONQUISTA_DEFINITION_IDS.completedWorkouts);
  assert.equal(items.length,1);assert.equal(items[0].earnedAt,"2026-01-10");assert.equal(items[0].trigger.recordId,"workout-10");assert.equal(items[0].requiredValue,10);
});

test("um registro pode atravessar mais de um marco sem inventar horários",()=>{
  const exercicio={id:"slot",catalogExerciseId:TEST_EXERCICIO_IDS.squat,prescriptionMode:"exact",prescriptionUnit:"rep",exactValue:100,load:60};
  const source=registro("heavy","2026-02-10","practitioner-1",{blocks:[{id:"block",rounds:1,exercises:[exercicio]}]}),result=evaluate([source],{evaluationDate:"2026-02-10"}),items=candidatesFor(result,CONQUISTA_DEFINITION_IDS.squat);
  assert.deepEqual(items.map(item=>item.requiredValue),[1000,5000]);assert.equal(items.every(item=>item.earnedAt==="2026-02-10"),true);assert.equal(items.every(item=>item.trigger.recordId==="heavy"),true);
});

test("mês ativo usa a data do quarto treino que cumpriu o requisito",()=>{
  const result=evaluate(monthRegistros(2026,3,4),{evaluationDate:"2026-03-04"}),item=candidatesFor(result,CONQUISTA_DEFINITION_IDS.activeMonths)[0];
  assert.equal(item.earnedAt,"2026-03-04");assert.equal(item.trigger.recordId,"2026-3-4");
});

test("dezembro sazonal é cumprido no segundo treino válido e ignora congelamento",()=>{
  const registros=[registro("valid-1","2025-12-01"),registro("frozen","2025-12-21"),registro("valid-2","2025-12-20")],result=evaluate(registros,{evaluationDate:"2026-01-01"});
  const summer=person(result).progress.seasons.find(item=>item.definitionId===MODELO_TEMPORADA_IDS.summer&&item.year===2026),december=summer.months.find(item=>item.id==="2025-12");
  assert.equal(december.completed,true);assert.equal(december.requirementMetAt,"2025-12-20");assert.notEqual(december.requirementMetAt,"2025-12-21");
});

test("marco semanal usa o primeiro treino elegível da semana que o completou",()=>{
  const registros=weekRegistros("2026-01-05",4),result=evaluate(registros,{evaluationDate:"2026-01-26"}),item=candidatesFor(result,CONQUISTA_DEFINITION_IDS.consecutiveWeeks)[0];
  assert.equal(item.requiredValue,4);assert.equal(item.earnedAt,"2026-01-26");assert.equal(item.trigger.weekId,"2026-01-26");assert.equal(item.trigger.firstEligibleWorkoutId,"week-4");
});

test("quebra posterior reinicia progresso atual e preserva quatro e oito semanas",()=>{
  const firstRegistros=weekRegistros("2026-01-05",8),first=evaluate(firstRegistros,{evaluationDate:"2026-02-23"});
  assert.deepEqual(candidatesFor(first,CONQUISTA_DEFINITION_IDS.consecutiveWeeks).map(item=>item.requiredValue),[4,8]);
  const afterBreak=evaluate([...firstRegistros,registro("after-break","2026-03-09")],{evaluationDate:"2026-03-09",inventories:first.inventories}),inventario=person(afterBreak).inventory;
  assert.equal(person(afterBreak).progress.consecutiveWeeks.currentStreak,1);assert.equal(inventario.items.filter(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.consecutiveWeeks).length,2);
});

test("novo alcance semanal não duplica nem substitui a primeira data",()=>{
  const old=evaluate(weekRegistros("2026-01-05",4),{evaluationDate:"2026-01-26"}),laterRegistros=weekRegistros("2026-03-02",4,"later");
  const later=evaluate(laterRegistros,{evaluationDate:"2026-03-23",inventories:old.inventories}),items=person(later).inventory.items.filter(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.consecutiveWeeks);
  assert.equal(items.length,1);assert.equal(items[0].earnedAt,"2026-01-26");
});

test("IDs de candidatos e inventário são determinísticos e idempotentes",()=>{
  const registros=Array.from({length:10},(_,index)=>registro(`id-${index+1}`,`2026-04-${String(index+1).padStart(2,"0")}`)),first=evaluate(registros,{evaluationDate:"2026-04-10"}),second=evaluate(registros,{evaluationDate:"2026-04-10",inventories:first.inventories});
  assert.deepEqual(second.candidates,first.candidates);assert.deepEqual(second.inventories,first.inventories);assert.equal(new Set(first.candidates.map(item=>item.id)).size,first.candidates.length);
  assert.equal(first.candidates[0].id,conquistaCandidateId(first.candidates[0]));
});

test("estações usam seus encerramentos civis e Quatro Estações encerra na Primavera",()=>{
  const result=evaluate(temporadaYearRegistros(2026),{evaluationDate:"2026-12-01"});
  const earned=new Map(result.candidates.filter(item=>item.targetType!=="milestone").map(item=>[item.definitionId,item.earnedAt]));
  assert.equal(earned.get(MODELO_TEMPORADA_IDS.summer),"2026-02-28");assert.equal(earned.get(MODELO_TEMPORADA_IDS.autumn),"2026-05-31");assert.equal(earned.get(MODELO_TEMPORADA_IDS.winter),"2026-08-31");assert.equal(earned.get(MODELO_TEMPORADA_IDS.spring),"2026-11-30");assert.equal(earned.get(MODELO_TEMPORADA_IDS.fourSeasons),"2026-11-30");
});

test("Verão bissexto recebe 29 de fevereiro",()=>{
  const registros=[...monthRegistros(2023,12,2),...monthRegistros(2024,1,4),...monthRegistros(2024,2,4)],result=evaluate(registros,{catalog:catalogo("2023-01-01"),evaluationDate:"2024-03-01"});
  assert.equal(candidatesFor(result,MODELO_TEMPORADA_IDS.summer)[0].earnedAt,"2024-02-29");
});

test("estação não produz candidato antes do encerramento",()=>{
  const result=evaluate([...monthRegistros(2026,3,4),...monthRegistros(2026,4,4),...monthRegistros(2026,5,4)],{evaluationDate:"2026-05-30"});
  assert.equal(candidatesFor(result,MODELO_TEMPORADA_IDS.autumn).length,0);assert.equal(person(result).progress.seasons.find(item=>item.definitionId===MODELO_TEMPORADA_IDS.autumn&&item.year===2026).state,"in_progress");
});

test("edições e anos sazonais permanecem independentes",()=>{
  const registros=[...temporadaYearRegistros(2026),...temporadaYearRegistros(2027)],result=evaluate(registros,{evaluationDate:"2027-12-01"}),summer=candidatesFor(result,MODELO_TEMPORADA_IDS.summer);
  assert.deepEqual(summer.map(item=>item.targetId),[`${MODELO_TEMPORADA_IDS.summer}:2026`,`${MODELO_TEMPORADA_IDS.summer}:2027`]);assert.notEqual(summer[0].id,summer[1].id);
});

test("definição arquivada não gera candidato novo e item antigo permanece",()=>{
  const registros=Array.from({length:10},(_,index)=>registro(`arch-${index}`,`2026-06-${String(index+1).padStart(2,"0")}`)),active=evaluate(registros,{evaluationDate:"2026-06-10"});
  const archivedCatalogo=catalogo();archivedCatalogo.definitions=archivedCatalogo.definitions.map(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts?{...item,status:"archived"}:item);
  const archived=evaluate(registros,{catalog:archivedCatalogo,evaluationDate:"2026-06-10",inventories:active.inventories});
  assert.equal(candidatesFor(archived,CONQUISTA_DEFINITION_IDS.completedWorkouts).length,0);assert.ok(person(archived).inventory.items.some(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts));
});

test("definição e registro inválidos geram diagnóstico sem interromper as demais linhas",()=>{
  const badCatalogo=catalogo();badCatalogo.definitions=badCatalogo.definitions.map(item=>item.id===CONQUISTA_DEFINITION_IDS.swing?{...item,storageUnit:"meter"}:item);
  const result=evaluate([{},registro("valid","2026-07-01")],{catalog:badCatalogo,evaluationDate:"2026-07-01"});
  assert.ok(result.diagnostics.some(item=>item.code==="definition_invalid"));assert.ok(result.diagnostics.some(item=>item.code==="identity_missing"));assert.ok(person(result).progress.continuous.some(item=>item.achievementId===CONQUISTA_DEFINITION_IDS.completedWorkouts));
});

test("versão futura do inventário é preservada pelo motor",()=>{
  const future={schemaVersion:99,practitionerId:"practitioner-1",items:[{future:true}],metadata:{keep:true}},result=evaluate([],{evaluationDate:"2026-01-01",inventories:[future]});
  assert.deepEqual(person(result).inventory,future);assert.ok(person(result).diagnostics.some(item=>item.code==="inventory_schema_unsupported"));
});

test("motor não usa nome visível como identidade estável",()=>{
  const result=evaluate([registro("missing-id","2026-01-01","")],{evaluationDate:"2026-01-01"});
  assert.equal(result.practitioners.length,0);assert.ok(result.diagnostics.some(item=>item.code==="stable_practitioner_identity_missing"));
});

test("módulos permanecem puros, sem persistência, concessão real, React ou relógio",async()=>{
  const [engine,inventario,page,css]=await Promise.all(["motor-conquistas.mjs","inventario-conquistas.mjs"].map(name=>readFile(new URL(`../src/funcionalidades/gamificacao/${name}`,import.meta.url),"utf8")).concat([readAppSource(),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]));
  for(const source of [engine,inventario])assert.doesNotMatch(source,/localStorage|getItem\(|setItem\(|window\.|Date\.now|new Date\(\)|AchievementAward|xpGranted|react|<section|<button/);
  assert.doesNotMatch(page,/achievement-engine|achievement-inventory-v1/);assert.doesNotMatch(css,/achievement-inventory|achievement-engine/);assert.doesNotMatch(page,/card-badges|home-badge-feed|sidebar-achievements|received-kudos|achievement-feed/);
});

test("chave técnica nova permanece isolada da chave antiga e de perfis",async()=>{
  const [engine,inventario]=await Promise.all(["motor-conquistas.mjs","inventario-conquistas.mjs"].map(name=>readFile(new URL(`../src/funcionalidades/gamificacao/${name}`,import.meta.url),"utf8")));const page=await readAppSource();
  assert.match(inventario,/terra-conquistas-inventario-v1/);assert.doesNotMatch(engine,/terra-alunos|Teste Inicial|Teste Avançado/);assert.doesNotMatch(page,/terra-conquistas-inventario-v1/);
});

test("XP, níveis, ranking, testes controlados e Família de conquista continuam fora do motor",async()=>{
  const [page,scenarios]=await Promise.all([readAppSource(),readFile(new URL("../src/funcionalidades/gamificacao/cenarios-teste.mjs",import.meta.url),"utf8")]);
  assert.match(page,/totalXp/);assert.match(page,/mensalAlunoRanking/);assert.match(page,/Família de conquista/);assert.match(scenarios,/Teste Inicial/);assert.match(scenarios,/Teste Avançado/);assert.match(scenarios,/isTestData/);
});
