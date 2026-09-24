import { SEASON_TEMPLATE_IDS, createSeasonEdition } from "./achievement-catalog.mjs";
import { civilDay } from "./consecutive-weeks-evaluator.mjs";

export const SEASONAL_EVALUATION_STATES=Object.freeze({evaluated:"evaluated",disabled:"disabled",ignoredByOtherEvaluator:"ignored_by_other_evaluator"});
export const SEASON_EDITION_STATES=Object.freeze({upcoming:"upcoming",inProgress:"in_progress",completed:"completed",notCompleted:"not_completed",ineligibleActivationBoundary:"ineligible_activation_boundary"});
const SEASON_IDS=Object.freeze([SEASON_TEMPLATE_IDS.summer,SEASON_TEMPLATE_IDS.autumn,SEASON_TEMPLATE_IDS.winter,SEASON_TEMPLATE_IDS.spring]);
const diagnostic=(code,context={})=>({code,...context});
const flatten=records=>Array.isArray(records)?records:records&&typeof records==="object"?Object.entries(records).flatMap(([studentName,items])=>Array.isArray(items)?items.map(item=>({studentName,...item})):[]):[];
const pad=value=>String(value).padStart(2,"0");
const dateValue=(year,month,day)=>`${year}-${pad(month)}-${pad(day)}`;
const lastDay=(year,month)=>new Date(Date.UTC(year,month,0)).getUTCDate();
const percentage=(part,total)=>Math.max(0,Math.min(100,total?part/total*100:0));
const completionDate=record=>typeof record?.date==="string"?civilDay(record.date):typeof record?.completedAt==="string"?civilDay(record.completedAt.slice(0,10)):null;

function normalize(records,activation,evaluation,summerConfig){
  const diagnostics=[],eligible=[],seen=new Set(),sorted=flatten(records).map(record=>({record,key:JSON.stringify(record??null)})).sort((a,b)=>a.key.localeCompare(b.key));
  for(const {record} of sorted){
    const recordId=typeof record?.id==="string"&&record.id.trim()?record.id.trim():null;if(!recordId){diagnostics.push(diagnostic("identity_missing"));continue;}
    if(seen.has(recordId)){diagnostics.push(diagnostic("duplicate",{recordId}));continue;}seen.add(recordId);
    const practitionerId=typeof record.studentId==="string"&&record.studentId.trim()?record.studentId.trim():typeof record.studentName==="string"&&record.studentName.trim()?record.studentName.trim():null;if(!practitionerId){diagnostics.push(diagnostic("practitioner_identity_missing",{recordId}));continue;}
    if(record.completed===false||(record.status&&record.status!=="completed")||typeof record.completedAt!=="string"||!Number.isFinite(Date.parse(record.completedAt))){diagnostics.push(diagnostic("workout_not_completed",{recordId}));continue;}
    const date=completionDate(record);if(!date){diagnostics.push(diagnostic("completion_date_invalid",{recordId}));continue;}
    if(date.ordinal<activation.ordinal){diagnostics.push(diagnostic("before_activation",{recordId}));continue;}if(date.ordinal>evaluation.ordinal){diagnostics.push(diagnostic("after_evaluation_date",{recordId}));continue;}
    const freeze=summerConfig?.decemberFreeze;if(date.month===12&&date.day>=freeze?.fromDay&&date.day<=freeze?.throughDay){diagnostics.push(diagnostic("during_december_freeze",{recordId}));continue;}
    eligible.push({id:recordId,practitionerId,date});
  }
  diagnostics.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));return{eligible,diagnostics};
}

