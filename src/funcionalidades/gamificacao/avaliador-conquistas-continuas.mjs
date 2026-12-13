import { CONQUISTA_DEFINITION_IDS } from "./catalogo-conquistas.mjs";
import { splitCargaExercicio } from "../exercicios/carga-exercicio.mjs";
import { FAMILIA_CONQUISTA_IDS } from "../exercicios/biblioteca-exercicios.mjs";

export const CONTINUOUS_EVALUATION_STATES = Object.freeze({ evaluated:"evaluated", awaitingDataSource:"awaiting_data_source", ignoredByOtherEvaluator:"ignored_by_other_evaluator", disabled:"disabled" });
const MEASURE_BY_UNIT = Object.freeze({ rep:"repetitions", s:"time", m:"distance" });
const OTHER_EVALUATOR_RULES = new Set(["weekly_streak","southern_season_active_months","annual_four_seasons"]);
const VALID_FAMILIA_EXERCICIO_IDS=new Set(Object.values(FAMILIA_CONQUISTA_IDS));
const diagnostic = (code, context={}) => ({ code, ...context });
const finiteNumber = value => { if(value===null||value===undefined||value==="")return null;const number=typeof value==="number"?value:Number(String(value).trim().replace(",","."));return Number.isFinite(number)?number:null; };
const positiveInteger = value => { const number=finiteNumber(value);return Number.isInteger(number)&&number>0?number:null; };
const nonNegativeCarga = value => { if(value==="—"||value==="-")return{value:0,valid:true};const parts=splitCargaExercicio(typeof value==="string"?value:String(value??""));const number=finiteNumber(parts.editable?parts.number:value);return number===null||number<0?{value:0,valid:false}:{value:number,valid:true}; };
const validDatePart = value => typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:null;
const conclusaoDate = registro => validDatePart(registro?.date)||(typeof registro?.completedAt==="string"?validDatePart(registro.completedAt.slice(0,10)):null);
const flattenRegistros = registros => Array.isArray(registros)?registros:registros&&typeof registros==="object"?Object.entries(registros).flatMap(([studentName,entries])=>Array.isArray(entries)?entries.map(entry=>({studentName,...entry})):[]):[];

export function prescritoValue(exercicio){
  if(!exercicio||typeof exercicio!=="object")return null;
  if(exercicio.prescriptionMode==="range"){const minimum=positiveInteger(exercicio.rangeMin),maximum=positiveInteger(exercicio.rangeMax);return minimum!==null&&maximum!==null&&minimum<=maximum?Math.floor((minimum+maximum)/2):null;}
  return positiveInteger(exercicio.exactValue);
}

