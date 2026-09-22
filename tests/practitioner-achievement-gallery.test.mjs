import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ACHIEVEMENT_CATALOG_STORAGE_KEY,
  ACHIEVEMENT_DEFINITION_IDS,
  INITIAL_ACHIEVEMENT_CATALOG,
  SEASON_TEMPLATE_IDS,
} from "../app/achievement-catalog.mjs";
import { buildPractitionerAchievementGallery, formatGalleryCivilDate, formatGalleryCivilMonth, formatGalleryCivilPeriod } from "../app/achievement-gallery.mjs";
import { ACHIEVEMENT_INVENTORY_STORAGE_KEY } from "../app/achievement-inventory.mjs";
import { TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY } from "../app/test-achievement-persistence.mjs";
import { INITIAL_TEST_PROFILES, TEST_PROFILE_IDS } from "../app/test-scenarios.mjs";

const profile = key => structuredClone(INITIAL_TEST_PROFILES.find(item => item.id === TEST_PROFILE_IDS[key]));
const entry = (id, date, practitioner = profile("initial"), extra = {}) => ({
  id, studentId:practitioner.name, studentName:practitioner.name, date,
  completedAt:`${date}T12:00:00-03:00`, workoutId:"workout-test", workoutName:"Treino controlado",
  letter:"A", sequence:"A", cycleNumber:1, prescriptionAssignedAt:date, xpGranted:200, blocks:[], ...extra,
});
const history = (practitioner, entries) => ({ [practitioner.name]:entries });
const activationDocument = practitionerId => ({ schemaVersion:1,activations:[{ practitionerId,activatedAt:"2026-01-01",sourceHistoryEntryId:"activation-entry" }] });
const emptyInventoryDocument = practitionerId => ({ schemaVersion:1,inventories:[{ schemaVersion:1,practitionerId,items:[],firstEarnedAt:null }] });
const earnedItem = (definitionId, targetId, earnedAt="2026-01-10") => ({
  id:`earned:${definitionId}:${targetId}`, definitionId, targetId, targetType:"milestone", evaluator:"continuous",
  unit:"workout_count", requiredValue:10, earnedAt, source:{ type:"threshold" }, structuralVersion:1, state:"earned",
});
function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial)), reads = [], writes = [];
  return {
    reads, writes,
    getItem(key) { reads.push(key); return values.get(key) ?? null; },
    setItem(key, value) { writes.push([key,value]); values.set(key,value); },
  };
}
function activeStorage(practitioner, inventoryDocument = emptyInventoryDocument(practitioner.id), catalog) {
  return memoryStorage({
    [TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY]:JSON.stringify(activationDocument(practitioner.id)),
    [ACHIEVEMENT_INVENTORY_STORAGE_KEY]:JSON.stringify(inventoryDocument),
    ...(catalog ? { [ACHIEVEMENT_CATALOG_STORAGE_KEY]:JSON.stringify(catalog) } : {}),
  });
}
const build = ({ practitioner=profile("initial"),storage=activeStorage(practitioner),entries=[],date="2026-08-01",exerciseCatalog=[] }={}) => ({
  storage,
  model:buildPractitionerAchievementGallery({ profile:practitioner,storage,history:history(practitioner,entries),exerciseCatalog,getEvaluationDate:()=>date }),
});
const section = (model, id) => model.sections.find(item => item.id === id);
const card = (model, definitionId) => model.sections.flatMap(item => item.cards).find(item => item.definitionId === definitionId);

test("Galeria autoriza exclusivamente os dois IDs controlados quando isTestData é true",()=>{
  for(const key of ["initial","advanced"])assert.equal(build({practitioner:profile(key)}).model.visible,true);
  for(const practitioner of [
    {...profile("initial"),id:"real-profile"},
    {...profile("initial"),isTestData:false},
    {...profile("initial"),id:"practitioner-test-control"},
    {id:"practitioner-test-initial",name:"Teste Inicial",isTestData:undefined},
  ])assert.equal(buildPractitionerAchievementGallery({profile:practitioner,storage:memoryStorage(),history:{},getEvaluationDate:()=>"2026-08-01"}).visible,false);
});

