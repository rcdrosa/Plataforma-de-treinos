import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ACHIEVEMENT_CATALOG_STORAGE_KEY,
  ACHIEVEMENT_DEFINITION_IDS,
  INITIAL_ACHIEVEMENT_CATALOG,
} from "../app/achievement-catalog.mjs";
import { ACHIEVEMENT_INVENTORY_STORAGE_KEY } from "../app/achievement-inventory.mjs";
import {
  TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY,
  clearTestAchievementPersistence,
  hydrateTestAchievementPersistence,
  isAuthorizedTestAchievementProfile,
  processTestAchievementCompletion,
} from "../app/test-achievement-persistence.mjs";
import { INITIAL_TEST_PROFILES, TEST_PROFILE_IDS } from "../app/test-scenarios.mjs";

function memoryStorage(initial = {}, failKey = "") {
  const values = new Map(Object.entries(initial));
  const writes = [];
  return {
    values,
    writes,
    failKey,
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (key === this.failKey) throw new Error("storage failure");
      writes.push([key, value]);
      values.set(key, value);
    },
    removeItem: key => values.delete(key),
  };
}

const profile = key => structuredClone(INITIAL_TEST_PROFILES.find(item => item.id === TEST_PROFILE_IDS[key]));
const entry = (id, date, practitioner = profile("initial")) => ({
  id,
  studentId: practitioner.name,
  studentName: practitioner.name,
  date,
  completedAt: `${date}T12:00:00-03:00`,
  workoutId: "workout-test",
  workoutName: "Treino controlado",
  letter: "A",
  sequence: "A",
  cycleNumber: 1,
  prescriptionAssignedAt: date,
  xpGranted: 200,
  blocks: [],
});
const history = (practitioner, entries) => ({ [practitioner.name]: entries });
const completion = item => ({ applied:true,entry:item });
const catalogWithWorkoutMilestones = (values = [1, 2]) => {
  const catalog = structuredClone(INITIAL_ACHIEVEMENT_CATALOG);
  catalog.definitions = catalog.definitions.map(definition => definition.id === ACHIEVEMENT_DEFINITION_IDS.completedWorkouts
    ? { ...definition,milestones:definition.milestones.map((milestone,index)=>index<values.length?{...milestone,value:values[index]}:milestone) }
    : definition);
  return catalog;
};
const runCompletion = ({ storage=memoryStorage(),practitioner=profile("initial"),item=entry("entry-1","2026-09-01",practitioner),entries,catalog=catalogWithWorkoutMilestones(),completionResult }={}) => ({
  storage,
  practitioner,
  item,
  result:processTestAchievementCompletion({
    storage,
    profile:practitioner,
    completionResult:completionResult === undefined ? completion(item) : completionResult,
    history:history(practitioner,entries || [item]),
    catalog,
    exerciseCatalog:[],
  }),
});

test("catálogo global continua nulo e autorização exige ID controlado com flag real",()=>{
  assert.equal(INITIAL_ACHIEVEMENT_CATALOG.evaluatorActivationDate,null);
  assert.equal(isAuthorizedTestAchievementProfile(profile("initial")),true);
  assert.equal(isAuthorizedTestAchievementProfile(profile("advanced")),true);
  assert.equal(isAuthorizedTestAchievementProfile({...profile("initial"),isTestData:false}),false);
  assert.equal(isAuthorizedTestAchievementProfile({id:"fake-test",name:"Teste Inicial",isTestData:true}),false);
  assert.equal(isAuthorizedTestAchievementProfile({id:"real",name:"Teste Avançado",isTestData:false}),false);
});

test("abrir aplicação, perfil ou treino não ativa nem cria documentos",()=>{
  const storage=memoryStorage();
  const result=hydrateTestAchievementPersistence({storage,profiles:[profile("initial")],history:{},catalog:INITIAL_ACHIEVEMENT_CATALOG});
  assert.deepEqual(result.processedProfileIds,[]);assert.equal(storage.values.size,0);assert.equal(storage.writes.length,0);
});