function expandedRoundOccurrence(bloco,exercicio){return bloco?.roundsExpanded===true||bloco?.exerciseOccurrencesExpanded===true||positiveInteger(exercicio?.roundIndex)!==null||positiveInteger(exercicio?.roundNumber)!==null;}
export function projectCompletedExercicioVolume({block: bloco,exercise: exercicio}={}){
  const value=prescritoValue(exercicio);if(value===null)return{valid:false,multiplier:0,valuePerRound:null,amount:0,representation:"invalid",diagnostic:"prescription_invalid"};
  if(exercicio?.completed===false||bloco?.completed===false)return{valid:true,multiplier:0,valuePerRound:value,amount:0,representation:"incomplete",diagnostic:"exercise_not_completed"};
  const expanded=expandedRoundOccurrence(bloco,exercicio),voltasMissing=bloco?.rounds===undefined||bloco?.rounds===null||bloco?.rounds==="";
  let prescrito=expanded?1:voltasMissing?1:positiveInteger(bloco?.rounds);
  if(prescrito===null)return{valid:false,multiplier:0,valuePerRound:value,amount:0,representation:"invalid",diagnostic:"rounds_invalid"};
  let multiplier=prescrito;
  if(Array.isArray(exercicio?.completedSets))multiplier=exercicio.completedSets.slice(0,prescrito).filter(entry=>entry===true||entry?.completed===true).length;
  else if(Number.isInteger(exercicio?.completedSeries))multiplier=Math.min(prescrito,Math.max(0,exercicio.completedSeries));
  return{valid:true,multiplier,valuePerRound:value,amount:multiplier*value,representation:expanded?"expanded_per_round":voltasMissing?"legacy_single_round":"canonical_block_rounds",diagnostic:multiplier===0?"exercise_not_completed":voltasMissing?"rounds_missing_fallback":null};
}
export function resolveFamiliasConquistaExercicio(exercicio,catalogoExercicios=[]){const catalogo=new Map((Array.isArray(catalogoExercicios)?catalogoExercicios:[]).filter(item=>item&&typeof item.id==="string").map(item=>[item.id,item])),stableIds=[exercicio?.catalogExerciseId,exercicio?.exerciseId,exercicio?.id].filter(value=>typeof value==="string"&&value),exercicioCatalogo=stableIds.map(id=>catalogo.get(id)).find(Boolean),snapshotFamilias=Array.isArray(exercicio?.achievementFamilyIds)?exercicio.achievementFamilyIds:typeof exercicio?.achievementFamilyId==="string"?[exercicio.achievementFamilyId]:[],familiasCatalogo=Array.isArray(exercicioCatalogo?.achievementFamilyIds)?exercicioCatalogo.achievementFamilyIds:typeof exercicioCatalogo?.achievementFamilyId==="string"?[exercicioCatalogo.achievementFamilyId]:[],familias=[...new Set((snapshotFamilias.length?snapshotFamilias:familiasCatalogo).filter(id=>VALID_FAMILIA_EXERCICIO_IDS.has(id)))];return{families: familias,catalogExercise: exercicioCatalogo,source:snapshotFamilias.length?"snapshot":exercicioCatalogo?"catalog":"unresolved"};}
const emptyTotals=()=>({completed_workouts:0,active_months:0,coffee_workouts:0,tea_workouts:0,family_tonnage:{},family_repetitions:{},family_distance:{},family_isometry:{}});
function addFamilia(total,metric,familiaId,value){const next=total[metric][familiaId]||0;total[metric][familiaId]=Number.isFinite(next+value)?next+value:next;}

export function normalizeEligibleRegistrosTreino(registros,ativacaoDate){
  const diagnostics=[],eligible=[],seen=new Set();
  for(const registro of flattenRegistros(registros)){
    const registroId=typeof registro?.id==="string"&&registro.id.trim()?registro.id.trim():null;if(!registroId){diagnostics.push(diagnostic("identity_missing"));continue;}
    if(seen.has(registroId)){diagnostics.push(diagnostic("duplicate",{recordId: registroId}));continue;}seen.add(registroId);
    const practitionerId=typeof registro.studentId==="string"&&registro.studentId.trim()?registro.studentId.trim():typeof registro.studentName==="string"&&registro.studentName.trim()?registro.studentName.trim():null;
    if(!practitionerId){diagnostics.push(diagnostic("practitioner_identity_missing",{recordId: registroId}));continue;}
    if(registro.completed===false||(registro.status&&registro.status!=="completed")||typeof registro.completedAt!=="string"||!Number.isFinite(Date.parse(registro.completedAt))){diagnostics.push(diagnostic("workout_not_completed",{recordId: registroId}));continue;}
    const date=conclusaoDate(registro);if(!date){diagnostics.push(diagnostic("completion_date_invalid",{recordId: registroId}));continue;}
    if(date<ativacaoDate){diagnostics.push(diagnostic("before_activation",{recordId: registroId}));continue;}
    eligible.push({...registro,id:registroId,practitionerId,completionDate:date});
  }
  eligible.sort((left,right)=>left.id.localeCompare(right.id));return{eligible,diagnostics};
}

