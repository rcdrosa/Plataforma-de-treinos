import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ACHIEVEMENT_CATALOG_STORAGE_KEY,ACHIEVEMENT_DEFINITION_IDS,INITIAL_ACHIEVEMENT_CATALOG } from "../app/achievement-catalog.mjs";
import { buildPractitionerAchievementGallery } from "../app/achievement-gallery.mjs";
import { ACHIEVEMENT_INVENTORY_STORAGE_KEY } from "../app/achievement-inventory.mjs";
import { initializeAchievementNotificationBaseline,readAutomaticAchievementInventory,reconcileAchievementNotifications } from "../app/achievement-notifications.mjs";
import { isAuthorizedControlledAchievementProfile,isAuthorizedRealAchievementSession,isEligibleAchievementProfile,isEligibleRealAchievementProfile } from "../app/achievement-profile-access.mjs";
import { prepareFreeWorkoutSelection } from "../app/free-workout-selection.mjs";
import { REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY,hydrateRealAchievementPersistence,processRealAchievementCompletion,readRealAchievementActivation,realAchievementRecordsFromAnchor } from "../app/real-achievement-persistence.mjs";
import { authorizedSpecialGrantProfiles,prepareSpecialAchievementGrantBatch,projectSpecialAchievementsForProfile } from "../app/special-achievement-grants.mjs";
import { INITIAL_TEST_PROFILES } from "../app/test-scenarios.mjs";
import { ACHIEVEMENT_FAMILY_IDS } from "../app/exercise-library.mjs";
import { commitWorkoutCompletion,createWorkoutCompletion,WORKOUT_HISTORY_KEY } from "../app/workout-operations.mjs";
import { hydrateWorkoutHistoryAchievementSnapshots } from "../app/workout-history-achievement-compatibility.mjs";

const real=(extra={})=>({id:"practitioner-real-new",name:"Perfil Real Novo",role:"practitioner",active:true,quarantined:false,isTestData:false,className:"Forjador",pin:"0000",...extra});
const catalogAtOne=()=>{const catalog=structuredClone(INITIAL_ACHIEVEMENT_CATALOG),definition=catalog.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);definition.milestones[0].value=1;definition.milestones[0].label="1";definition.milestones[0].presentationValue=1;return catalog;};
const entry=(id,date="2026-09-01",completedAt=`${date}T12:00:00-03:00`)=>({id,studentId:"practitioner-real-new",studentName:"Perfil Real Novo",date,completedAt,workoutId:"workout-real-a",workoutName:"Treino A",workoutTier:"escudeiro",letter:"A",sequence:"A",cycleNumber:1,cyclePosition:0,prescriptionAssignedAt:date,xpGranted:200,blocks:[]});
const completion=record=>({applied:true,id:record.id,entry:record,trainingLog:{"Perfil Real Novo":[record.date]},workoutHistory:{"Perfil Real Novo":[record]},cyclePlans:{}});
function memoryStorage(initial={}){const values=new Map(Object.entries(initial));return{values,reads:[],writes:[],getItem(key){this.reads.push(key);return values.get(key)??null;},setItem(key,value){this.writes.push([key,value]);values.set(key,value);},removeItem(key){values.delete(key);},value:key=>values.get(key)??null};}
const ownAccess=profile=>({role:"practitioner",authenticated:true,sessionPractitionerId:profile.id,targetPractitionerId:profile.id});
const process=(storage,profile,records,result=completion(records.at(-1)))=>processRealAchievementCompletion({storage,profile,access:ownAccess(profile),completionResult:result,history:{[profile.name]:records},catalog:catalogAtOne(),exerciseCatalog:[],now:()=>"2026-09-01T15:00:00.000Z"});
const definition=()=>{const imageBlob=new Blob([new Uint8Array([1,2,3])],{type:"image/png"});return{schemaVersion:1,id:"special-achievement:8848",category:"special",name:"8848",edition:"Oficial",description:"Topo do mundo.",status:"active",imageBlob,imageFileName:"8848.png",imageMime:"image/png",imageSize:imageBlob.size,imageWidth:1024,imageHeight:1024,imageSha256:"a".repeat(64),createdAt:"2026-09-01T10:00:00.000Z",updatedAt:"2026-09-01T10:00:00.000Z",everGranted:false};};
const management={role:"guild-master",hasManagementPermission:true,authenticated:true,panelAuthorized:true};