test("perfil real, nome parecido e perfil genérico de teste não consultam nem expõem dados",()=>{
  for(const practitioner of [
    {id:"real-1",name:"Teste Inicial",isTestData:false},
    {id:"real-2",name:"Teste Inicial parecido",isTestData:true},
    {id:"test-generic",name:"Teste genérico",isTestData:true},
  ]){
    const storage=memoryStorage(),result=buildPractitionerAchievementGallery({profile:practitioner,storage,history:new Proxy({}, {get(){throw new Error("history touched")}}),getEvaluationDate:()=>{throw new Error("clock touched")}});
    assert.deepEqual(result,{visible:false,state:"hidden"});assert.deepEqual(storage.reads,[]);assert.deepEqual(storage.writes,[]);
  }
});

test("perfil controlado inativo vê mensagem simples sem relógio, histórico, catálogo ou inventário",()=>{
  const practitioner=profile("initial"),storage=memoryStorage(),historyGuard=new Proxy({}, {get(){throw new Error("history touched")}}),before=structuredClone(INITIAL_ACHIEVEMENT_CATALOG);
  const result=buildPractitionerAchievementGallery({profile:practitioner,storage,history:historyGuard,getEvaluationDate:()=>{throw new Error("clock touched")}});
  assert.equal(result.state,"inactive");assert.match(result.message,/primeiro treino concluído/i);assert.deepEqual(storage.reads,[TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY]);assert.deepEqual(storage.writes,[]);assert.deepEqual(INITIAL_ACHIEVEMENT_CATALOG,before);
});

test("abertura ativa é somente leitura e não altera catálogo, histórico ou inventário",()=>{
  const practitioner=profile("initial"),entries=[entry("one","2026-01-05",practitioner)],storage=activeStorage(practitioner),historyInput=history(practitioner,entries),beforeHistory=structuredClone(historyInput),beforeCatalog=structuredClone(INITIAL_ACHIEVEMENT_CATALOG);
  const first=buildPractitionerAchievementGallery({profile:practitioner,storage,history:historyInput,getEvaluationDate:()=>"2026-01-05"});
  const second=buildPractitionerAchievementGallery({profile:practitioner,storage,history:historyInput,getEvaluationDate:()=>"2026-01-05"});
  assert.equal(first.state,"active");assert.deepEqual(second,first);assert.deepEqual(storage.writes,[]);assert.deepEqual(historyInput,beforeHistory);assert.deepEqual(INITIAL_ACHIEVEMENT_CATALOG,beforeCatalog);assert.equal(INITIAL_ACHIEVEMENT_CATALOG.evaluatorActivationDate,null);
});

test("inventário persistido é a autoridade para adquirido, data civil e primeiro marco",()=>{
  const practitioner=profile("initial"),definition=INITIAL_ACHIEVEMENT_CATALOG.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts),item=earnedItem(definition.id,definition.milestones[0].id,"2026-02-03");
  const inventory={schemaVersion:1,inventories:[{schemaVersion:1,practitionerId:practitioner.id,items:[item],firstEarnedAt:"2026-02-03"}]};
  const model=build({practitioner,storage:activeStorage(practitioner,inventory)}).model,workouts=card(model,definition.id);
  assert.equal(model.earnedCount,1);assert.equal(model.firstEarnedAt,"2026-02-03");assert.equal(workouts.status,"earned");assert.deepEqual(workouts.earnedItems.map(mark=>mark.earnedAt),["2026-02-03"]);assert.equal(workouts.earnedItems[0].label,definition.milestones[0].label);assert.equal(workouts.emblems[0].visualState,"earned");assert.equal(workouts.emblems[0].earnedAtLabel,"03/02/2026");assert.equal(workouts.emblems[1].visualState,"locked");
});