export function treinoContribution(registro,catalogoExercicios=[]){
  const totals=emptyTotals();totals.completed_workouts=1;totals.coffee_workouts=registro?.hadCoffee===true?1:0;totals.tea_workouts=registro?.hadTea===true?1:0;const diagnostics=[];
  const catalogo=new Map((Array.isArray(catalogoExercicios)?catalogoExercicios:[]).filter(Boolean).map(exercicio=>[exercicio.id,exercicio]));
  if(!Array.isArray(registro?.blocks)){diagnostics.push(diagnostic("history_snapshot_missing",{recordId:registro?.id}));return{totals,diagnostics};}if(registro.blocks.length===0)diagnostics.push(diagnostic("snapshot_without_blocks",{recordId:registro?.id}));
  for(const bloco of registro.blocks){if(!Array.isArray(bloco?.exercises)||bloco.exercises.length===0){diagnostics.push(diagnostic("block_without_exercises",{recordId:registro?.id,blockId:bloco?.id}));continue;}for(const exercicio of bloco.exercises){
    const context={recordId:registro.id,blockId:bloco?.id,exerciseId:exercicio?.catalogExerciseId||exercicio?.id},projection=projectCompletedExercicioVolume({block: bloco,exercise: exercicio});
    if(typeof exercicio?.catalogExerciseId!=="string"&&typeof exercicio?.exerciseId!=="string"&&typeof exercicio?.id!=="string"){diagnostics.push(diagnostic("exercise_identity_missing",context));continue;}
    if(projection.diagnostic)diagnostics.push(diagnostic(projection.diagnostic,context));if(!projection.valid||projection.multiplier===0)continue;
    const resolved=resolveFamiliasConquistaExercicio(exercicio,[...catalogo.values()]),exercicioCatalogo=resolved.catalogExercise,familias=resolved.families;
    if(!familias.length){diagnostics.push(diagnostic(catalogo.size===0?"exercise_catalog_unavailable":"exercise_without_relevant_family",context));continue;}
    const expectedMeasure=MEASURE_BY_UNIT[exercicio.prescriptionUnit],measure=exercicio?.measureType||exercicioCatalogo?.measureType||expectedMeasure;if(!measure||measure!==expectedMeasure){diagnostics.push(diagnostic("measure_incompatible",context));continue;}
    const amount=projection.amount;for(const familiaId of familias){if(measure==="repetitions")addFamilia(totals,"family_repetitions",familiaId,amount);if(measure==="distance")addFamilia(totals,"family_distance",familiaId,amount);if(measure==="time")addFamilia(totals,"family_isometry",familiaId,amount);}
    const tonnageFamilias=familias.filter(familiaId=>familiaId===FAMILIA_CONQUISTA_IDS.squat||familiaId===FAMILIA_CONQUISTA_IDS.deadlift);
    if(measure==="repetitions"&&tonnageFamilias.length){const load=nonNegativeCarga(exercicio.load);if(!load.valid)diagnostics.push(diagnostic("load_invalid",context));for(const familiaId of tonnageFamilias)addFamilia(totals,"family_tonnage",familiaId,amount*load.value);}
  }}
  return{totals,diagnostics};
}
function mergeTotals(target,source){target.completed_workouts+=source.completed_workouts;target.coffee_workouts+=source.coffee_workouts;target.tea_workouts+=source.tea_workouts;for(const metric of ["family_tonnage","family_repetitions","family_distance","family_isometry"])for(const [familiaId,value]of Object.entries(source[metric]))addFamilia(target,metric,familiaId,value);}