test("elegibilidade real exige praticante ativo, ID estável e ausência de quarentena",()=>{
  assert.equal(isEligibleRealAchievementProfile(real()),true);
  for(const denied of [real({id:"x"}),real({role:"guild-master"}),real({role:"counselor"}),real({active:false}),real({quarantined:true}),real({isTestData:true}),{...real(),id:"practitioner-test-initial",isTestData:false}])assert.equal(isEligibleRealAchievementProfile(denied),false);
  assert.equal(isAuthorizedRealAchievementSession(ownAccess(real()),real()),true);assert.equal(isAuthorizedRealAchievementSession({...ownAccess(real()),role:"guild-master"},real()),false);assert.equal(isAuthorizedRealAchievementSession({...ownAccess(real()),sessionPractitionerId:"practitioner-other"},real()),false);
  assert.equal(isEligibleAchievementProfile(INITIAL_TEST_PROFILES[0]),true);assert.equal(isAuthorizedControlledAchievementProfile(INITIAL_TEST_PROFILES[0]),true);
});

test("nome semelhante não autoriza perfil sem identidade e estado elegíveis",()=>{
  assert.equal(isEligibleRealAchievementProfile({id:"x",name:"Teste Inicial",role:"practitioner",active:true,quarantined:false}),false);
  assert.equal(isEligibleRealAchievementProfile({id:"practitioner-similar",name:"Teste Inicial",role:"counselor",active:true,quarantined:false}),false);
});

test("abrir, hidratar, selecionar treino e abandonar não ativam perfil real",()=>{
  const profile=real(),storage=memoryStorage(),plan={totalCycles:1,workoutIds:["a","b"],completed:[],assignedAt:"2026-09-01",updatedAt:"2026-09-01"};
  assert.equal(buildPractitionerAchievementGallery({profile,storage,history:{[profile.name]:[]},getEvaluationDate:()=>"2026-09-01"}).state,"inactive");
  assert.equal(hydrateRealAchievementPersistence({storage,profiles:[profile],history:{[profile.name]:[]},catalog:catalogAtOne(),exerciseCatalog:[]}).processedProfileIds.length,0);
  assert.equal(prepareFreeWorkoutSelection({access:{role:"practitioner",authenticated:true,sessionPractitionerId:profile.id,targetPractitionerId:profile.id},profile,plan,workoutId:"b"}).applied,true);
  assert.equal(process(storage,profile,[],{applied:false}).processed,false);assert.equal(processRealAchievementCompletion({storage,profile,completionResult:completion(entry("forged")),history:{[profile.name]:[entry("forged")]}}).reason,"session_not_authorized");assert.equal(storage.value(REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY),null);
});

test("primeiro commit válido cria ativação versionada e inclui a própria sessão",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("history-anchor"),result=process(storage,profile,[anchor]);
  assert.equal(result.processed,true);assert.equal(result.activationWritten,true);assert.equal(result.activation.schemaVersion,1);assert.equal(result.activation.practitionerId,profile.id);assert.equal(result.activation.activationCivilDate,"2026-09-01");assert.equal(result.activation.activationWorkoutEntryId,anchor.id);assert.equal(result.activation.createdAt,"2026-09-01T15:00:00.000Z");
  assert.equal(result.inventory.items.some(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts),true);
});

test("fronteira pela sessão âncora exclui anteriores inclusive no mesmo dia",()=>{
  const profile=real(),storage=memoryStorage(),oldDay=entry("old-day","2026-08-31"),oldSameDay=entry("old-same-day","2026-09-01","2026-09-01T08:00:00-03:00"),anchor=entry("anchor","2026-09-01","2026-09-01T12:00:00-03:00"),later=entry("later","2026-09-02");
  const result=process(storage,profile,[oldDay,oldSameDay,anchor]);assert.equal(result.processed,true);
  const activation=readRealAchievementActivation(storage,profile.id).activation,anchored=realAchievementRecordsFromAnchor({profile,history:{[profile.name]:[oldDay,oldSameDay,anchor,later]},activation});
  assert.deepEqual(anchored.records.map(item=>item.id),["anchor","later"]);assert.equal(result.inventory.items.find(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).source.recordId,"anchor");
  assert.equal([oldDay,oldSameDay,anchor].reduce((sum,item)=>sum+item.xpGranted,0),600);
});