test("abandono, conclusão parcial e evento não aplicado não ativam",()=>{
  for(const completionResult of [null,{applied:false},{applied:true,entry:{id:"partial",date:"2026-09-01"}}]){
    const storage=memoryStorage(),result=runCompletion({storage,completionResult}).result;
    assert.equal(result.processed,false);assert.equal(storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY),null);
  }
});

test("conclusão precisa existir no histórico aceito antes de ativar",()=>{
  const practitioner=profile("initial"),item=entry("new","2026-09-01",practitioner),storage=memoryStorage();
  const result=runCompletion({storage,practitioner,item,entries:[]}).result;
  assert.equal(result.reason,"completion_not_committed");assert.equal(storage.values.size,0);
});

test("primeiro WorkoutHistoryEntry válido ativa pela data civil e já conta",()=>{
  const {storage,item,result}=runCompletion();
  assert.equal(result.processed,true);assert.equal(result.activation.activatedAt,item.date);assert.equal(result.activation.sourceHistoryEntryId,item.id);
  const activations=JSON.parse(storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY));
  assert.equal(activations.activations[0].activatedAt,"2026-09-01");
  assert.equal(result.inventory.items.length,1);assert.equal(result.inventory.items[0].earnedAt,"2026-09-01");
  assert.equal(INITIAL_ACHIEVEMENT_CATALOG.evaluatorActivationDate,null);
});

test("histórico anterior à ativação não conta e o segundo treino posterior incorpora",()=>{
  const practitioner=profile("initial"),before=entry("before","2026-08-31",practitioner),first=entry("first","2026-09-01",practitioner),second=entry("second","2026-09-02",practitioner),storage=memoryStorage(),catalog=catalogWithWorkoutMilestones([2,3]);
  const initial=runCompletion({storage,practitioner,item:first,entries:[before,first],catalog}).result;
  assert.equal(initial.inventory.items.length,0);
  const later=runCompletion({storage,practitioner,item:second,entries:[before,first,second],catalog}).result;
  assert.equal(later.inventory.items.length,1);assert.equal(later.inventory.items[0].earnedAt,"2026-09-02");
});

test("ativações dos dois perfis são independentes",()=>{
  const storage=memoryStorage(),initial=profile("initial"),advanced=profile("advanced"),first=entry("initial-1","2026-09-01",initial),second=entry("advanced-1","2026-10-05",advanced);
  runCompletion({storage,practitioner:initial,item:first});
  let activations=JSON.parse(storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY)).activations;
  assert.deepEqual(activations.map(item=>item.practitionerId),[initial.id]);
  runCompletion({storage,practitioner:advanced,item:second});
  activations=JSON.parse(storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY)).activations;
  assert.deepEqual(activations.map(item=>[item.practitionerId,item.activatedAt]),[[advanced.id,"2026-10-05"],[initial.id,"2026-09-01"]]);
  const inventories=JSON.parse(storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY)).inventories;
  assert.deepEqual(inventories.map(item=>item.practitionerId),[advanced.id,initial.id]);
});

test("nome semelhante, perfil real, flag genérica e ID controlado sem flag são rejeitados",()=>{
  const variants=[{id:"real",name:"Teste Inicial",isTestData:false},{id:"generic",name:"Genérico",isTestData:true},{...profile("advanced"),isTestData:false}];
  for(const practitioner of variants){const storage=memoryStorage(),item=entry("x","2026-09-01",practitioner),result=runCompletion({storage,practitioner,item}).result;assert.equal(result.reason,"profile_not_authorized");assert.equal(storage.values.size,0)}
});

test("filtro de autorização ocorre antes de acessar o histórico geral",()=>{
  const storage=memoryStorage(),guarded=new Proxy({}, { get(){throw new Error("history accessed") } });
  assert.doesNotThrow(()=>hydrateTestAchievementPersistence({storage,profiles:[{id:"real",name:"Real",isTestData:false}],history:guarded,catalog:INITIAL_ACHIEVEMENT_CATALOG}));
  assert.equal(storage.values.size,0);
});

