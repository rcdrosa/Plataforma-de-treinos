import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ACHIEVEMENT_CATALOG_STORAGE_KEY, ACHIEVEMENT_DEFINITION_IDS, INITIAL_ACHIEVEMENT_CATALOG } from "../app/achievement-catalog.mjs";
import { buildPractitionerAchievementGallery } from "../app/achievement-gallery.mjs";
import { ACHIEVEMENT_INVENTORY_STORAGE_KEY } from "../app/achievement-inventory.mjs";
import { INITIAL_TEST_EXERCISES } from "../app/exercise-library.mjs";
import { processTestAchievementCompletion } from "../app/test-achievement-persistence.mjs";
import { INITIAL_TEST_PROFILES, INITIAL_TEST_WORKOUTS, TEST_PROFILE_IDS, TEST_WORKOUT_IDS, seedTestCyclePlans } from "../app/test-scenarios.mjs";
import { EXERCISE_LOADS_KEY, commitWorkoutCompletion, createWorkoutCompletion } from "../app/workout-operations.mjs";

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
    blocks:structuredClone(workout.blocks),trainingLog,workoutHistory,cyclePlans,executionId,allowCompletedCycleRepeat:true,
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

for(const key of ["initial","advanced"])test(`${key === "initial" ? "Teste Inicial" : "Teste Avançado"} conclui duas sessões do mesmo treino no mesmo dia`,()=>{
  const result=runProfile(key),entries=result.second.workoutHistory[result.profile.name],xp=entries.reduce((total,item)=>total+(item.xpGranted||0),0),workoutCard=result.gallery.sections.flatMap(item=>item.cards).find(item=>item.definitionId===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);
  assert.equal(entries.length,2);assert.notEqual(entries[0].id,entries[1].id);assert.notEqual(entries[0].executionId,entries[1].executionId);assert.equal(xp,400);assert.equal(result.second.trainingLog[result.profile.name].length,2);assert.equal(result.second.cyclePlans[result.profile.name].completed.length,2);assert.deepEqual(JSON.parse(result.storage.getItem(EXERCISE_LOADS_KEY))[result.profile.id][result.workout.id],{supino:"22"});assert.equal(workoutCard.currentLabel,"2 treinos");assert.equal(result.third.applied,true);
});

test("mesma sessão continua idempotente apesar do plano já avançado",()=>{
  const {first,repeated,second}=runProfile("initial");
  assert.equal(repeated.applied,false);assert.equal(repeated.id,first.id);assert.equal(repeated.workoutHistory["Teste Inicial"].length,1);assert.equal(repeated.trainingLog["Teste Inicial"].length,1);assert.equal(second.workoutHistory["Teste Inicial"].length,2);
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

test("perfil real continua sujeito ao encerramento normal do ciclo",()=>{
  const profile={id:"real",name:"Real",isTestData:false},workout=structuredClone(INITIAL_TEST_WORKOUTS[0]),plan={...seedTestCyclePlans({},INITIAL_TEST_WORKOUTS)["Teste Inicial"],completed:[{workout:"A",workoutId:workout.id,date:"2026-08-29"}]},result=createWorkoutCompletion(completionInput({profile,workout,plan,trainingLog:{Real:[]},workoutHistory:{Real:[]},cyclePlans:{Real:plan},executionId:"real-session",completedAt:"2026-08-29T16:00:00-03:00"}));
  const guarded=createWorkoutCompletion({...completionInput({profile,workout,plan,trainingLog:{Real:[]},workoutHistory:{Real:[]},cyclePlans:{Real:plan},executionId:"real-session",completedAt:"2026-08-29T16:00:00-03:00"}),allowCompletedCycleRepeat:false});
  assert.equal(result.applied,true);assert.equal(guarded.applied,false);assert.equal(guarded.reason,"cycle-complete");
});

test("interface usa identidade de sessão e trava o callback antes de qualquer escrita",async()=>{
  const page=await readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),operations=await readFile(new URL("../app/workout-operations.mjs",import.meta.url),"utf8");
  const guard=page.indexOf("completedWorkoutSessions.current.has(executionId)"),commit=page.indexOf("commitWorkoutCompletion(window.localStorage, result, nextLoadHistory)");
  assert.ok(guard>=0&&guard<commit);assert.match(page,/allowCompletedCycleRepeat:isAuthorizedTestAchievementProfile\(achievementProfile\)/);assert.match(operations,/existingEntries\.some\(entry => entry\.id === id\)/);assert.doesNotMatch(operations,/test-scenarios|TEST_PROFILE_IDS/);
});
