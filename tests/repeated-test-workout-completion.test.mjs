import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ACHIEVEMENT_CATALOG_STORAGE_KEY, ACHIEVEMENT_DEFINITION_IDS, INITIAL_ACHIEVEMENT_CATALOG } from "../app/achievement-catalog.mjs";
import { buildPractitionerAchievementGallery } from "../app/achievement-gallery.mjs";
import { initializeAchievementNotificationBaseline, readAutomaticAchievementInventory, reconcileAchievementNotifications } from "../app/achievement-notifications.mjs";
import { ACHIEVEMENT_INVENTORY_STORAGE_KEY } from "../app/achievement-inventory.mjs";
import { INITIAL_TEST_EXERCISES, TEST_EXERCISE_IDS } from "../app/exercise-library.mjs";
import { processTestAchievementCompletion } from "../app/test-achievement-persistence.mjs";
import { INITIAL_TEST_PROFILES, INITIAL_TEST_WORKOUTS, TEST_PROFILE_IDS, TEST_WORKOUT_IDS, seedTestCyclePlans } from "../app/test-scenarios.mjs";
import { EXERCISE_LOADS_KEY, commitWorkoutCompletion, createWorkoutCompletion } from "../app/workout-operations.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

function memoryStorage(initial = {}) {
  const values=new Map(Object.entries(initial));
  return {values,failKey:"",getItem:key=>values.get(key)??null,setItem(key,value){if(key===this.failKey)throw new Error("storage failure");values.set(key,value)},removeItem:key=>values.delete(key)};
}

const catalogWithFirstWorkoutAtOne = () => {
  const catalog=structuredClone(INITIAL_ACHIEVEMENT_CATALOG),definition=catalog.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);
  definition.milestones[0].value=1;definition.milestones[0].label="1";definition.milestones[0].presentationValue=1;
  return catalog;
};

function completionInput({ profile,workout,plan,trainingLog,workoutHistory,cyclePlans,executionId,completedAt }) {
  return {
    studentName:profile.name,workout,workoutTier:workout.tier,plan,letter:"A",sequence:"A",date:"2026-08-29",completedAt,
    blocks:structuredClone(workout.blocks),trainingLog,workoutHistory,cyclePlans,executionId,practitionerId:profile.id,allowCompletedCycleRepeat:profile.isTestData===true&&Object.values(TEST_PROFILE_IDS).includes(profile.id),
  };
}

function runProfile(key) {
  const profile=structuredClone(INITIAL_TEST_PROFILES.find(item=>item.id===TEST_PROFILE_IDS[key])),workoutId=TEST_WORKOUT_IDS[key],workout=structuredClone(INITIAL_TEST_WORKOUTS.find(item=>item.id===workoutId)),catalog=catalogWithFirstWorkoutAtOne(),initialPlans=seedTestCyclePlans({},INITIAL_TEST_WORKOUTS),storage=memoryStorage({[ACHIEVEMENT_CATALOG_STORAGE_KEY]:JSON.stringify(catalog)});
  const initial={trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:initialPlans},first=createWorkoutCompletion(completionInput({profile,workout,plan:initialPlans[profile.name],...initial,executionId:`${profile.id}-session-1`,completedAt:"2026-08-29T12:00:00-03:00"}));
  assert.equal(first.applied,true);commitWorkoutCompletion(storage,first,{[profile.id]:{[workout.id]:{supino:"20"}}});const firstAchievements=processTestAchievementCompletion({storage,profile,completionResult:first,history:first.workoutHistory,catalog,exerciseCatalog:INITIAL_TEST_EXERCISES});
  const repeated=createWorkoutCompletion(completionInput({profile,workout,plan:first.cyclePlans[profile.name],trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:first.cyclePlans,executionId:`${profile.id}-session-1`,completedAt:"2026-08-29T12:00:01-03:00"}));
  const second=createWorkoutCompletion(completionInput({profile,workout,plan:first.cyclePlans[profile.name],trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:first.cyclePlans,executionId:`${profile.id}-session-2`,completedAt:"2026-08-29T13:00:00-03:00"}));
  assert.equal(second.applied,true);commitWorkoutCompletion(storage,second,{[profile.id]:{[workout.id]:{supino:"22"}}});const secondAchievements=processTestAchievementCompletion({storage,profile,completionResult:second,history:second.workoutHistory,catalog,exerciseCatalog:INITIAL_TEST_EXERCISES});
  const gallery=buildPractitionerAchievementGallery({profile,storage,history:second.workoutHistory,exerciseCatalog:INITIAL_TEST_EXERCISES,getEvaluationDate:()=>"2026-08-29"});
  const third=createWorkoutCompletion(completionInput({profile,workout,plan:second.cyclePlans[profile.name],trainingLog:second.trainingLog,workoutHistory:second.workoutHistory,cyclePlans:second.cyclePlans,executionId:`${profile.id}-session-3`,completedAt:"2026-08-29T14:00:00-03:00"}));
  return {profile,workout,storage,first,repeated,second,third,firstAchievements,secondAchievements,gallery};
}