test("hidratação preserva ativação e restaura inventário sem duplicar",()=>{
  const first=runCompletion(),rawActivation=first.storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY),rawInventory=first.storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY);
  first.storage.writes.length=0;
  const hydrated=hydrateTestAchievementPersistence({storage:first.storage,profiles:[first.practitioner],history:history(first.practitioner,[first.item]),catalog:catalogWithWorkoutMilestones()});
  assert.deepEqual(hydrated.processedProfileIds,[first.practitioner.id]);assert.equal(hydrated.inventoryWritten,false);assert.equal(first.storage.writes.length,0);
  assert.equal(first.storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY),rawActivation);assert.equal(first.storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY),rawInventory);
});

test("mesma conclusão é idempotente, não reescreve e preserva primeira data",()=>{
  const first=runCompletion();first.storage.writes.length=0;
  const repeated=runCompletion({storage:first.storage,practitioner:first.practitioner,item:first.item}).result;
  assert.equal(repeated.activationWritten,false);assert.equal(repeated.inventoryWritten,false);assert.equal(first.storage.writes.length,0);assert.equal(repeated.inventory.firstEarnedAt,"2026-09-01");
});

test("segunda conquista é incorporada e progresso recalculável não é persistido",()=>{
  const storage=memoryStorage(),practitioner=profile("initial"),first=entry("one","2026-09-01",practitioner),second=entry("two","2026-09-02",practitioner),catalog=catalogWithWorkoutMilestones([1,2]);
  runCompletion({storage,practitioner,item:first,catalog});const later=runCompletion({storage,practitioner,item:second,entries:[first,second],catalog}).result;
  assert.equal(later.inventory.items.length,2);const serialized=storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY);assert.doesNotMatch(serialized,/progress|candidates|currentStreak|bestStreak/);
});

test("chave antiga, catálogo, histórico, XP e ranking não são escritos pelo adaptador",()=>{
  const initial={"rpg-terra-achievements":"legacy",[ACHIEVEMENT_CATALOG_STORAGE_KEY]:"catalog","rpg-terra-workout-history":"history","rpg-terra-training-log":"log","rpg-terra-practitioners":"profiles"},storage=memoryStorage(initial);
  runCompletion({storage});
  for(const [key,value] of Object.entries(initial))assert.equal(storage.getItem(key),value);
  assert.deepEqual(new Set(storage.writes.map(([key])=>key)),new Set([TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY,ACHIEVEMENT_INVENTORY_STORAGE_KEY]));
});

test("JSON inválido e schema inválido são tolerados sem apagamento silencioso",()=>{
  for(const [key,raw] of [[TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY,"{"],[ACHIEVEMENT_INVENTORY_STORAGE_KEY,JSON.stringify({schemaVersion:"1",inventories:[]})]]){
    const storage=memoryStorage({[key]:raw}),result=hydrateTestAchievementPersistence({storage,profiles:[profile("initial")],history:{},catalog:INITIAL_ACHIEVEMENT_CATALOG});
    assert.equal(result.processedProfileIds.length,0);assert.equal(storage.getItem(key),raw);assert.equal(storage.writes.length,0);
  }
});

test("versões futuras de ativação e inventário são preservadas",()=>{
  for(const key of [TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY,ACHIEVEMENT_INVENTORY_STORAGE_KEY]){
    const raw=JSON.stringify({schemaVersion:99,future:true}),storage=memoryStorage({[key]:raw});
    hydrateTestAchievementPersistence({storage,profiles:[profile("initial")],history:{},catalog:INITIAL_ACHIEVEMENT_CATALOG});
    assert.equal(storage.getItem(key),raw);assert.equal(storage.writes.length,0);
  }
});

test("falha ao escrever inventário não desfaz conclusão e hidratação posterior recupera",()=>{
  const practitioner=profile("initial"),item=entry("recover","2026-09-01",practitioner),storedHistory=history(practitioner,[item]),storage=memoryStorage({"rpg-terra-workout-history":JSON.stringify(storedHistory)},ACHIEVEMENT_INVENTORY_STORAGE_KEY);
  const failed=runCompletion({storage,practitioner,item,entries:[item]}).result;
  assert.equal(failed.reason,"persistence_failed");assert.equal(storage.getItem("rpg-terra-workout-history"),JSON.stringify(storedHistory));assert.ok(storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY));
  storage.failKey="";storage.writes.length=0;
  const recovered=hydrateTestAchievementPersistence({storage,profiles:[practitioner],history:storedHistory,catalog:catalogWithWorkoutMilestones()});
  assert.equal(recovered.inventoryWritten,true);assert.equal(JSON.parse(storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY)).inventories[0].items.length,1);
});