test("âncora ausente falha fechada sem ampliar histórico ou inventário",()=>{
  const profile=real(),activation={schemaVersion:1,practitionerId:profile.id,activationCivilDate:"2026-09-01",activationWorkoutEntryId:"missing",createdAt:"2026-09-01T12:00:00.000Z"},storage=memoryStorage({[REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY]:JSON.stringify({schemaVersion:1,activations:[activation]})});
  const result=hydrateRealAchievementPersistence({storage,profiles:[profile],history:{[profile.name]:[entry("old")]},catalog:catalogAtOne(),exerciseCatalog:[]});
  assert.deepEqual(result.processedProfileIds,[]);assert.equal(result.diagnostics.some(item=>item.code==="activation_anchor_missing"),true);assert.equal(storage.value(ACHIEVEMENT_INVENTORY_STORAGE_KEY),null);
  assert.equal(buildPractitionerAchievementGallery({profile,storage,history:{[profile.name]:[entry("old")]},getEvaluationDate:()=>"2026-09-01"}).state,"error");
});

test("ativação e inventário sobrevivem à recarga com hidratação idempotente",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("anchor");process(storage,profile,[anchor]);const activationRaw=storage.value(REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY),inventoryRaw=storage.value(ACHIEVEMENT_INVENTORY_STORAGE_KEY);storage.writes.length=0;
  const result=hydrateRealAchievementPersistence({storage,profiles:[profile],history:{[profile.name]:[anchor]},catalog:catalogAtOne(),exerciseCatalog:[]});
  assert.deepEqual(result.processedProfileIds,[profile.id]);assert.equal(result.inventoryWritten,false);assert.equal(storage.writes.length,0);assert.equal(storage.value(REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY),activationRaw);assert.equal(storage.value(ACHIEVEMENT_INVENTORY_STORAGE_KEY),inventoryRaw);
});

test("ativações reais são individuais e não usam a chave controlada",()=>{
  const first=real(),second=real({id:"practitioner-real-second",name:"Segundo Real"}),storage=memoryStorage(),firstEntry=entry("first");process(storage,first,[firstEntry]);
  assert.equal(readRealAchievementActivation(storage,first.id).activation.practitionerId,first.id);assert.equal(readRealAchievementActivation(storage,second.id).activation,null);assert.equal(storage.value("rpg-terra-test-achievement-activations-v1"),null);
});

test("catálogo global permanece com ativação nula",()=>{
  const profile=real(),catalog=catalogAtOne(),storage=memoryStorage({[ACHIEVEMENT_CATALOG_STORAGE_KEY]:JSON.stringify(catalog)});processRealAchievementCompletion({storage,profile,access:ownAccess(profile),completionResult:completion(entry("anchor")),history:{[profile.name]:[entry("anchor")]},catalog,exerciseCatalog:[],now:()=>"2026-09-01T15:00:00.000Z"});
  assert.equal(catalog.evaluatorActivationDate,null);assert.equal(JSON.parse(storage.value(ACHIEVEMENT_CATALOG_STORAGE_KEY)).evaluatorActivationDate,null);
});

test("Galeria real mostra estado inativo, depois progresso iniciado em um",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("anchor");let gallery=buildPractitionerAchievementGallery({profile,storage,history:{[profile.name]:[]},getEvaluationDate:()=>"2026-09-01"});assert.equal(gallery.visible,true);assert.equal(gallery.state,"inactive");assert.match(gallery.message,/primeiro treino/i);
  process(storage,profile,[anchor]);gallery=buildPractitionerAchievementGallery({profile,storage,history:{[profile.name]:[anchor]},getEvaluationDate:()=>"2026-09-01"});const card=gallery.sections.flatMap(section=>section.cards).find(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);assert.equal(gallery.state,"active");assert.equal(card.currentLabel,"1 treinos");assert.equal(gallery.earnedCount,1);
});

