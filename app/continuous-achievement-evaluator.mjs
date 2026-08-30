import { ACHIEVEMENT_DEFINITION_IDS } from "./achievement-catalog.mjs";
import { splitExerciseLoad } from "./exercise-load.mjs";
import { ACHIEVEMENT_FAMILY_IDS } from "./exercise-library.mjs";

export const CONTINUOUS_EVALUATION_STATES = Object.freeze({ evaluated:"evaluated", awaitingDataSource:"awaiting_data_source", ignoredByOtherEvaluator:"ignored_by_other_evaluator", disabled:"disabled" });
const MEASURE_BY_UNIT = Object.freeze({ rep:"repetitions", s:"time", m:"distance" });
const DATA_SOURCE_PENDING = new Set(["coffee_workouts","tea_workouts"]);
const OTHER_EVALUATOR_RULES = new Set(["weekly_streak","southern_season_active_months","annual_four_seasons"]);
const diagnostic = (code, context={}) => ({ code, ...context });
const finiteNumber = value => { if(value===null||value===undefined||value==="")return null;const number=typeof value==="number"?value:Number(String(value).trim().replace(",","."));return Number.isFinite(number)?number:null; };
const positiveInteger = value => { const number=finiteNumber(value);return Number.isInteger(number)&&number>0?number:null; };
const nonNegativeLoad = value => { if(value==="—"||value==="-")return{value:0,valid:true};const parts=splitExerciseLoad(typeof value==="string"?value:String(value??""));const number=finiteNumber(parts.editable?parts.number:value);return number===null||number<0?{value:0,valid:false}:{value:number,valid:true}; };
const validDatePart = value => typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:null;
const completionDate = record => validDatePart(record?.date)||(typeof record?.completedAt==="string"?validDatePart(record.completedAt.slice(0,10)):null);
const flattenRecords = records => Array.isArray(records)?records:records&&typeof records==="object"?Object.entries(records).flatMap(([studentName,entries])=>Array.isArray(entries)?entries.map(entry=>({studentName,...entry})):[]):[];

export function prescribedValue(exercise){
  if(!exercise||typeof exercise!=="object")return null;
  if(exercise.prescriptionMode==="range"){const minimum=positiveInteger(exercise.rangeMin),maximum=positiveInteger(exercise.rangeMax);return minimum!==null&&maximum!==null&&minimum<=maximum?Math.floor((minimum+maximum)/2):null;}
  return positiveInteger(exercise.exactValue);
}

function completedSeriesCount(block,exercise){
  const prescribed=positiveInteger(block?.rounds);if(prescribed===null)return null;
  if(Array.isArray(exercise.completedSets))return exercise.completedSets.slice(0,prescribed).filter(value=>value===true||value?.completed===true).length;
  if(Number.isInteger(exercise.completedSeries))return Math.min(prescribed,Math.max(0,exercise.completedSeries));
  if(exercise.completed===false||block.completed===false)return 0;
  return prescribed;
}
const emptyTotals=()=>({completed_workouts:0,active_months:0,family_tonnage:{},family_repetitions:{},family_distance:{},family_isometry:{}});
function addFamily(total,metric,familyId,value){const next=total[metric][familyId]||0;total[metric][familyId]=Number.isFinite(next+value)?next+value:next;}

export function normalizeEligibleWorkoutRecords(records,activationDate){
  const diagnostics=[],eligible=[],seen=new Set();
  for(const record of flattenRecords(records)){
    const recordId=typeof record?.id==="string"&&record.id.trim()?record.id.trim():null;if(!recordId){diagnostics.push(diagnostic("identity_missing"));continue;}
    if(seen.has(recordId)){diagnostics.push(diagnostic("duplicate",{recordId}));continue;}seen.add(recordId);
    const practitionerId=typeof record.studentId==="string"&&record.studentId.trim()?record.studentId.trim():typeof record.studentName==="string"&&record.studentName.trim()?record.studentName.trim():null;
    if(!practitionerId){diagnostics.push(diagnostic("practitioner_identity_missing",{recordId}));continue;}
    if(record.completed===false||(record.status&&record.status!=="completed")||typeof record.completedAt!=="string"||!Number.isFinite(Date.parse(record.completedAt))){diagnostics.push(diagnostic("workout_not_completed",{recordId}));continue;}
    const date=completionDate(record);if(!date){diagnostics.push(diagnostic("completion_date_invalid",{recordId}));continue;}
    if(date<activationDate){diagnostics.push(diagnostic("before_activation",{recordId}));continue;}
    eligible.push({...record,id:recordId,practitionerId,completionDate:date});
  }
  eligible.sort((left,right)=>left.id.localeCompare(right.id));return{eligible,diagnostics};
}