test("limpeza técnica remove somente o perfil escolhido",()=>{
  const storage=memoryStorage(),initial=profile("initial"),advanced=profile("advanced"),first=entry("i","2026-09-01",initial),second=entry("a","2026-09-02",advanced);
  runCompletion({storage,practitioner:initial,item:first});runCompletion({storage,practitioner:advanced,item:second});
  storage.values.set("rpg-terra-workout-history","history");storage.values.set(ACHIEVEMENT_CATALOG_STORAGE_KEY,"catalog");storage.values.set("rpg-terra-achievements","legacy");storage.writes.length=0;
  const cleared=clearTestAchievementPersistence(storage,initial.id);assert.equal(cleared.applied,true);
  assert.deepEqual(JSON.parse(storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY)).activations.map(item=>item.practitionerId),[advanced.id]);
  assert.deepEqual(JSON.parse(storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY)).inventories.map(item=>item.practitionerId),[advanced.id]);
  assert.equal(storage.getItem("rpg-terra-workout-history"),"history");assert.equal(storage.getItem(ACHIEVEMENT_CATALOG_STORAGE_KEY),"catalog");assert.equal(storage.getItem("rpg-terra-achievements"),"legacy");
});

test("limpeza do segundo perfil é independente e perfil real não pode ser limpo",()=>{
  const storage=memoryStorage(),advanced=profile("advanced"),item=entry("a","2026-09-02",advanced);runCompletion({storage,practitioner:advanced,item});
  assert.equal(clearTestAchievementPersistence(storage,"real-profile").applied,false);assert.equal(clearTestAchievementPersistence(storage,advanced.id).applied,true);
  assert.deepEqual(JSON.parse(storage.getItem(TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY)).activations,[]);assert.deepEqual(JSON.parse(storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY)).inventories,[]);
});

test("limpeza ausente é no-op e nunca executa automaticamente",()=>{
  const storage=memoryStorage(),result=clearTestAchievementPersistence(storage,TEST_PROFILE_IDS.initial);assert.equal(result.applied,false);assert.equal(storage.writes.length,0);
});

test("persistência integra após o commit e a Galeria separada não cria notificação",async()=>{
  const [page,runtime,css]=await Promise.all([readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),readFile(new URL("../app/test-achievement-persistence.mjs",import.meta.url),"utf8"),readFile(new URL("../app/globals.css",import.meta.url),"utf8")]);
  const commitIndex=page.indexOf("commitWorkoutCompletion(window.localStorage, result, nextLoadHistory)");const achievementIndex=page.indexOf("processTestAchievementCompletion({");
  assert.ok(commitIndex>=0&&achievementIndex>commitIndex);assert.match(page,/if \(completedBlocks !== currentBlocks\.length \|\| currentBlocks\.length === 0\) return/);assert.match(page,/completionResult: result/);
  assert.doesNotMatch(runtime,/supabase|fetch\(|<section|<button|toast|notification/i);assert.doesNotMatch(css,/test-achievement|achievement-inventory/);assert.match(page,/Galeria de Conquistas/);assert.match(page,/Biblioteca de Conquistas/);assert.doesNotMatch(page,/conquista desbloqueada/i);
});

test("Café e Chá seguem sem itens e documentos ficam limitados aos IDs controlados",()=>{
  const {storage,result}=runCompletion();const serialized=storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY);
  assert.doesNotMatch(serialized,new RegExp(`${ACHIEVEMENT_DEFINITION_IDS.coffee}|${ACHIEVEMENT_DEFINITION_IDS.tea}`));assert.equal(result.inventory.practitionerId,TEST_PROFILE_IDS.initial);
  assert.equal(JSON.parse(serialized).inventories.every(item=>Object.values(TEST_PROFILE_IDS).includes(item.practitionerId)),true);
});