test("pipeline real preserva e reidrata quatro sessões C como 6,64 t",()=>{const profile=real(),storage=memoryStorage(),catalogExercise={id:"catalog-exercise-0",name:"Nome renomeável",measureType:"repetitions",achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.deadlift]},stableWorkout={id:"workout-sabio",name:"Conhecimento em Movimento",tier:"aventureiro",blocks:[{id:"sabio-forca",name:"Força consciente",rounds:4,exercises:[{id:"sabio-terra",catalogExerciseId:catalogExercise.id,name:"Nome histórico",repetitions:"5 rep",prescriptionMode:"exact",prescriptionUnit:"rep",exactValue:5}]}]},legacyWorkout=structuredClone(stableWorkout);delete legacyWorkout.blocks[0].exercises[0].catalogExerciseId;let plan={totalCycles:4,workoutIds:[legacyWorkout.id],completed:[],assignedAt:"2026-09-01",updatedAt:"2026-09-01"},history={[profile.name]:[]},last;for(let index=0;index<4;index++){const date=`2026-09-0${index+1}`,blocks=structuredClone(legacyWorkout.blocks);blocks[0].exercises[0].load="83 kg";last=createWorkoutCompletion({studentName:profile.name,practitionerId:profile.id,workout:legacyWorkout,workoutTier:"aventureiro",plan,letter:"A",sequence:"A",date,completedAt:`${date}T12:00:00-03:00`,blocks,trainingLog:{[profile.name]:[]},workoutHistory:history,cyclePlans:{[profile.name]:plan},executionId:`session-${index+1}`});assert.equal(last.applied,true);commitWorkoutCompletion(storage,last);history=last.workoutHistory;plan=last.cyclePlans[profile.name];}const persisted=JSON.parse(storage.value(WORKOUT_HISTORY_KEY));assert.equal(persisted[profile.name].length,4);assert.equal(persisted[profile.name][0].blocks[0].exercises[0].load,"83 kg");const hydrated=hydrateWorkoutHistoryAchievementSnapshots(JSON.parse(JSON.stringify(persisted)),{library:[legacyWorkout],stableLibrary:[stableWorkout]});assert.equal(hydrated[profile.name][0].blocks[0].exercises[0].catalogExerciseId,catalogExercise.id);const firstCompletion={...last,entry:hydrated[profile.name][0],workoutHistory:{[profile.name]:[hydrated[profile.name][0]]}},activated=processRealAchievementCompletion({storage,profile,access:ownAccess(profile),completionResult:firstCompletion,history:hydrated,catalog:INITIAL_ACHIEVEMENT_CATALOG,exerciseCatalog:[catalogExercise],now:()=>"2026-09-01T15:00:00.000Z"});assert.equal(activated.processed,true);const rehydrated=hydrateWorkoutHistoryAchievementSnapshots(JSON.parse(JSON.stringify(hydrated)),{library:[legacyWorkout],stableLibrary:[stableWorkout]});hydrateRealAchievementPersistence({storage,profiles:[profile],history:rehydrated,catalog:INITIAL_ACHIEVEMENT_CATALOG,exerciseCatalog:[catalogExercise]});const gallery=buildPractitionerAchievementGallery({profile,storage,history:rehydrated,exerciseCatalog:[catalogExercise],getEvaluationDate:()=>"2026-09-04"}),card=gallery.sections.flatMap(section=>section.cards).find(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.deadlift);assert.equal(card.currentLabel,"6,64 t");assert.equal(card.nextLabel,"10 t");assert.equal(gallery.sections.flatMap(section=>section.cards).find(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).currentLabel,"4 treinos");const inventory=readAutomaticAchievementInventory(storage,profile).inventory;assert.deepEqual(inventory.items.filter(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.deadlift).map(item=>item.earnedAt),["2026-09-01","2026-09-04"]);const secondGallery=buildPractitionerAchievementGallery({profile,storage,history:rehydrated,exerciseCatalog:[catalogExercise],getEvaluationDate:()=>"2026-09-04"}),secondCard=secondGallery.sections.flatMap(section=>section.cards).find(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.deadlift);assert.equal(secondCard.currentLabel,"6,64 t")});

