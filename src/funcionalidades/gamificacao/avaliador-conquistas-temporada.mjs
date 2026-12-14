import { MODELO_TEMPORADA_IDS, createEdicaoTemporada } from "./catalogo-conquistas.mjs";
import { civilDay } from "./avaliador-semanas-consecutivas.mjs";

export const SAZONAL_EVALUATION_STATES=Object.freeze({evaluated:"evaluated",disabled:"disabled",ignoredByOtherEvaluator:"ignored_by_other_evaluator"});
export const EDICAO_TEMPORADA_STATES=Object.freeze({upcoming:"upcoming",inProgress:"in_progress",completed:"completed",notCompleted:"not_completed",ineligibleActivationBoundary:"ineligible_activation_boundary"});
const TEMPORADA_IDS=Object.freeze([MODELO_TEMPORADA_IDS.summer,MODELO_TEMPORADA_IDS.autumn,MODELO_TEMPORADA_IDS.winter,MODELO_TEMPORADA_IDS.spring]);
const diagnostic=(code,context={})=>({code,...context});
const flatten=registros=>Array.isArray(registros)?registros:registros&&typeof registros==="object"?Object.entries(registros).flatMap(([studentName,items])=>Array.isArray(items)?items.map(item=>({studentName,...item})):[]):[];
const pad=value=>String(value).padStart(2,"0");
const dateValue=(year,month,day)=>`${year}-${pad(month)}-${pad(day)}`;
const lastDay=(year,month)=>new Date(Date.UTC(year,month,0)).getUTCDate();
const percentage=(part,total)=>Math.max(0,Math.min(100,total?part/total*100:0));
const conclusaoDate=registro=>typeof registro?.date==="string"?civilDay(registro.date):typeof registro?.completedAt==="string"?civilDay(registro.completedAt.slice(0,10)):null;

function normalize(registros,ativacao,evaluation,summerConfig){
  const diagnostics=[],eligible=[],seen=new Set(),sorted=flatten(registros).map(registro=>({record: registro,key:JSON.stringify(registro??null)})).sort((a,b)=>a.key.localeCompare(b.key));
  for(const {record: registro} of sorted){
    const registroId=typeof registro?.id==="string"&&registro.id.trim()?registro.id.trim():null;if(!registroId){diagnostics.push(diagnostic("identity_missing"));continue;}
    if(seen.has(registroId)){diagnostics.push(diagnostic("duplicate",{recordId: registroId}));continue;}seen.add(registroId);
    const practitionerId=typeof registro.studentId==="string"&&registro.studentId.trim()?registro.studentId.trim():typeof registro.studentName==="string"&&registro.studentName.trim()?registro.studentName.trim():null;if(!practitionerId){diagnostics.push(diagnostic("practitioner_identity_missing",{recordId: registroId}));continue;}
    if(registro.completed===false||(registro.status&&registro.status!=="completed")||typeof registro.completedAt!=="string"||!Number.isFinite(Date.parse(registro.completedAt))){diagnostics.push(diagnostic("workout_not_completed",{recordId: registroId}));continue;}
    const date=conclusaoDate(registro);if(!date){diagnostics.push(diagnostic("completion_date_invalid",{recordId: registroId}));continue;}
    if(date.ordinal<ativacao.ordinal){diagnostics.push(diagnostic("before_activation",{recordId: registroId}));continue;}if(date.ordinal>evaluation.ordinal){diagnostics.push(diagnostic("after_evaluation_date",{recordId: registroId}));continue;}
    const freeze=summerConfig?.decemberFreeze;if(date.month===12&&date.day>=freeze?.fromDay&&date.day<=freeze?.throughDay){diagnostics.push(diagnostic("during_december_freeze",{recordId: registroId}));continue;}
    eligible.push({id:registroId,practitionerId,date});
  }
  diagnostics.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));return{eligible,diagnostics};
}