const galleryCard=(gallery,definitionId)=>gallery.sections.flatMap(section=>section.cards).find(item=>item.definitionId===definitionId);
function runTonnageFlow({key,exerciseId,definitionId,firstLoad,secondLoad}) {
  const profile=structuredClone(INITIAL_TEST_PROFILES.find(item=>item.id===TEST_PROFILE_IDS[key])),workoutId=TEST_WORKOUT_IDS[key],baseWorkout=structuredClone(INITIAL_TEST_WORKOUTS.find(item=>item.id===workoutId)),plans=seedTestCyclePlans({},INITIAL_TEST_WORKOUTS),storage=memoryStorage();
  const withLoad=load=>{const workout=structuredClone(baseWorkout),exercise=workout.blocks.flatMap(block=>block.exercises).find(item=>item.catalogExerciseId===exerciseId);exercise.load=load;return workout};
  const firstWorkout=withLoad(firstLoad),initial={trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:plans},first=createWorkoutCompletion(completionInput({profile,workout:firstWorkout,plan:plans[profile.name],...initial,executionId:`${profile.id}-tonnage-1`,completedAt:"2026-08-29T10:00:00-03:00"}));
  commitWorkoutCompletion(storage,first);const firstAchievements=processTestAchievementCompletion({storage,profile,completionResult:first,history:first.workoutHistory,catalog:INITIAL_ACHIEVEMENT_CATALOG,exerciseCatalog:INITIAL_TEST_EXERCISES});
  const immediate=buildPractitionerAchievementGallery({profile,storage,history:first.workoutHistory,exerciseCatalog:INITIAL_TEST_EXERCISES,getEvaluationDate:()=>"2026-08-29"}),reloadedHistory=JSON.parse(storage.getItem("rpg-terra-workout-history")),reloaded=buildPractitionerAchievementGallery({profile,storage,history:reloadedHistory,exerciseCatalog:INITIAL_TEST_EXERCISES,getEvaluationDate:()=>"2026-08-29"});
  const secondWorkout=withLoad(secondLoad),second=createWorkoutCompletion(completionInput({profile,workout:secondWorkout,plan:first.cyclePlans[profile.name],trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:first.cyclePlans,executionId:`${profile.id}-tonnage-2`,completedAt:"2026-08-29T11:00:00-03:00"}));
  commitWorkoutCompletion(storage,second);const secondAchievements=processTestAchievementCompletion({storage,profile,completionResult:second,history:second.workoutHistory,catalog:INITIAL_ACHIEVEMENT_CATALOG,exerciseCatalog:INITIAL_TEST_EXERCISES}),afterSecond=buildPractitionerAchievementGallery({profile,storage,history:second.workoutHistory,exerciseCatalog:INITIAL_TEST_EXERCISES,getEvaluationDate:()=>"2026-08-29"});
  const thirdWorkout=withLoad(secondLoad),third=createWorkoutCompletion(completionInput({profile,workout:thirdWorkout,plan:second.cyclePlans[profile.name],trainingLog:second.trainingLog,workoutHistory:second.workoutHistory,cyclePlans:second.cyclePlans,executionId:`${profile.id}-tonnage-3`,completedAt:"2026-08-29T12:00:00-03:00"}));
  commitWorkoutCompletion(storage,third);const thirdAchievements=processTestAchievementCompletion({storage,profile,completionResult:third,history:third.workoutHistory,catalog:INITIAL_ACHIEVEMENT_CATALOG,exerciseCatalog:INITIAL_TEST_EXERCISES}),afterThird=buildPractitionerAchievementGallery({profile,storage,history:third.workoutHistory,exerciseCatalog:INITIAL_TEST_EXERCISES,getEvaluationDate:()=>"2026-08-29"});
  return{profile,storage,first,second,third,firstAchievements,secondAchievements,thirdAchievements,immediate:galleryCard(immediate,definitionId),reloaded:galleryCard(reloaded,definitionId),afterSecond:galleryCard(afterSecond,definitionId),afterThird:galleryCard(afterThird,definitionId)};
}