export function marcoProgress(definition,total){
  const marcos=[...(definition.milestones||[])].sort((left,right)=>left.value-right.value),reached=marcos.filter(item=>total>=item.value),highestReachedMarco=reached.at(-1)||null,nextMarco=marcos.find(item=>total<item.value)||null;
  const floor=highestReachedMarco?.value||0,span=nextMarco?nextMarco.value-floor:0,progressPercentage=nextMarco?Math.max(0,Math.min(100,span>0?((total-floor)/span)*100:100)):100;
  return{reachedMilestoneIds:reached.map(item=>item.id),highestReachedMilestone: highestReachedMarco,nextMilestone: nextMarco,remaining:nextMarco?Math.max(0,nextMarco.value-total):0,progressPercentage};
}
function totalForDefinition(totals,definition){if(["completed_workouts","active_months","coffee_workouts","tea_workouts"].includes(definition.metricKey))return totals[definition.metricKey];return totals[definition.metricKey]?.[definition.familyId]||0;}
function resultForDefinition(definition,totals){
  if(definition.type!=="continuous"||OTHER_EVALUATOR_RULES.has(definition.ruleKey))return{achievementId:definition.id,total:0,unit:definition.storageUnit,state:CONTINUOUS_EVALUATION_STATES.ignoredByOtherEvaluator,reachedMilestoneIds:[],highestReachedMilestone:null,nextMilestone:null,remaining:0,progressPercentage:0};
  const total=totalForDefinition(totals,definition);return{achievementId:definition.id,total,unit:definition.storageUnit,state:CONTINUOUS_EVALUATION_STATES.evaluated,...marcoProgress(definition,total)};
}

export function evaluateContinuousConquistas({catalog: catalogo,records: registros=[],exerciseCatalog: catalogoExercicios=[]}={}){
  if(!catalogo?.evaluatorActivationDate)return{state:CONTINUOUS_EVALUATION_STATES.disabled,activationDate:null,practitioners:[],definitions:(catalogo?.definitions||[]).map(definition=>({achievementId:definition.id,state:CONTINUOUS_EVALUATION_STATES.disabled})),diagnostics:[]};
  const ativacaoDate=validDatePart(catalogo.evaluatorActivationDate);if(!ativacaoDate)return{state:CONTINUOUS_EVALUATION_STATES.disabled,activationDate:null,practitioners:[],definitions:[],diagnostics:[diagnostic("activation_date_invalid")]};
  const normalized=normalizeEligibleRegistrosTreino(registros,ativacaoDate),byAluno=new Map();
  for(const registro of normalized.eligible){if(!byAluno.has(registro.practitionerId))byAluno.set(registro.practitionerId,{totals:emptyTotals(),diagnostics:[],monthCounts:new Map(),recordIds:[]});const aggregate=byAluno.get(registro.practitionerId),contribution=treinoContribution(registro,catalogoExercicios);mergeTotals(aggregate.totals,contribution.totals);aggregate.diagnostics.push(...contribution.diagnostics);const month=registro.completionDate.slice(0,7);aggregate.monthCounts.set(month,(aggregate.monthCounts.get(month)||0)+1);aggregate.recordIds.push(registro.id);}
  const definitions=Array.isArray(catalogo.definitions)?catalogo.definitions:[];
  const alunos=[...byAluno.entries()].sort(([left],[right])=>left.localeCompare(right)).map(([practitionerId,aggregate])=>{const activeMonthsDefinition=definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.activeMonths),minimum=positiveInteger(activeMonthsDefinition?.ruleConfig?.minimumCompletedWorkouts)||4;aggregate.totals.active_months=[...aggregate.monthCounts.values()].filter(count=>count>=minimum).length;return{practitionerId,recordIds:aggregate.recordIds.sort(),totals:aggregate.totals,achievements:definitions.map(definition=>resultForDefinition(definition,aggregate.totals)),diagnostics:aggregate.diagnostics};});
  return{state:CONTINUOUS_EVALUATION_STATES.evaluated,activationDate: ativacaoDate,practitioners: alunos,definitions:definitions.map(definition=>({achievementId:definition.id,state:resultForDefinition(definition,emptyTotals()).state})),diagnostics:normalized.diagnostics};
}