function edicaoPeriod(edicao){const first=edicao.months[0],last=edicao.months.at(-1);return{startDate:dateValue(first.year,first.month,1),endDate:dateValue(last.year,last.month,lastDay(last.year,last.month))};}
function monthRequirement(modelo,month){return month.month===12?modelo.seasonal.decemberMinimumCompletedWorkouts:modelo.seasonal.minimumCompletedWorkoutsPerMonth;}
function evaluateEdicao(modelo,year,counts,ativacao,evaluation){
  const edicao=createEdicaoTemporada(modelo.id,year),period=edicaoPeriod(edicao),start=civilDay(period.startDate),end=civilDay(period.endDate);
  const firstMonth=edicao.months[0],ativacaoWindowEnd=civilDay(dateValue(firstMonth.year,firstMonth.month,firstMonth.month===12?modelo.seasonal.decemberEligibleThroughDay:lastDay(firstMonth.year,firstMonth.month)));
  const months=edicao.months.map(month=>{const key=`${month.year}-${pad(month.month)}`,eligibleTreinoCount=counts.get(key)||0,requiredTreinoCount=monthRequirement(modelo,month),completed=eligibleTreinoCount>=requiredTreinoCount;return{...month,id:key,eligibleWorkoutCount: eligibleTreinoCount,requiredWorkoutCount: requiredTreinoCount,completed};});
  const completedMonths=months.filter(item=>item.completed).map(item=>item.id),remainingMonths=months.filter(item=>!item.completed).map(item=>item.id);let state;
  if(ativacao.ordinal>ativacaoWindowEnd.ordinal)state=EDICAO_TEMPORADA_STATES.ineligibleActivationBoundary;else if(evaluation.ordinal<start.ordinal)state=EDICAO_TEMPORADA_STATES.upcoming;else if(evaluation.ordinal<=end.ordinal)state=EDICAO_TEMPORADA_STATES.inProgress;else state=remainingMonths.length?EDICAO_TEMPORADA_STATES.notCompleted:EDICAO_TEMPORADA_STATES.completed;
  const diagnostics=[];if(state===EDICAO_TEMPORADA_STATES.ineligibleActivationBoundary)diagnostics.push(diagnostic("activation_boundary_incomplete",{editionId:edicao.id}));if(state===EDICAO_TEMPORADA_STATES.inProgress||state===EDICAO_TEMPORADA_STATES.upcoming)diagnostics.push(diagnostic("season_period_incomplete",{editionId:edicao.id}));if(state===EDICAO_TEMPORADA_STATES.notCompleted)for(const monthId of remainingMonths)diagnostics.push(diagnostic("month_requirement_not_met",{editionId:edicao.id,monthId}));
  return{definitionId:modelo.id,editionId:edicao.id,season:modelo.name,year,startDate:period.startDate,endDate:period.endDate,activationWindowEnd:ativacaoWindowEnd.value,state,months,completedMonths,remainingMonths,progressPercentage:percentage(completedMonths.length,months.length),mathematicallyCompleted:state===EDICAO_TEMPORADA_STATES.completed,diagnostics};
}
function edicaoAnual(modelo,year,temporadas){
  const edicaoId=`${modelo.id}:${year}`,requiredEdicaoIds=modelo.seasonal.requires.map(id=>`${id}:${year}`),required=requiredEdicaoIds.map(id=>temporadas.find(item=>item.editionId===id)),completedTemporadaIds=required.filter(item=>item?.mathematicallyCompleted).map(item=>item.editionId),remainingTemporadaIds=requiredEdicaoIds.filter(id=>!completedTemporadaIds.includes(id));let state;
  if(required.some(item=>!item||item.state===EDICAO_TEMPORADA_STATES.ineligibleActivationBoundary))state=EDICAO_TEMPORADA_STATES.ineligibleActivationBoundary;else if(required.every(item=>item.state===EDICAO_TEMPORADA_STATES.upcoming))state=EDICAO_TEMPORADA_STATES.upcoming;else if(required.some(item=>item.state===EDICAO_TEMPORADA_STATES.upcoming||item.state===EDICAO_TEMPORADA_STATES.inProgress))state=EDICAO_TEMPORADA_STATES.inProgress;else state=remainingTemporadaIds.length?EDICAO_TEMPORADA_STATES.notCompleted:EDICAO_TEMPORADA_STATES.completed;
  return{definitionId:modelo.id,editionId: edicaoId,year,requiredEditionIds: requiredEdicaoIds,completedSeasonIds: completedTemporadaIds,remainingSeasonIds: remainingTemporadaIds,progressPercentage:percentage(completedTemporadaIds.length,requiredEdicaoIds.length),state,mathematicallyCompleted:state===EDICAO_TEMPORADA_STATES.completed,diagnostics:required.some(item=>!item)?[diagnostic("season_dependency_missing",{editionId: edicaoId})]:[]};
}
const definitionState=definition=>definition.ruleKey==="southern_season_active_months"||definition.ruleKey==="annual_four_seasons"?SAZONAL_EVALUATION_STATES.evaluated:SAZONAL_EVALUATION_STATES.ignoredByOtherEvaluator;