for(const key of ["initial","advanced"])test(`${key === "initial" ? "Teste Inicial" : "Teste Avançado"} conclui duas sessões do mesmo treino no mesmo dia`,()=>{
  const result=runProfile(key),entries=result.second.workoutHistory[result.profile.name],xp=entries.reduce((total,item)=>total+(item.xpGranted||0),0),workoutCard=result.gallery.sections.flatMap(item=>item.cards).find(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);
  assert.equal(entries.length,2);assert.notEqual(entries[0].id,entries[1].id);assert.notEqual(entries[0].executionId,entries[1].executionId);assert.equal(xp,1800);assert.equal(result.second.trainingLog[result.profile.name].length,2);assert.equal(result.second.cyclePlans[result.profile.name].completed.length,2);assert.deepEqual(JSON.parse(result.storage.getItem(EXERCISE_LOADS_KEY))[result.profile.id][result.workout.id],{supino:"22"});assert.equal(workoutCard.currentLabel,"2 treinos");assert.equal(result.third.applied,true);assert.equal(result.third.workoutHistory[result.profile.name].length,3);assert.equal(result.third.trainingLog[result.profile.name].length,3);assert.equal(result.third.cyclePlans[result.profile.name].completed.length,3);
});

test("mesma sessão continua idempotente apesar do plano já avançado",()=>{
  const {first,repeated,second}=runProfile("initial");
  assert.equal(repeated.applied,false);assert.equal(repeated.id,first.id);assert.equal(repeated.workoutHistory["Teste Inicial"].length,1);assert.equal(repeated.trainingLog["Teste Inicial"].length,1);assert.equal(second.workoutHistory["Teste Inicial"].length,2);
});

test("Teste Avançado soma levantamento terra imediatamente, após recarga e em segunda execução legítima",()=>{
  const result=runTonnageFlow({key:"advanced",exerciseId:TEST_EXERCISE_IDS.deadlift,definitionId:ACHIEVEMENT_DEFINITION_IDS.deadlift,firstLoad:"60 kg",secondLoad:"70 kg"});
  assert.equal(result.first.entry.blocks[0].exercises[0].catalogExerciseId,TEST_EXERCISE_IDS.deadlift);assert.equal(result.first.entry.blocks[0].exercises[0].load,"60 kg");assert.equal(result.immediate.currentLabel,"0,3 t");assert.equal(result.immediate.progressPercent,30);assert.equal(result.reloaded.currentLabel,"0,3 t");assert.equal(result.afterSecond.currentLabel,"0,65 t");assert.equal(result.afterSecond.progressPercent,65);assert.equal(result.second.workoutHistory[result.profile.name].length,2);assert.equal(result.second.trainingLog[result.profile.name].length,2);assert.equal(result.second.workoutHistory[result.profile.name].reduce((sum,item)=>sum+item.xpGranted,0),1800);assert.equal(result.firstAchievements.activation.sourceHistoryEntryId,result.first.entry.id);assert.equal(result.firstAchievements.diagnostics.some(item=>item.code==="load_invalid"),false);assert.equal(result.secondAchievements.diagnostics.some(item=>item.code==="load_invalid"),false);
});

test("Teste Avançado registra 1.000 kg por 5 repetições como 5.000 kg além do ciclo",()=>{
  const result=runTonnageFlow({key:"advanced",exerciseId:TEST_EXERCISE_IDS.deadlift,definitionId:ACHIEVEMENT_DEFINITION_IDS.deadlift,firstLoad:"1.000 kg",secondLoad:"1.000 kg"});
  assert.equal(result.immediate.currentLabel,"5 t");assert.equal(result.reloaded.currentLabel,"5 t");assert.equal(result.afterSecond.currentLabel,"10 t");assert.equal(result.afterThird.currentLabel,"15 t");assert.equal(result.third.applied,true);assert.equal(result.third.entry.blocks[0].exercises[0].load,"1.000 kg");
});