function editionPeriod(edition){const first=edition.months[0],last=edition.months.at(-1);return{startDate:dateValue(first.year,first.month,1),endDate:dateValue(last.year,last.month,lastDay(last.year,last.month))};}
function monthRequirement(template,month){return month.month===12?template.seasonal.decemberMinimumCompletedWorkouts:template.seasonal.minimumCompletedWorkoutsPerMonth;}
function evaluateEdition(template,year,counts,activation,evaluation){
  const edition=createSeasonEdition(template.id,year),period=editionPeriod(edition),start=civilDay(period.startDate),end=civilDay(period.endDate);
  const firstMonth=edition.months[0],activationWindowEnd=civilDay(dateValue(firstMonth.year,firstMonth.month,firstMonth.month===12?template.seasonal.decemberEligibleThroughDay:lastDay(firstMonth.year,firstMonth.month)));
  const months=edition.months.map(month=>{const key=`${month.year}-${pad(month.month)}`,eligibleWorkoutCount=counts.get(key)||0,requiredWorkoutCount=monthRequirement(template,month),completed=eligibleWorkoutCount>=requiredWorkoutCount;return{...month,id:key,eligibleWorkoutCount,requiredWorkoutCount,completed};});
  const completedMonths=months.filter(item=>item.completed).map(item=>item.id),remainingMonths=months.filter(item=>!item.completed).map(item=>item.id);let state;
  if(activation.ordinal>activationWindowEnd.ordinal)state=SEASON_EDITION_STATES.ineligibleActivationBoundary;else if(evaluation.ordinal<start.ordinal)state=SEASON_EDITION_STATES.upcoming;else if(evaluation.ordinal<=end.ordinal)state=SEASON_EDITION_STATES.inProgress;else state=remainingMonths.length?SEASON_EDITION_STATES.notCompleted:SEASON_EDITION_STATES.completed;
  const diagnostics=[];if(state===SEASON_EDITION_STATES.ineligibleActivationBoundary)diagnostics.push(diagnostic("activation_boundary_incomplete",{editionId:edition.id}));if(state===SEASON_EDITION_STATES.inProgress||state===SEASON_EDITION_STATES.upcoming)diagnostics.push(diagnostic("season_period_incomplete",{editionId:edition.id}));if(state===SEASON_EDITION_STATES.notCompleted)for(const monthId of remainingMonths)diagnostics.push(diagnostic("month_requirement_not_met",{editionId:edition.id,monthId}));
  return{definitionId:template.id,editionId:edition.id,season:template.name,year,startDate:period.startDate,endDate:period.endDate,activationWindowEnd:activationWindowEnd.value,state,months,completedMonths,remainingMonths,progressPercentage:percentage(completedMonths.length,months.length),mathematicallyCompleted:state===SEASON_EDITION_STATES.completed,diagnostics};
}
function annualEdition(template,year,seasons){
  const editionId=`${template.id}:${year}`,requiredEditionIds=template.seasonal.requires.map(id=>`${id}:${year}`),required=requiredEditionIds.map(id=>seasons.find(item=>item.editionId===id)),completedSeasonIds=required.filter(item=>item?.mathematicallyCompleted).map(item=>item.editionId),remainingSeasonIds=requiredEditionIds.filter(id=>!completedSeasonIds.includes(id));let state;
  if(required.some(item=>!item||item.state===SEASON_EDITION_STATES.ineligibleActivationBoundary))state=SEASON_EDITION_STATES.ineligibleActivationBoundary;else if(required.every(item=>item.state===SEASON_EDITION_STATES.upcoming))state=SEASON_EDITION_STATES.upcoming;else if(required.some(item=>item.state===SEASON_EDITION_STATES.upcoming||item.state===SEASON_EDITION_STATES.inProgress))state=SEASON_EDITION_STATES.inProgress;else state=remainingSeasonIds.length?SEASON_EDITION_STATES.notCompleted:SEASON_EDITION_STATES.completed;
  return{definitionId:template.id,editionId,year,requiredEditionIds,completedSeasonIds,remainingSeasonIds,progressPercentage:percentage(completedSeasonIds.length,requiredEditionIds.length),state,mathematicallyCompleted:state===SEASON_EDITION_STATES.completed,diagnostics:required.some(item=>!item)?[diagnostic("season_dependency_missing",{editionId})]:[]};
}
const definitionState=definition=>definition.ruleKey==="southern_season_active_months"||definition.ruleKey==="annual_four_seasons"?SEASONAL_EVALUATION_STATES.evaluated:SEASONAL_EVALUATION_STATES.ignoredByOtherEvaluator;

export function evaluateSeasonalAchievements({catalog,records=[],evaluationDate}={}){
  const definitions=Array.isArray(catalog?.definitions)?catalog.definitions:[];
  if(!catalog?.evaluatorActivationDate)return{state:SEASONAL_EVALUATION_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],definitions:definitions.map(item=>({achievementId:item.id,state:SEASONAL_EVALUATION_STATES.disabled})),diagnostics:[]};
  const activation=civilDay(catalog.evaluatorActivationDate);if(!activation)return{state:SEASONAL_EVALUATION_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("activation_date_invalid")]};
  const evaluation=civilDay(evaluationDate);if(!evaluation||evaluation.ordinal<activation.ordinal)return{state:SEASONAL_EVALUATION_STATES.disabled,activationDate:activation.value,evaluationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("evaluation_date_invalid")]};
  const templates=SEASON_IDS.map(id=>definitions.find(item=>item.id===id&&item.ruleKey==="southern_season_active_months")).filter(Boolean),annualTemplate=definitions.find(item=>item.id===SEASON_TEMPLATE_IDS.fourSeasons&&item.ruleKey==="annual_four_seasons"),summer=templates.find(item=>item.id===SEASON_TEMPLATE_IDS.summer),normalized=normalize(records,activation,evaluation,summer?.seasonal),byPractitioner=new Map();
  for(const record of normalized.eligible){if(!byPractitioner.has(record.practitionerId))byPractitioner.set(record.practitionerId,new Map());const counts=byPractitioner.get(record.practitionerId),key=`${record.date.year}-${pad(record.date.month)}`;counts.set(key,(counts.get(key)||0)+1);}
  const practitioners=[...byPractitioner.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([practitionerId,counts])=>{const seasons=[];for(let year=activation.year;year<=evaluation.year+1;year+=1)for(const template of templates){const item=evaluateEdition(template,year,counts,activation,evaluation);if(civilDay(item.startDate).ordinal<=evaluation.ordinal||item.year===evaluation.year)seasons.push(item);}const annualEditions=annualTemplate?[...new Set(seasons.map(item=>item.year))].map(year=>annualEdition(annualTemplate,year,seasons)):[];return{practitionerId,seasons,annualEditions,diagnostics:seasons.flatMap(item=>item.diagnostics)};});
  return{state:SEASONAL_EVALUATION_STATES.evaluated,activationDate:activation.value,evaluationDate:evaluation.value,practitioners,definitions:definitions.map(item=>({achievementId:item.id,state:definitionState(item)})),diagnostics:normalized.diagnostics};
}