test("candidatos apenas calculados não aparecem como conquistas adquiridas",()=>{
  const practitioner=profile("initial"),entries=Array.from({length:10},(_,index)=>entry(`w-${index}`,`2026-01-${String(index+1).padStart(2,"0")}`,practitioner)),{model,storage}=build({practitioner,entries,date:"2026-01-10"});
  const workouts=card(model,ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);
  assert.equal(workouts.currentLabel,"10 treinos");assert.equal(workouts.status,"progress");assert.equal(workouts.earnedItems.length,0);assert.equal(model.earnedCount,0);assert.equal(workouts.emblems[0].visualState,"locked");assert.equal(workouts.emblems[1].visualState,"current");assert.deepEqual(storage.writes,[]);
});

test("progresso contínuo reflete imediatamente o histórico recém-concluído sem duplicar escrita",()=>{
  const practitioner=profile("initial"),storage=activeStorage(practitioner),before=build({practitioner,storage,entries:[],date:"2026-01-05"}).model,after=build({practitioner,storage,entries:[entry("new","2026-01-05",practitioner)],date:"2026-01-05"}).model;
  assert.equal(card(before,ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).currentLabel,"0 treinos");assert.equal(card(after,ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).currentLabel,"1 treinos");assert.equal(card(after,ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).emblems[0].visualState,"current");assert.deepEqual(storage.writes,[]);
});

test("ordem, nomes, descrições, marcos e unidade visual vêm do catálogo vigente",()=>{
  const practitioner=profile("initial"),catalog=structuredClone(INITIAL_ACHIEVEMENT_CATALOG),definition=catalog.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.squat);
  definition.name="Agachamento catalogado";definition.description="Descrição declarativa";definition.displayOrder=1;definition.milestones[0].label="Marco do catálogo";
  const model=build({practitioner,storage:activeStorage(practitioner,emptyInventoryDocument(practitioner.id),catalog)}).model,first=section(model,"continuous").cards[0];
  assert.equal(first.name,"Agachamento catalogado");assert.equal(first.description,"Descrição declarativa");assert.equal(first.futureItems[0].label,"Marco do catálogo");assert.equal(first.currentLabel,"0 t");
});

test("Caf\u00e9 e Ch\u00e1 aparecem na Galeria como conquistas cont\u00ednuas",()=>{
  const model=build().model,continuous=section(model,"continuous").cards,waiting=section(model,"awaiting").cards;
  assert.deepEqual(waiting,[]);
  for(const id of [ACHIEVEMENT_DEFINITION_IDS.coffee,ACHIEVEMENT_DEFINITION_IDS.tea]){const item=continuous.find(card=>card.definitionId===id);assert.ok(item);assert.equal(item.emblems.length,5);}
});

test("semana atual, melhor sequência, quebra e marcos permanentes ficam distintos",()=>{
  const practitioner=profile("initial"),entries=[entry("a","2026-01-05",practitioner),entry("b","2026-01-12",practitioner)],model=build({practitioner,entries,date:"2026-01-26"}).model,weeks=card(model,ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks);
  assert.equal(weeks.currentLabel,"Sequência atual: 0 semana(s)");assert.equal(weeks.detailLabel,"Melhor sequência: 2 semana(s)");assert.match(weeks.breakLabel,/19\/01\/2026/);assert.doesNotMatch(weeks.breakLabel,/2026-01-19/);assert.match(weeks.restartLabel,/reinicia automaticamente.*permanecem/i);assert.deepEqual(weeks.futureItems.map(item=>item.label),["4","8","12","26","52"]);
});

