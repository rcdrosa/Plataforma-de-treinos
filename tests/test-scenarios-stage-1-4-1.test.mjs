import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { TEST_EXERCISE_IDS } from "../app/exercise-library.mjs";
import { practitionerMonthlyRanking } from "../app/monthly-frequency.mjs";
import {
  INITIAL_TEST_PROFILES,
  INITIAL_TEST_WORKOUTS,
  TEST_PROFILE_IDS,
  TEST_WORKOUT_IDS,
  realMetricProfiles,
  seedTestCyclePlans,
  seedTestProfiles,
  seedTestWorkouts,
} from "../app/test-scenarios.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

test("cria exatamente os dois perfis de teste com IDs estáveis",()=>{assert.deepEqual(INITIAL_TEST_PROFILES.map(item=>[item.id,item.name]),[[TEST_PROFILE_IDS.initial,"Teste Inicial"],[TEST_PROFILE_IDS.advanced,"Teste Avançado"]])});
test("perfis possuem marcação interna explícita e fluxo normal ativo",()=>assert.equal(INITIAL_TEST_PROFILES.every(item=>item.isTestData===true&&item.active&&!item.quarantined&&item.pin==="0000"),true));
test("preparação de perfis é idempotente e não duplica na hidratação",()=>{const first=seedTestProfiles([]);const second=seedTestProfiles(first);assert.equal(first.length,2);assert.strictEqual(second,first)});
test("perfil existente preserva dados acrescentados posteriormente",()=>{const changed={...INITIAL_TEST_PROFILES[0],level:8,pin:"1234",custom:"preservado"};const result=seedTestProfiles([changed]);assert.strictEqual(result[0],changed);assert.equal(result[0].custom,"preservado")});
test("perfil deliberadamente em quarentena não é ressuscitado",()=>{const archived={...INITIAL_TEST_PROFILES[0],active:false,quarantined:true};const result=seedTestProfiles([archived]);assert.strictEqual(result[0],archived);assert.equal(result.filter(item=>item.id===archived.id).length,1)});
test("ranking exclui perfis de teste pela marcação e preserva perfis reais",()=>{const profiles=[{id:"real",name:"Real",role:"practitioner",active:true,quarantined:false},{...INITIAL_TEST_PROFILES[0],role:"practitioner"}];const done=date=>({id:`h-${date}`,date,completedAt:`${date}T10:00:00.000Z`,workoutId:"w1",workoutName:"Treino A"});const ranking=practitionerMonthlyRanking(profiles,{Real:[done("2026-08-01")],"Teste Inicial":[done("2026-08-01"),done("2026-08-02")]},new Date(2026,7,25));assert.deepEqual(ranking.map(item=>item.name),["Real"])});
test("população central de métricas mantém somente dados reais sem alterar a origem",()=>{const real={name:"Real"},testProfile={name:"Teste",isTestData:true};const source=[real,testProfile];assert.deepEqual(realMetricProfiles(source),[real]);assert.equal(source.length,2)});
test("cria exatamente os dois treinos controlados com IDs estáveis",()=>assert.deepEqual(INITIAL_TEST_WORKOUTS.map(item=>[item.id,item.name]),[[TEST_WORKOUT_IDS.initial,"Teste — Evolução Inicial"],[TEST_WORKOUT_IDS.advanced,"Teste — Evolução Avançada"]]));
test("treino inicial possui composição exata por IDs oficiais",()=>assert.deepEqual(INITIAL_TEST_WORKOUTS[0].blocks[0].exercises.map(item=>item.catalogExerciseId),[TEST_EXERCISE_IDS.squat,TEST_EXERCISE_IDS.swing,TEST_EXERCISE_IDS.pullUp,TEST_EXERCISE_IDS.support,TEST_EXERCISE_IDS.abdominal]));
test("treino avançado possui composição exata por IDs oficiais",()=>assert.deepEqual(INITIAL_TEST_WORKOUTS[1].blocks[0].exercises.map(item=>item.catalogExerciseId),[TEST_EXERCISE_IDS.deadlift,TEST_EXERCISE_IDS.farmerWalk,TEST_EXERCISE_IDS.pullUp,TEST_EXERCISE_IDS.support,TEST_EXERCISE_IDS.abdominal,TEST_EXERCISE_IDS.isometricAbdominal]));
test("prescrições são exatas e respeitam repetição, distância e tempo",()=>{const exercises=INITIAL_TEST_WORKOUTS.flatMap(workout=>workout.blocks.flatMap(block=>block.exercises));assert.equal(exercises.every(item=>item.prescriptionMode==="exact"&&item.exactValue>0),true);assert.equal(exercises.find(item=>item.catalogExerciseId===TEST_EXERCISE_IDS.farmerWalk).prescriptionUnit,"m");assert.equal(exercises.find(item=>item.catalogExerciseId===TEST_EXERCISE_IDS.isometricAbdominal).prescriptionUnit,"s");assert.equal(exercises.filter(item=>![TEST_EXERCISE_IDS.farmerWalk,TEST_EXERCISE_IDS.isometricAbdominal].includes(item.catalogExerciseId)).every(item=>item.prescriptionUnit==="rep"),true)});
test("treinos não possuem cargas fictícias",()=>assert.equal(/defaultLoad|prescribedLoad|weight|carga|"load"/.test(JSON.stringify(INITIAL_TEST_WORKOUTS)),false));
test("preparação de treinos é idempotente e respeita quarentena",()=>{const first=seedTestWorkouts([]);assert.strictEqual(seedTestWorkouts(first),first);const archived=[{workout:INITIAL_TEST_WORKOUTS[0],archivedAt:"now"}];const active=seedTestWorkouts([],archived);assert.equal(active.some(item=>item.id===TEST_WORKOUT_IDS.initial),false);assert.equal(active.some(item=>item.id===TEST_WORKOUT_IDS.advanced),true)});
test("treino real e alterações posteriores permanecem intactos",()=>{const real={id:"real",name:"Real",blocks:[],custom:true};const changed={...INITIAL_TEST_WORKOUTS[0],custom:"preservado"};const result=seedTestWorkouts([real,changed]);assert.strictEqual(result[0],real);assert.strictEqual(result[1],changed)});
test("planos vinculam cada perfil ao treino correspondente sem progresso fictício",()=>{const plans=seedTestCyclePlans({},INITIAL_TEST_WORKOUTS);assert.deepEqual(plans["Teste Inicial"].workoutIds,[TEST_WORKOUT_IDS.initial]);assert.deepEqual(plans["Teste Avançado"].workoutIds,[TEST_WORKOUT_IDS.advanced]);assert.deepEqual(plans["Teste Inicial"].completed,[]);assert.equal("xp" in plans["Teste Inicial"],false);assert.equal("achievements" in plans["Teste Inicial"],false);assert.equal("kudos" in plans["Teste Inicial"],false)});
test("hidratação de planos é idempotente e preserva execução posterior",()=>{const existing={totalCycles:2,workoutIds:[TEST_WORKOUT_IDS.initial],completed:[{workout:"A"}],assignedAt:"later"};const first=seedTestCyclePlans({"Teste Inicial":existing},INITIAL_TEST_WORKOUTS);const second=seedTestCyclePlans(first,INITIAL_TEST_WORKOUTS);assert.strictEqual(first["Teste Inicial"],existing);assert.strictEqual(second,first)});
test("Hall inclui selo e sementes sem criar ambiente separado",async()=>{const page=await readAppSource();assert.match(page,/seedTestProfiles/);assert.match(page,/Perfil de teste/);assert.match(page,/test-profile-badge/);assert.doesNotMatch(page,/ambiente de testes/i)});
test("cenário não cria histórico, XP, kudos ou conquistas",()=>{const serialized=JSON.stringify({profiles:INITIAL_TEST_PROFILES,workouts:INITIAL_TEST_WORKOUTS,plans:seedTestCyclePlans({},INITIAL_TEST_WORKOUTS)});assert.doesNotMatch(serialized,/xpGranted|achievementId|kudos|workoutHistory|trainingLog/)});
test("não existe integração geral nova com o Criador de Treino",async()=>{const [creator,operations]=await Promise.all([readFile(new URL("../app/workout-creator-route.mjs",import.meta.url),"utf8"),readFile(new URL("../app/workout-operations.mjs",import.meta.url),"utf8")]);assert.doesNotMatch(creator,/test-scenarios|TEST_EXERCISE_IDS/);assert.doesNotMatch(operations,/test-scenarios|TEST_EXERCISE_IDS/)});