test("as oito famílias atravessam conclusão, commit, JSON, adaptador e Galeria reais",()=>{const profile=real({id:"practitioner-real-families",name:"Famílias Reais"}),storage=memoryStorage(),specs=[
  ["sq",ACHIEVEMENT_FAMILY_IDS.squat,"repetitions","rep",5,"10 kg",ACHIEVEMENT_DEFINITION_IDS.squat,"0,1 t"],
  ["dl",ACHIEVEMENT_FAMILY_IDS.deadlift,"repetitions","rep",5,"10 kg",ACHIEVEMENT_DEFINITION_IDS.deadlift,"0,1 t"],
  ["sw",ACHIEVEMENT_FAMILY_IDS.swing,"repetitions","rep",5,"—",ACHIEVEMENT_DEFINITION_IDS.swing,"10 repetições"],
  ["pu",ACHIEVEMENT_FAMILY_IDS.pullUp,"repetitions","rep",5,"—",ACHIEVEMENT_DEFINITION_IDS.pullUp,"10 repetições"],
  ["sp",ACHIEVEMENT_FAMILY_IDS.supports,"repetitions","rep",5,"—",ACHIEVEMENT_DEFINITION_IDS.supports,"10 repetições"],
  ["ab",ACHIEVEMENT_FAMILY_IDS.abdominals,"repetitions","rep",5,"—",ACHIEVEMENT_DEFINITION_IDS.abdominalRepetitions,"10 repetições"],
  ["is",ACHIEVEMENT_FAMILY_IDS.abdominals,"time","s",10,"—",ACHIEVEMENT_DEFINITION_IDS.abdominalIsometry,"20 s"],
  ["fw",ACHIEVEMENT_FAMILY_IDS.farmerWalk,"distance","m",20,"—",ACHIEVEMENT_DEFINITION_IDS.farmerWalk,"40 m"],
],catalogExercises=specs.map(([id,family,measure])=>({id:`real-${id}`,name:`Renamed ${id}`,measureType:measure,achievementFamilyIds:[family]})),stableWorkout={id:"real-all-families",name:"Technical",tier:"aventureiro",blocks:[{id:"technical-block",name:"Technical",rounds:2,exercises:specs.map(([id,,,unit,value,load],index)=>({id:`slot-${id}`,catalogExerciseId:catalogExercises[index].id,name:`Slot ${id}`,repetitions:String(value),prescriptionMode:"exact",prescriptionUnit:unit,exactValue:value,load}))}]},legacyWorkout=structuredClone(stableWorkout);for(const exercise of legacyWorkout.blocks[0].exercises)delete exercise.catalogExerciseId;const plan={totalCycles:1,workoutIds:[legacyWorkout.id],completed:[],assignedAt:"2026-09-01",updatedAt:"2026-09-01"},result=createWorkoutCompletion({studentName:profile.name,practitionerId:profile.id,workout:legacyWorkout,workoutTier:"aventureiro",plan,letter:"A",sequence:"A",date:"2026-09-01",completedAt:"2026-09-01T12:00:00-03:00",blocks:legacyWorkout.blocks,trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:{[profile.name]:plan},executionId:"families"});commitWorkoutCompletion(storage,result);const hydrated=hydrateWorkoutHistoryAchievementSnapshots(JSON.parse(storage.value(WORKOUT_HISTORY_KEY)),{library:[legacyWorkout],stableLibrary:[stableWorkout]});processRealAchievementCompletion({storage,profile,access:ownAccess(profile),completionResult:{...result,entry:hydrated[profile.name][0]},history:hydrated,catalog:INITIAL_ACHIEVEMENT_CATALOG,exerciseCatalog:catalogExercises,now:()=>"2026-09-01T15:00:00.000Z"});const gallery=buildPractitionerAchievementGallery({profile,storage,history:hydrated,exerciseCatalog:catalogExercises,getEvaluationDate:()=>"2026-09-01"}),cards=gallery.sections.flatMap(section=>section.cards);for(const spec of specs)assert.equal(cards.find(item=>item.definitionId===spec[6]).currentLabel,spec[7])});

test("linha de base real é silenciosa e aquisição posterior gera notificação automática",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("anchor");initializeAchievementNotificationBaseline({storage,profile,inventory:null,specialDefinitions:[],specialGrants:[],now:()=>"2026-09-01T11:00:00.000Z"});process(storage,profile,[anchor]);const inventory=readAutomaticAchievementInventory(storage,profile).inventory,result=reconcileAchievementNotifications({storage,profile,inventory,specialDefinitions:[],specialGrants:[],now:()=>"2026-09-01T16:00:00.000Z"});assert.equal(result.pending.length,1);assert.equal(result.pending[0].source,"automatic");assert.equal(reconcileAchievementNotifications({storage,profile,inventory,specialDefinitions:[],specialGrants:[],now:()=>"2026-09-01T16:00:00.000Z"}).written,false);
});