test("edições sazonais exibidas são as derivadas pelo motor, com meses e período corretos",()=>{
  const practitioner=profile("initial"),month=(year,number,count)=>Array.from({length:count},(_,i)=>entry(`${year}-${number}-${i}`,`${year}-${String(number).padStart(2,"0")}-${String(i+1).padStart(2,"0")}`,practitioner)),activation={schemaVersion:1,activations:[{practitionerId:practitioner.id,activatedAt:"2025-12-01",sourceHistoryEntryId:"activation-entry"}]},storage=memoryStorage({[TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY]:JSON.stringify(activation),[ACHIEVEMENT_INVENTORY_STORAGE_KEY]:JSON.stringify(emptyInventoryDocument(practitioner.id))});
  const entries=[...month(2025,12,2),...month(2026,1,4),...month(2026,2,4)],model=build({practitioner,storage,entries,date:"2026-03-01"}).model,summer=section(model,"seasons").cards.find(item=>item.definitionId===SEASON_TEMPLATE_IDS.summer&&item.id.endsWith(":2026"));
  assert.ok(summer);assert.equal(summer.name,"Verão 2026");assert.equal(summer.periodLabel,"01/12/2025 a 28/02/2026");assert.deepEqual(summer.months.map(item=>[item.id,item.label,item.count,item.required,item.completed]),[["2025-12","dezembro/2025",2,2,true],["2026-01","janeiro/2026",4,4,true],["2026-02","fevereiro/2026",4,4,true]]);assert.equal(summer.status,"progress");
});

test("Quatro Estações mantém edição anual separada e não mistura anos",()=>{
  const practitioner=profile("initial"),entries=[entry("seed","2026-01-05",practitioner)],model=build({practitioner,entries,date:"2026-12-01"}).model,annual=section(model,"four-seasons").cards;
  assert.ok(annual.length>0);assert.equal(annual.every(item=>item.definitionId===SEASON_TEMPLATE_IDS.fourSeasons),true);assert.equal(new Set(annual.map(item=>item.id)).size,annual.length);assert.equal(annual.every(item=>item.currentLabel?.endsWith("estações")),true);
});

test("perfil avançado usa somente seu próprio histórico e inventário",()=>{
  const initial=profile("initial"),advanced=profile("advanced"),document={schemaVersion:1,activations:[{practitionerId:initial.id,activatedAt:"2026-01-01",sourceHistoryEntryId:"i"},{practitionerId:advanced.id,activatedAt:"2026-01-01",sourceHistoryEntryId:"a"}]},storage=memoryStorage({[TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY]:JSON.stringify(document),[ACHIEVEMENT_INVENTORY_STORAGE_KEY]:JSON.stringify({schemaVersion:1,inventories:[emptyInventoryDocument(initial.id).inventories[0],emptyInventoryDocument(advanced.id).inventories[0]]})});
  const combined={...history(initial,[entry("i1","2026-01-05",initial)]),...history(advanced,[entry("a1","2026-01-05",advanced),entry("a2","2026-01-06",advanced)])},model=buildPractitionerAchievementGallery({profile:advanced,storage,history:combined,getEvaluationDate:()=>"2026-01-06"});
  assert.equal(model.practitionerId,advanced.id);assert.equal(card(model,ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).currentLabel,"2 treinos");
});

