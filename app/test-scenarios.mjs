import { TEST_EXERCISE_IDS } from "./exercise-library.mjs";

export const TEST_PROFILE_IDS = Object.freeze({ initial:"practitioner-test-initial",advanced:"practitioner-test-advanced" });
export const TEST_WORKOUT_IDS = Object.freeze({ initial:"workout-test-initial-evolution",advanced:"workout-test-advanced-evolution" });

export const INITIAL_TEST_PROFILES = Object.freeze([
  Object.freeze({ id:TEST_PROFILE_IDS.initial,name:"Teste Inicial",className:"Aprendiz",level:1,initials:"TI",color:"ember",pin:"0000",birthDate:"",active:true,quarantined:false,avatarGender:"female",isTestData:true }),
  Object.freeze({ id:TEST_PROFILE_IDS.advanced,name:"Teste Avançado",className:"Forjador",level:14,initials:"TA",color:"iron",pin:"0000",birthDate:"",active:true,quarantined:false,avatarGender:"male",isTestData:true }),
]);

const exactExercise = (id,name,unit,value) => Object.freeze({ id:`slot-${id}`,catalogExerciseId:id,name,repetitions:`${value} ${unit}`,laterality:"bilateral",prescriptionMode:"exact",prescriptionUnit:unit,exactValue:value });
export const INITIAL_TEST_WORKOUTS = Object.freeze([
  Object.freeze({ id:TEST_WORKOUT_IDS.initial,name:"Teste — Evolução Inicial",tier:"escudeiro",isTestData:true,blocks:[Object.freeze({ id:"block-test-initial-evolution",name:"Evolução inicial",rounds:1,exercises:Object.freeze([
    exactExercise(TEST_EXERCISE_IDS.squat,"Teste de agachamento","rep",5),
    exactExercise(TEST_EXERCISE_IDS.swing,"Teste de swing","rep",10),
    exactExercise(TEST_EXERCISE_IDS.pullUp,"Teste de barra fixa","rep",3),
    exactExercise(TEST_EXERCISE_IDS.support,"Teste de apoio","rep",5),
    exactExercise(TEST_EXERCISE_IDS.abdominal,"Teste de abdominal","rep",10),
  ]) })] }),
  Object.freeze({ id:TEST_WORKOUT_IDS.advanced,name:"Teste — Evolução Avançada",tier:"aventureiro",isTestData:true,blocks:[Object.freeze({ id:"block-test-advanced-evolution",name:"Evolução avançada",rounds:1,exercises:Object.freeze([
    exactExercise(TEST_EXERCISE_IDS.deadlift,"Teste de levantamento terra","rep",5),
    exactExercise(TEST_EXERCISE_IDS.farmerWalk,"Teste de caminhada do fazendeiro","m",20),
    exactExercise(TEST_EXERCISE_IDS.pullUp,"Teste de barra fixa","rep",5),
    exactExercise(TEST_EXERCISE_IDS.support,"Teste de apoio","rep",10),
    exactExercise(TEST_EXERCISE_IDS.abdominal,"Teste de abdominal","rep",15),
    exactExercise(TEST_EXERCISE_IDS.isometricAbdominal,"Teste de abdominal isométrico","s",20),
  ]) })] }),
]);

const normalizedName = value => String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function seedTestProfiles(profiles) { const ids=new Set(profiles.map(item=>item.id));const names=new Set(profiles.map(item=>normalizedName(item.name)));const missing=INITIAL_TEST_PROFILES.filter(item=>!ids.has(item.id)&&!names.has(normalizedName(item.name))).map(item=>structuredClone(item));return missing.length?[...profiles,...missing]:profiles; }
export function seedTestWorkouts(active,quarantine=[]) { const occupied=[...active,...quarantine.map(entry=>entry.workout||entry)];const ids=new Set(occupied.map(item=>item.id));const names=new Set(occupied.map(item=>normalizedName(item.name)));const missing=INITIAL_TEST_WORKOUTS.filter(item=>!ids.has(item.id)&&!names.has(normalizedName(item.name))).map(item=>structuredClone(item));return missing.length?[...active,...missing]:active; }
export function seedTestCyclePlans(plans,workouts) { let changed=false;const next={...plans};for(const [profileName,workoutId] of [["Teste Inicial",TEST_WORKOUT_IDS.initial],["Teste Avançado",TEST_WORKOUT_IDS.advanced]]){if(next[profileName])continue;const workout=workouts.find(item=>item.id===workoutId);if(!workout)continue;next[profileName]={totalCycles:2,workoutIds:[workoutId],workoutSnapshots:{[workoutId]:structuredClone(workout)},completed:[],assignedAt:"2026-08-25",updatedAt:"2026-08-25"};changed=true;}return changed?next:plans; }
export function realMetricProfiles(profiles) { return profiles.filter(profile=>profile?.isTestData!==true); }