test("conquista especial pode existir e notificar antes da ativação automática",()=>{
  const profile=real(),storage=memoryStorage(),special=definition();initializeAchievementNotificationBaseline({storage,profile,inventory:null,specialDefinitions:[special],specialGrants:[],now:()=>"2026-09-01T10:00:00.000Z"});const prepared=prepareSpecialAchievementGrantBatch({access:management,definitions:[special],grants:[],profiles:[profile],achievementId:special.id,practitionerIds:[profile.id],grantedCivilDate:"2026-09-01",today:"2026-09-01",confirmed:true,now:()=>"2026-09-01T11:00:00.000Z"});assert.equal(prepared.applied,true);const grants=prepared.grantPuts,items=projectSpecialAchievementsForProfile({profile,definitions:[special],grants}),notice=reconcileAchievementNotifications({storage,profile,inventory:null,specialDefinitions:[special],specialGrants:grants,now:()=>"2026-09-01T12:00:00.000Z"});assert.equal(items.length,1);assert.equal(notice.pending.length,1);assert.equal(notice.pending[0].source,"special");assert.equal(storage.value(REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY),null);
  const gallery=buildPractitionerAchievementGallery({profile,storage,history:{[profile.name]:[]},specialAchievements:items,getEvaluationDate:()=>"2026-09-01"});assert.equal(gallery.state,"inactive");assert.equal(gallery.specialAchievements.length,1);
});

test("lote especial aceita reais e controlados, exclui quarentena e bloqueia duplicação",()=>{
  const profile=real(),controlled=structuredClone(INITIAL_TEST_PROFILES[0]),quarantined=real({id:"practitioner-quarantine",name:"Quarentena",quarantined:true}),profiles=[profile,controlled,quarantined],eligible=authorizedSpecialGrantProfiles(profiles);assert.deepEqual(new Set(eligible.map(item=>item.id)),new Set([profile.id,controlled.id]));
  const special=definition(),first=prepareSpecialAchievementGrantBatch({access:management,definitions:[special],grants:[],profiles:eligible,achievementId:special.id,practitionerIds:[profile.id,controlled.id],grantedCivilDate:"2026-09-01",today:"2026-09-01",confirmed:true,now:()=>"2026-09-01T11:00:00.000Z"});assert.equal(first.applied,true);assert.equal(first.grantPuts.length,2);const repeated=prepareSpecialAchievementGrantBatch({access:management,definitions:[special],grants:first.grantPuts,profiles:eligible,achievementId:special.id,practitionerIds:[profile.id],grantedCivilDate:"2026-09-01",today:"2026-09-01",confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"});assert.equal(repeated.applied,false);assert.equal(repeated.reason,"unchanged");
});

test("integração mantém commit antes de ativação, inventário e notificações e restringe consumo ao próprio praticante",async()=>{
  const page=await readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),commitIndex=page.indexOf("commitWorkoutCompletion(window.localStorage, result, nextLoadHistory)"),activationIndex=page.indexOf("processRealAchievementCompletion({",commitIndex),inventoryIndex=page.indexOf("readAutomaticAchievementInventory(window.localStorage,achievementProfile)",activationIndex),noticeIndex=page.indexOf("reconcileAchievementNotifications({",inventoryIndex);assert.ok(commitIndex>=0&&activationIndex>commitIndex&&inventoryIndex>activationIndex&&noticeIndex>inventoryIndex);assert.match(page,/currentRole==="practitioner".*routedPractitionerProfile\?\.id===achievementGalleryProfile\?\.id.*isEligibleAchievementProfile/s);assert.match(page,/hydrateRealAchievementPersistence/);assert.match(page,/allowCompletedCycleRepeat:isAuthorizedTestAchievementProfile/);
});

test("legado, ranking, Café e Chá permanecem isolados",async()=>{
  const [page,persistence]=await Promise.all([readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),readFile(new URL("../app/real-achievement-persistence.mjs",import.meta.url),"utf8")]);assert.match(page,/"rpg-terra-achievements"/);assert.doesNotMatch(persistence,/kudos|ranking|rpg-terra-achievements|coffee_workouts|tea_workouts|fetch\(|Supabase/i);assert.doesNotMatch(page,/sidebar-achievements|achievement-feed/);
});