test("integração da aba é restrita por modelo técnico e continua disponível ao treinador que abre o perfil controlado",async()=>{
  const page=await readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),component=await readFile(new URL("../components/achievements/PractitionerAchievementGallery.tsx",import.meta.url),"utf8");
  assert.match(page,/achievementGalleryVisible && <button/);assert.match(page,/Galeria de Conquistas/);assert.doesNotMatch(page,/currentRole\s*===\s*["']practitioner["'].*achievementGalleryVisible/);assert.match(component,/Galeria de Conquistas/);assert.match(component,/marcos conquistados/);
});

test("UI usa emblemas oficiais de forma responsiva e continua sem ações de escrita",async()=>{
  const component=await readFile(new URL("../components/achievements/PractitionerAchievementGallery.tsx",import.meta.url),"utf8"),css=await readFile(new URL("../app/globals.css",import.meta.url),"utf8"),adapter=await readFile(new URL("../app/achievement-gallery.mjs",import.meta.url),"utf8");
  assert.match(component,/AchievementEmblem/);assert.doesNotMatch(component,/<img|localStorage|setItem|removeItem|incorporateAchievementCandidates/);assert.doesNotMatch(adapter,/setItem|removeItem|clearTestAchievementPersistence|processTestAchievementCompletion/);assert.match(css,/\.achievement-gallery-view/);assert.match(css,/@media\(max-width:620px\)/);assert.match(css,/carv|#151515|#1b1b1b/i);assert.match(css,/ferrugem|#ba5e31|#cd6736/i);
});

test("microetapa não cria Biblioteca Mestra, notificação, ativação real ou concessão visual",async()=>{
  const sources=(await Promise.all(["../app/achievement-gallery.mjs","../components/achievements/PractitionerAchievementGallery.tsx"].map(path=>readFile(new URL(path,import.meta.url),"utf8")))).join("\n");
  assert.doesNotMatch(sources,/Biblioteca Mestra|toast|notification|grantAchievement|awardAchievement|Supabase|migration|fetch\(/i);assert.doesNotMatch(sources,/evaluatorActivationDate\s*:\s*["']\d{4}/);
});

test("formatador civil apresenta os doze meses em português sem alterar códigos internos",()=>{
  const expected=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  assert.deepEqual(expected.map((name,index)=>formatGalleryCivilMonth(`2026-${String(index+1).padStart(2,"0")}`)),expected.map(name=>`${name}/2026`));
  assert.equal(formatGalleryCivilMonth("2026-08"),"agosto/2026");assert.equal(formatGalleryCivilMonth("2025-12"),"dezembro/2025");assert.equal(formatGalleryCivilMonth("2026-13"),null);
});

test("datas e intervalos civis usam dd/mm/aaaa sem conversão de fuso",()=>{
  assert.equal(formatGalleryCivilDate("2025-12-01"),"01/12/2025");assert.equal(formatGalleryCivilDate("2026-02-28"),"28/02/2026");assert.equal(formatGalleryCivilDate("2026-08-29"),"29/08/2026");assert.equal(formatGalleryCivilPeriod("2025-12-01","2026-02-28"),"01/12/2025 a 28/02/2026");assert.equal(formatGalleryCivilPeriod("2026-03-01","2026-05-31"),"01/03/2026 a 31/05/2026");assert.equal(formatGalleryCivilPeriod("2026-06-01","2026-08-31"),"01/06/2026 a 31/08/2026");assert.equal(formatGalleryCivilPeriod("2026-09-01","2026-11-30"),"01/09/2026 a 30/11/2026");assert.equal(formatGalleryCivilDate("2026-02-30"),null);
});

test("cartões preservam datas e IDs técnicos internamente, mas não os deixam visíveis",()=>{
  const practitioner=profile("initial"),entries=[entry("x","2026-01-05",practitioner)],model=build({practitioner,entries,date:"2026-12-01"}).model,seasonCards=section(model,"seasons").cards;
  assert.equal(model.activationDate,"2026-01-01");assert.equal(model.evaluationDate,"2026-12-01");assert.equal(seasonCards.every(item=>/^achievement-season-.+-v1:\d{4}$/.test(item.id)),true);
  const visible=JSON.stringify(seasonCards.map(item=>({periodLabel:item.periodLabel,months:item.months?.map(month=>month.label)})));
  assert.doesNotMatch(visible,/\b\d{4}-\d{2}(?:-\d{2})?\b/);assert.match(visible,/janeiro\/2026/);
});

test("descrições e marcos futuros recebem regras maiores e continuam responsivos",async()=>{
  const css=await readFile(new URL("../app/globals.css",import.meta.url),"utf8");
  assert.match(css,/\.achievement-gallery-card header p\{font-size:13px;line-height:1\.55;overflow-wrap:anywhere\}/);
  assert.match(css,/\.achievement-gallery-future span\{[^}]*font-size:11px;[^}]*overflow-wrap:anywhere/);
  assert.match(css,/\.achievement-gallery-grid\{grid-template-columns:minmax\(0,1fr\)\}/);assert.match(css,/\.achievement-gallery-months\{grid-template-columns:1fr\}/);
});
