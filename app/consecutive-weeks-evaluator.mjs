import { ACHIEVEMENT_DEFINITION_IDS } from "./achievement-catalog.mjs";
import { milestoneProgress } from "./continuous-achievement-evaluator.mjs";

export const CONSECUTIVE_WEEKS_EVALUATION_STATES = Object.freeze({ evaluated:"evaluated", disabled:"disabled", ignoredByOtherEvaluator:"ignored_by_other_evaluator" });
const DAY_MS=86400000;
const diagnostic=(code,context={})=>({code,...context});
const flattenRecords=records=>Array.isArray(records)?records:records&&typeof records==="object"?Object.entries(records).flatMap(([studentName,entries])=>Array.isArray(entries)?entries.map(entry=>({studentName,...entry})):[]):[];

export function civilDay(value){
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [year,month,day]=value.split("-").map(Number),ordinal=Date.UTC(year,month-1,day)/DAY_MS,date=new Date(ordinal*DAY_MS);
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?{value,year,month,day,ordinal}:null;
}
const dayFromOrdinal=ordinal=>new Date(ordinal*DAY_MS).toISOString().slice(0,10);
export function civilWeekIdentity(value){const date=typeof value==="string"?civilDay(value):value;if(!date)return null;const weekday=new Date(date.ordinal*DAY_MS).getUTCDay(),monday=date.ordinal-((weekday+6)%7);return dayFromOrdinal(monday);}
const completionDate=record=>typeof record?.date==="string"?civilDay(record.date)?.value:typeof record?.completedAt==="string"?civilDay(record.completedAt.slice(0,10))?.value:null;
const isFrozen=(date,freeze)=>date.month===12&&Number.isInteger(freeze.freezeFromDay)&&Number.isInteger(freeze.freezeThroughDay)&&date.day>=freeze.freezeFromDay&&date.day<=freeze.freezeThroughDay;