export function workoutContribution(record,exerciseCatalog=[]){
  const totals=emptyTotals();totals.completed_workouts=1;const diagnostics=[];
  const catalog=new Map((Array.isArray(exerciseCatalog)?exerciseCatalog:[]).filter(Boolean).map(exercise=>[exercise.id,exercise]));
  for(const block of Array.isArray(record.blocks)?record.blocks:[])for(const exercise of Array.isArray(block?.exercises)?block.exercises:[]){
    const context={recordId:record.id,exerciseId:exercise?.catalogExerciseId||exercise?.id};const series=completedSeriesCount(block,exercise);
    if(series===null){diagnostics.push(diagnostic("prescription_invalid",context));continue;}if(series===0){diagnostics.push(diagnostic("exercise_not_completed",context));continue;}
    const value=prescribedValue(exercise);if(value===null){diagnostics.push(diagnostic("prescription_invalid",context));continue;}
    const catalogExercise=catalog.get(exercise.catalogExerciseId);const families=Array.isArray(catalogExercise?.achievementFamilyIds)?[...new Set(catalogExercise.achievementFamilyIds.filter(Boolean))]:[];
    if(!families.length){diagnostics.push(diagnostic("exercise_without_relevant_family",context));continue;}
    const measure=catalogExercise?.measureType,expectedMeasure=MEASURE_BY_UNIT[exercise.prescriptionUnit];if(!measure||measure!==expectedMeasure){diagnostics.push(diagnostic("measure_incompatible",context));continue;}
    const amount=series*value;for(const familyId of families){if(measure==="repetitions")addFamily(totals,"family_repetitions",familyId,amount);if(measure==="distance")addFamily(totals,"family_distance",familyId,amount);if(measure==="time")addFamily(totals,"family_isometry",familyId,amount);}
    const tonnageFamilies=families.filter(familyId=>familyId===ACHIEVEMENT_FAMILY_IDS.squat||familyId===ACHIEVEMENT_FAMILY_IDS.deadlift);
    if(measure==="repetitions"&&tonnageFamilies.length){const load=nonNegativeLoad(exercise.load);if(!load.valid)diagnostics.push(diagnostic("load_invalid",context));for(const familyId of tonnageFamilies)addFamily(totals,"family_tonnage",familyId,amount*load.value);}
  }
  return{totals,diagnostics};
}
function mergeTotals(target,source){target.completed_workouts+=source.completed_workouts;for(const metric of ["family_tonnage","family_repetitions","family_distance","family_isometry"])for(const [familyId,value]of Object.entries(source[metric]))addFamily(target,metric,familyId,value);}

export function milestoneProgress(definition,total){
  const milestones=[...(definition.milestones||[])].sort((left,right)=>left.value-right.value),reached=milestones.filter(item=>total>=item.value),highestReachedMilestone=reached.at(-1)||null,nextMilestone=milestones.find(item=>total<item.value)||null;
  const floor=highestReachedMilestone?.value||0,span=nextMilestone?nextMilestone.value-floor:0,progressPercentage=nextMilestone?Math.max(0,Math.min(100,span>0?((total-floor)/span)*100:100)):100;
  return{reachedMilestoneIds:reached.map(item=>item.id),highestReachedMilestone,nextMilestone,remaining:nextMilestone?Math.max(0,nextMilestone.value-total):0,progressPercentage};
}
function totalForDefinition(totals,definition){if(definition.metricKey==="completed_workouts"||definition.metricKey==="active_months")return totals[definition.metricKey];return totals[definition.metricKey]?.[definition.familyId]||0;}
function resultForDefinition(definition,totals){
  if(DATA_SOURCE_PENDING.has(definition.metricKey))return{achievementId:definition.id,total:0,unit:definition.storageUnit,state:CONTINUOUS_EVALUATION_STATES.awaitingDataSource,...milestoneProgress(definition,0)};
  if(definition.type!=="continuous"||OTHER_EVALUATOR_RULES.has(definition.ruleKey))return{achievementId:definition.id,total:0,unit:definition.storageUnit,state:CONTINUOUS_EVALUATION_STATES.ignoredByOtherEvaluator,reachedMilestoneIds:[],highestReachedMilestone:null,nextMilestone:null,remaining:0,progressPercentage:0};
  const total=totalForDefinition(totals,definition);return{achievementId:definition.id,total,unit:definition.storageUnit,state:CONTINUOUS_EVALUATION_STATES.evaluated,...milestoneProgress(definition,total)};
}

export function evaluateContinuousAchievements({catalog,records=[],exerciseCatalog=[]}={}){
  if(!catalog?.evaluatorActivationDate)return{state:CONTINUOUS_EVALUATION_STATES.disabled,activationDate:null,practitioners:[],definitions:(catalog?.definitions||[]).map(definition=>({achievementId:definition.id,state:CONTINUOUS_EVALUATION_STATES.disabled})),diagnostics:[]};
  const activationDate=validDatePart(catalog.evaluatorActivationDate);if(!activationDate)return{state:CONTINUOUS_EVALUATION_STATES.disabled,activationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("activation_date_invalid")]};
  const normalized=normalizeEligibleWorkoutRecords(records,activationDate),byPractitioner=new Map();
  for(const record of normalized.eligible){if(!byPractitioner.has(record.practitionerId))byPractitioner.set(record.practitionerId,{totals:emptyTotals(),diagnostics:[],monthCounts:new Map(),recordIds:[]});const aggregate=byPractitioner.get(record.practitionerId),contribution=workoutContribution(record,exerciseCatalog);mergeTotals(aggregate.totals,contribution.totals);aggregate.diagnostics.push(...contribution.diagnostics);const month=record.completionDate.slice(0,7);aggregate.monthCounts.set(month,(aggregate.monthCounts.get(month)||0)+1);aggregate.recordIds.push(record.id);}
  const definitions=Array.isArray(catalog.definitions)?catalog.definitions:[];
  const practitioners=[...byPractitioner.entries()].sort(([left],[right])=>left.localeCompare(right)).map(([practitionerId,aggregate])=>{const activeMonthsDefinition=definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.activeMonths),minimum=positiveInteger(activeMonthsDefinition?.ruleConfig?.minimumCompletedWorkouts)||4;aggregate.totals.active_months=[...aggregate.monthCounts.values()].filter(count=>count>=minimum).length;return{practitionerId,recordIds:aggregate.recordIds.sort(),totals:aggregate.totals,achievements:definitions.map(definition=>resultForDefinition(definition,aggregate.totals)),diagnostics:aggregate.diagnostics};});
  return{state:CONTINUOUS_EVALUATION_STATES.evaluated,activationDate,practitioners,definitions:definitions.map(definition=>({achievementId:definition.id,state:resultForDefinition(definition,emptyTotals()).state})),diagnostics:normalized.diagnostics};
}