test("conclusão além do ciclo persiste histórico, XP, inventário e notificação automática",()=>{
  const profile=structuredClone(INITIAL_TEST_PROFILES.find(item=>item.id===TEST_PROFILE_IDS.advanced)),workout=structuredClone(INITIAL_TEST_WORKOUTS.find(item=>item.id===TEST_WORKOUT_IDS.advanced)),catalog=catalogWithFirstWorkoutAtOne(),definition=catalog.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts),plans=seedTestCyclePlans({},INITIAL_TEST_WORKOUTS),storage=memoryStorage();
  definition.milestones[0].value=3;definition.milestones[0].label="3";definition.milestones[0].presentationValue=3;
  let state={trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:plans};
  for(const [index,completedAt] of ["2026-08-29T10:00:00-03:00","2026-08-29T11:00:00-03:00"].entries()){
    const result=createWorkoutCompletion(completionInput({profile,workout,plan:state.cyclePlans[profile.name],...state,executionId:`${profile.id}-notification-${index+1}`,completedAt}));
    assert.equal(result.applied,true);commitWorkoutCompletion(storage,result);processTestAchievementCompletion({storage,profile,completionResult:result,history:result.workoutHistory,catalog,exerciseCatalog:INITIAL_TEST_EXERCISES});state=result;
  }
  const before=readAutomaticAchievementInventory(storage,profile);initializeAchievementNotificationBaseline({storage,profile,inventory:before.inventory,specialDefinitions:[],specialGrants:[]});
  const third=createWorkoutCompletion(completionInput({profile,workout,plan:state.cyclePlans[profile.name],...state,executionId:`${profile.id}-notification-3`,completedAt:"2026-08-29T12:00:00-03:00"}));
  assert.equal(third.applied,true);commitWorkoutCompletion(storage,third);processTestAchievementCompletion({storage,profile,completionResult:third,history:third.workoutHistory,catalog,exerciseCatalog:INITIAL_TEST_EXERCISES});
  const after=readAutomaticAchievementInventory(storage,profile),notifications=reconcileAchievementNotifications({storage,profile,inventory:after.inventory,specialDefinitions:[],specialGrants:[]});
  assert.equal(third.workoutHistory[profile.name].length,3);assert.equal(third.trainingLog[profile.name].length,3);assert.equal(third.cyclePlans[profile.name].completed.length,3);assert.equal(third.workoutHistory[profile.name].reduce((total,item)=>total+item.xpGranted,0),2700);assert.equal(after.inventory.items.some(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts),true);assert.equal(notifications.pending.length,1);assert.equal(notifications.pending[0].source,"automatic");
});

test("Teste Inicial mantém o mesmo progresso por ID estável no Agachamento",()=>{
  const result=runTonnageFlow({key:"initial",exerciseId:TEST_EXERCISE_IDS.squat,definitionId:ACHIEVEMENT_DEFINITION_IDS.squat,firstLoad:"40 kg",secondLoad:"50 kg"});
  assert.equal(result.immediate.currentLabel,"0,2 t");assert.equal(result.immediate.progressPercent,20);assert.equal(result.reloaded.currentLabel,"0,2 t");assert.equal(result.afterSecond.currentLabel,"0,45 t");assert.equal(result.afterSecond.progressPercent,45);assert.equal(result.second.workoutHistory[result.profile.name].length,2);assert.equal(result.second.workoutHistory[result.profile.name].reduce((sum,item)=>sum+item.xpGranted,0),1800);
});

test("reavaliação não duplica inventário nem altera primeira data",()=>{
  const {storage,firstAchievements,secondAchievements}=runProfile("advanced"),document=JSON.parse(storage.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY)),inventory=document.inventories.find(item=>item.practitionerId===TEST_PROFILE_IDS.advanced),workoutItems=inventory.items.filter(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);
  assert.equal(firstAchievements.inventory.firstEarnedAt,"2026-08-29");assert.equal(secondAchievements.inventory.firstEarnedAt,"2026-08-29");assert.equal(workoutItems.length,1);assert.equal(new Set(inventory.items.map(item=>item.id)).size,inventory.items.length);
});