function normalizeRecords(records,activation,evaluation,freeze){
  const diagnostics=[],eligible=[];
  const sorted=flattenRecords(records).map(record=>({record,key:JSON.stringify(record??null)})).sort((left,right)=>left.key.localeCompare(right.key));
  const seen=new Set();
  for(const {record} of sorted){
    const recordId=typeof record?.id==="string"&&record.id.trim()?record.id.trim():null;
    if(!recordId){diagnostics.push(diagnostic("identity_missing"));continue;}
    if(seen.has(recordId)){diagnostics.push(diagnostic("duplicate",{recordId}));continue;}seen.add(recordId);
    const practitionerId=typeof record.studentId==="string"&&record.studentId.trim()?record.studentId.trim():typeof record.studentName==="string"&&record.studentName.trim()?record.studentName.trim():null;
    if(!practitionerId){diagnostics.push(diagnostic("practitioner_identity_missing",{recordId}));continue;}
    if(record.completed===false||(record.status&&record.status!=="completed")||typeof record.completedAt!=="string"||!Number.isFinite(Date.parse(record.completedAt))){diagnostics.push(diagnostic("workout_not_completed",{recordId}));continue;}
    const date=civilDay(completionDate(record));if(!date){diagnostics.push(diagnostic("completion_date_invalid",{recordId}));continue;}
    if(date.ordinal<activation.ordinal){diagnostics.push(diagnostic("before_activation",{recordId}));continue;}
    if(date.ordinal>evaluation.ordinal){diagnostics.push(diagnostic("after_evaluation_date",{recordId}));continue;}
    if(isFrozen(date,freeze)){diagnostics.push(diagnostic("during_december_freeze",{recordId}));continue;}
    eligible.push({...record,id:recordId,practitionerId,completionDate:date.value,weekId:civilWeekIdentity(date)});
  }
  eligible.sort((left,right)=>left.id.localeCompare(right.id));diagnostics.sort((left,right)=>JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return{eligible,diagnostics};
}

function weekRange(activation,evaluation,freeze){
  const first=civilDay(civilWeekIdentity(activation)),last=civilDay(civilWeekIdentity(evaluation)),weeks=[];
  for(let monday=first.ordinal;monday<=last.ordinal;monday+=7){
    const activeDays=[];for(let offset=0;offset<7;offset+=1){const date=civilDay(dayFromOrdinal(monday+offset));if(date.ordinal>=activation.ordinal&&!isFrozen(date,freeze))activeDays.push(date);}
    const elapsed=activeDays.filter(date=>date.ordinal<=evaluation.ordinal),future=activeDays.filter(date=>date.ordinal>evaluation.ordinal);
    weeks.push({id:dayFromOrdinal(monday),startDate:dayFromOrdinal(monday),endDate:dayFromOrdinal(monday+6),activeDates:activeDays.map(date=>date.value),elapsedActiveDates:elapsed.map(date=>date.value),neutral:activeDays.length===0,closed:future.length===0});
  }
  return weeks;
}

function definitionState(definition){return definition?.ruleKey==="weekly_streak"?CONSECUTIVE_WEEKS_EVALUATION_STATES.evaluated:CONSECUTIVE_WEEKS_EVALUATION_STATES.ignoredByOtherEvaluator;}
function achievementResult(definition,currentStreak,bestStreak){return{achievementId:definition.id,currentStreak,bestStreak,unit:definition.storageUnit,state:CONSECUTIVE_WEEKS_EVALUATION_STATES.evaluated,...milestoneProgress(definition,currentStreak)};}

export function evaluateConsecutiveWeeks({catalog,records=[],evaluationDate}={}){
  if(!catalog?.evaluatorActivationDate)return{state:CONSECUTIVE_WEEKS_EVALUATION_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],definitions:(catalog?.definitions||[]).map(item=>({achievementId:item.id,state:CONSECUTIVE_WEEKS_EVALUATION_STATES.disabled})),diagnostics:[]};
  const activation=civilDay(catalog.evaluatorActivationDate);if(!activation)return{state:CONSECUTIVE_WEEKS_EVALUATION_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("activation_date_invalid")]};
  const evaluation=civilDay(evaluationDate);if(!evaluation||evaluation.ordinal<activation.ordinal)return{state:CONSECUTIVE_WEEKS_EVALUATION_STATES.disabled,activationDate:activation.value,evaluationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("evaluation_date_invalid")]};
  const definitions=Array.isArray(catalog.definitions)?catalog.definitions:[],definition=definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks&&item.ruleKey==="weekly_streak");
  const freeze={freezeFromDay:definition?.ruleConfig?.decemberFreeze?.freezeFromDay,freezeThroughDay:definition?.ruleConfig?.decemberFreeze?.freezeThroughDay};
  const normalized=normalizeRecords(records,activation,evaluation,freeze),weeks=weekRange(activation,evaluation,freeze),byPractitioner=new Map(),minimumCompletedWorkouts=definition?.ruleConfig?.minimumCompletedWorkouts;
  for(const record of normalized.eligible){if(!byPractitioner.has(record.practitionerId))byPractitioner.set(record.practitionerId,new Map());const counts=byPractitioner.get(record.practitionerId);counts.set(record.weekId,(counts.get(record.weekId)||0)+1);}
  const practitioners=[...byPractitioner.entries()].sort(([left],[right])=>left.localeCompare(right)).map(([practitionerId,weekCounts])=>{
    let currentStreak=0,bestStreak=0,currentStreakWeekIds=[],bestStreakWeekIds=[],lastBreakWeekId=null;const diagnostics=[];
    for(const week of weeks){
      if(week.neutral)continue;
      if((weekCounts.get(week.id)||0)>=minimumCompletedWorkouts){currentStreak+=1;currentStreakWeekIds.push(week.id);if(currentStreak>bestStreak){bestStreak=currentStreak;bestStreakWeekIds=[...currentStreakWeekIds];}continue;}
      if(week.closed&&currentStreak>0){diagnostics.push(diagnostic("inactive_week_break",{weekId:week.id}));lastBreakWeekId=week.id;currentStreak=0;currentStreakWeekIds=[];}
    }
    return{practitionerId,currentStreak,bestStreak,currentStreakWeekIds,bestStreakWeekIds,lastBreakWeekId,achievement:definition?achievementResult(definition,currentStreak,bestStreak):null,diagnostics};
  });
  return{state:CONSECUTIVE_WEEKS_EVALUATION_STATES.evaluated,activationDate:activation.value,evaluationDate:evaluation.value,weeks,practitioners,definitions:definitions.map(item=>({achievementId:item.id,state:definitionState(item)})),diagnostics:normalized.diagnostics};
}
