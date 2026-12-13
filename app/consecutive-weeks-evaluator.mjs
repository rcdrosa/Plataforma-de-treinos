import { CONQUISTA_DEFINITION_IDS } from "./achievement-catalog.mjs";
import { marcoProgress } from "./continuous-achievement-evaluator.mjs";

export const CONSECUTIVE_WEEKS_EVALUATION_STATES = Object.freeze({ evaluated:"evaluated", disabled:"disabled", ignoredByOtherEvaluator:"ignored_by_other_evaluator" });
const DAY_MS=86400000;
const diagnostic=(code,context={})=>({code,...context});
const flattenRegistros=registros=>Array.isArray(registros)?registros:registros&&typeof registros==="object"?Object.entries(registros).flatMap(([studentName,entries])=>Array.isArray(entries)?entries.map(entry=>({studentName,...entry})):[]):[];

export function civilDay(value){
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [year,month,day]=value.split("-").map(Number),ordinal=Date.UTC(year,month-1,day)/DAY_MS,date=new Date(ordinal*DAY_MS);
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?{value,year,month,day,ordinal}:null;
}
const dayFromOrdinal=ordinal=>new Date(ordinal*DAY_MS).toISOString().slice(0,10);
export function civilWeekIdentity(value){const date=typeof value==="string"?civilDay(value):value;if(!date)return null;const weekday=new Date(date.ordinal*DAY_MS).getUTCDay(),monday=date.ordinal-((weekday+6)%7);return dayFromOrdinal(monday);}
const conclusaoDate=registro=>typeof registro?.date==="string"?civilDay(registro.date)?.value:typeof registro?.completedAt==="string"?civilDay(registro.completedAt.slice(0,10))?.value:null;
const isFrozen=(date,freeze)=>date.month===12&&Number.isInteger(freeze.freezeFromDay)&&Number.isInteger(freeze.freezeThroughDay)&&date.day>=freeze.freezeFromDay&&date.day<=freeze.freezeThroughDay;