export function evaluateConquistasSazonais({catalog: catalogo,records: registros=[],evaluationDate}={}){
  const definitions=Array.isArray(catalogo?.definitions)?catalogo.definitions:[];
  if(!catalogo?.evaluatorActivationDate)return{state:SAZONAL_EVALUATION_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],definitions:definitions.map(item=>({achievementId:item.id,state:SAZONAL_EVALUATION_STATES.disabled})),diagnostics:[]};
  const ativacao=civilDay(catalogo.evaluatorActivationDate);if(!ativacao)return{state:SAZONAL_EVALUATION_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("activation_date_invalid")]};
  const evaluation=civilDay(evaluationDate);if(!evaluation||evaluation.ordinal<ativacao.ordinal)return{state:SAZONAL_EVALUATION_STATES.disabled,activationDate:ativacao.value,evaluationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("evaluation_date_invalid")]};
  const modelos=TEMPORADA_IDS.map(id=>definitions.find(item=>item.id===id&&item.ruleKey==="southern_season_active_months")).filter(Boolean),modeloAnual=definitions.find(item=>item.id===MODELO_TEMPORADA_IDS.fourSeasons&&item.ruleKey==="annual_four_seasons"),summer=modelos.find(item=>item.id===MODELO_TEMPORADA_IDS.summer),normalized=normalize(registros,ativacao,evaluation,summer?.seasonal),byAluno=new Map();
  for(const registro of normalized.eligible){if(!byAluno.has(registro.practitionerId))byAluno.set(registro.practitionerId,new Map());const counts=byAluno.get(registro.practitionerId),key=`${registro.date.year}-${pad(registro.date.month)}`;counts.set(key,(counts.get(key)||0)+1);}
  const alunos=[...byAluno.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([practitionerId,counts])=>{const temporadas=[];for(let year=ativacao.year;year<=evaluation.year+1;year+=1)for(const modelo of modelos){const item=evaluateEdicao(modelo,year,counts,ativacao,evaluation);if(civilDay(item.startDate).ordinal<=evaluation.ordinal||item.year===evaluation.year)temporadas.push(item);}const edicoesAnuais=modeloAnual?[...new Set(temporadas.map(item=>item.year))].map(year=>edicaoAnual(modeloAnual,year,temporadas)):[];return{practitionerId,seasons: temporadas,annualEditions: edicoesAnuais,diagnostics:temporadas.flatMap(item=>item.diagnostics)};});
  return{state:SAZONAL_EVALUATION_STATES.evaluated,activationDate:ativacao.value,evaluationDate:evaluation.value,practitioners: alunos,definitions:definitions.map(item=>({achievementId:item.id,state:definitionState(item)})),diagnostics:normalized.diagnostics};
}