test("perfis controlados mantêm IDs, históricos e inventários isolados",()=>{
  const initial=runProfile("initial"),advanced=runProfile("advanced");
  assert.match(initial.first.id,/practitioner-test-initial-session-1/);assert.match(advanced.first.id,/practitioner-test-advanced-session-1/);assert.notEqual(initial.first.id,advanced.first.id);assert.equal(initial.second.workoutHistory["Teste Avançado"],undefined);assert.equal(advanced.second.workoutHistory["Teste Inicial"],undefined);
});

test("falha do adaptador de conquistas não desfaz histórico, XP ou ciclo",()=>{
  const profile=structuredClone(INITIAL_TEST_PROFILES[0]),workout=structuredClone(INITIAL_TEST_WORKOUTS[0]),plans=seedTestCyclePlans({},INITIAL_TEST_WORKOUTS),catalog=catalogWithFirstWorkoutAtOne(),storage=memoryStorage(),result=createWorkoutCompletion(completionInput({profile,workout,plan:plans[profile.name],trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:plans,executionId:"failure-session",completedAt:"2026-08-29T15:00:00-03:00"}));
  commitWorkoutCompletion(storage,result);storage.failKey=ACHIEVEMENT_INVENTORY_STORAGE_KEY;const achievements=processTestAchievementCompletion({storage,profile,completionResult:result,history:result.workoutHistory,catalog,exerciseCatalog:INITIAL_TEST_EXERCISES});
  assert.equal(achievements.processed,false);assert.equal(JSON.parse(storage.getItem("rpg-terra-workout-history"))[profile.name].length,1);assert.equal(JSON.parse(storage.getItem("rpg-terra-training-log"))[profile.name].length,1);assert.equal(JSON.parse(storage.getItem("rpg-terra-cycle-plans"))[profile.name].completed.length,1);
});

test("perfil real continua impedido de ultrapassar o total canônico do ciclo",()=>{
  const profile={id:"real",name:"Real",isTestData:false},workout=structuredClone(INITIAL_TEST_WORKOUTS[0]),plan={...seedTestCyclePlans({},INITIAL_TEST_WORKOUTS)["Teste Inicial"],totalCycles:1,completed:[{workout:"A",workoutId:workout.id,date:"2026-08-29"}]},result=createWorkoutCompletion(completionInput({profile,workout,plan,trainingLog:{Real:[]},workoutHistory:{Real:[]},cyclePlans:{Real:plan},executionId:"real-session",completedAt:"2026-08-29T16:00:00-03:00"}));
  const guarded=createWorkoutCompletion({...completionInput({profile,workout,plan,trainingLog:{Real:[]},workoutHistory:{Real:[]},cyclePlans:{Real:plan},executionId:"real-session",completedAt:"2026-08-29T16:00:00-03:00"}),allowCompletedCycleRepeat:false});
  assert.equal(result.applied,false);assert.equal(result.reason,"cycle-complete");assert.equal(guarded.applied,false);assert.equal(guarded.reason,"cycle-complete");
});

test("interface usa identidade de sessão e trava o callback antes de qualquer escrita",async()=>{
  const page=await readAppSource(),operations=await readFile(new URL("../app/workout-operations.mjs",import.meta.url),"utf8");
  const guard=page.indexOf("completedWorkoutSessions.current.has(executionId)"),commit=page.indexOf("commitWorkoutCompletion(window.localStorage, result, nextLoadHistory)");
  assert.ok(guard>=0&&guard<commit);assert.match(page,/expectedCompletedCount:studentCycle\.completed\.length/);assert.match(page,/allowCompletedCycleRepeat:isAuthorizedTestAchievementProfile\(achievementProfile\)/);assert.match(operations,/existingEntries\.some\(entry => entry\.id === id\)/);assert.match(operations,/plan\.completed\.length >= plan\.totalCycles \* plan\.workoutIds\.length/);assert.match(operations,/allowCompletedCycleRepeat !== true/);
});