function normalizeRegistros(registros,ativacao,evaluation,freeze){
  const diagnostics=[],eligible=[];
  const sorted=flattenRegistros(registros).map(registro=>({record: registro,key:JSON.stringify(registro??null)})).sort((left,right)=>left.key.localeCompare(right.key));
  const seen=new Set();
  for(const {record: registro} of sorted){
    const registroId=typeof registro?.id==="string"&&registro.id.trim()?registro.id.trim():null;
    if(!registroId){diagnostics.push(diagnostic("identity_missing"));continue;}
    if(seen.has(registroId)){diagnostics.push(diagnostic("duplicate",{recordId: registroId}));continue;}seen.add(registroId);
    const practitionerId=typeof registro.studentId==="string"&&registro.studentId.trim()?registro.studentId.trim():typeof registro.studentName==="string"&&registro.studentName.trim()?registro.studentName.trim():null;
    if(!practitionerId){diagnostics.push(diagnostic("practitioner_identity_missing",{recordId: registroId}));continue;}
    if(registro.completed===false||(registro.status&&registro.status!=="completed")||typeof registro.completedAt!=="string"||!Number.isFinite(Date.parse(registro.completedAt))){diagnostics.push(diagnostic("workout_not_completed",{recordId: registroId}));continue;}
    const date=civilDay(conclusaoDate(registro));if(!date){diagnostics.push(diagnostic("completion_date_invalid",{recordId: registroId}));continue;}
    if(date.ordinal<ativacao.ordinal){diagnostics.push(diagnostic("before_activation",{recordId: registroId}));continue;}
    if(date.ordinal>evaluation.ordinal){diagnostics.push(diagnostic("after_evaluation_date",{recordId: registroId}));continue;}
    if(isFrozen(date,freeze)){diagnostics.push(diagnostic("during_december_freeze",{recordId: registroId}));continue;}
    eligible.push({...registro,id:registroId,practitionerId,completionDate:date.value,weekId:civilWeekIdentity(date)});
  }
  eligible.sort((left,right)=>left.id.localeCompare(right.id));diagnostics.sort((left,right)=>JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return{eligible,diagnostics};
}

function weekRange(ativacao,evaluation,freeze){
  const first=civilDay(civilWeekIdentity(ativacao)),last=civilDay(civilWeekIdentity(evaluation)),weeks=[];
  for(let monday=first.ordinal;monday<=last.ordinal;monday+=7){
    const activeDays=[];for(let offset=0;offset<7;offset+=1){const date=civilDay(dayFromOrdinal(monday+offset));if(date.ordinal>=ativacao.ordinal&&!isFrozen(date,freeze))activeDays.push(date);}
    const elapsed=activeDays.filter(date=>date.ordinal<=evaluation.ordinal),future=activeDays.filter(date=>date.ordinal>evaluation.ordinal);
    weeks.push({id:dayFromOrdinal(monday),startDate:dayFromOrdinal(monday),endDate:dayFromOrdinal(monday+6),activeDates:activeDays.map(date=>date.value),elapsedActiveDates:elapsed.map(date=>date.value),neutral:activeDays.length===0,closed:future.length===0});
  }
  return weeks;
}

function definitionState(definition){return definition?.ruleKey==="weekly_streak"?CONSECUTIVE_WEEKS_EVALUATION_STATES.evaluated:CONSECUTIVE_WEEKS_EVALUATION_STATES.ignoredByOtherEvaluator;}
function conquistaResult(definition,currentStreak,bestStreak){return{achievementId:definition.id,currentStreak,bestStreak,unit:definition.storageUnit,state:CONSECUTIVE_WEEKS_EVALUATION_STATES.evaluated,...marcoProgress(definition,currentStreak)};}

export function evaluateConsecutiveWeeks({catalog: catalogo,records: registros=[],evaluationDate}={}){
  if(!catalogo?.evaluatorActivationDate)return{state:CONSECUTIVE_WEEKS_EVALUATION_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],definitions:(catalogo?.definitions||[]).map(item=>({achievementId:item.id,state:CONSECUTIVE_WEEKS_EVALUATION_STATES.disabled})),diagnostics:[]};
  const ativacao=civilDay(catalogo.evaluatorActivationDate);if(!ativacao)return{state:CONSECUTIVE_WEEKS_EVALUATION_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("activation_date_invalid")]};
  const evaluation=civilDay(evaluationDate);if(!evaluation||evaluation.ordinal<ativacao.ordinal)return{state:CONSECUTIVE_WEEKS_EVALUATION_STATES.disabled,activationDate:ativacao.value,evaluationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("evaluation_date_invalid")]};
  const definitions=Array.isArray(catalogo.definitions)?catalogo.definitions:[],definition=definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.consecutiveWeeks&&item.ruleKey==="weekly_streak");
  const freeze={freezeFromDay:definition?.ruleConfig?.decemberFreeze?.freezeFromDay,freezeThroughDay:definition?.ruleConfig?.decemberFreeze?.freezeThroughDay};
  const normalized=normalizeRegistros(registros,ativacao,evaluation,freeze),weeks=weekRange(ativacao,evaluation,freeze),byAluno=new Map(),minimumCompletedTreinos=definition?.ruleConfig?.minimumCompletedWorkouts;
  for(const registro of normalized.eligible){if(!byAluno.has(registro.practitionerId))byAluno.set(registro.practitionerId,new Map());const counts=byAluno.get(registro.practitionerId);counts.set(registro.weekId,(counts.get(registro.weekId)||0)+1);}
  const alunos=[...byAluno.entries()].sort(([left],[right])=>left.localeCompare(right)).map(([practitionerId,weekCounts])=>{
    let currentStreak=0,bestStreak=0,currentStreakWeekIds=[],bestStreakWeekIds=[],lastBreakWeekId=null;const diagnostics=[];
    for(const week of weeks){
      if(week.neutral)continue;
      if((weekCounts.get(week.id)||0)>=minimumCompletedTreinos){currentStreak+=1;currentStreakWeekIds.push(week.id);if(currentStreak>bestStreak){bestStreak=currentStreak;bestStreakWeekIds=[...currentStreakWeekIds];}continue;}
      if(week.closed&&currentStreak>0){diagnostics.push(diagnostic("inactive_week_break",{weekId:week.id}));lastBreakWeekId=week.id;currentStreak=0;currentStreakWeekIds=[];}
    }
    return{practitionerId,currentStreak,bestStreak,currentStreakWeekIds,bestStreakWeekIds,lastBreakWeekId,achievement:definition?conquistaResult(definition,currentStreak,bestStreak):null,diagnostics};
  });
  return{state:CONSECUTIVE_WEEKS_EVALUATION_STATES.evaluated,activationDate:ativacao.value,evaluationDate:evaluation.value,weeks,practitioners: alunos,definitions:definitions.map(item=>({achievementId:item.id,state:definitionState(item)})),diagnostics:normalized.diagnostics};
}
