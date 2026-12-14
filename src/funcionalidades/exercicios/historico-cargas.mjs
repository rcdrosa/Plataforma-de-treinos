const completedStatuses=new Set(["completed","complete","concluido","concluida"]);
const normalize=value=>String(value??"").trim();
const identityName=value=>normalize(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const civil=value=>{const match=typeof value==="string"&&value.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!match)return false;const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]),date=new Date(Date.UTC(year,month-1,day));return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;};
export function parseObjectiveCarga(input){
  if(typeof input!=="string"&&typeof input!=="number")return{valid:false,reason:"missing",raw:input};
  const raw=String(input).trim();if(!raw)return{valid:false,reason:"missing",raw};
  if(/^[+-]?(?:nan|infinity)$/i.test(raw))return{valid:false,reason:"non-finite",raw};
  const match=raw.match(/^([+-]?\d[\d.,]*)\s*([^\d\s].*)?$/u);if(!match)return{valid:false,reason:"invalid",raw};
  const numeric=match[1],unsigned=numeric.replace(/^[+-]/,""),normalized=/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(unsigned)?numeric.replaceAll(".","").replace(",","."):/^\d+(?:[.,]\d+)?$/.test(unsigned)?numeric.replace(",","."):null;
  if(normalized===null)return{valid:false,reason:"invalid",raw};const value=Number(normalized);if(!Number.isFinite(value))return{valid:false,reason:"non-finite",raw};if(value<0)return{valid:false,reason:"negative",raw};
  const unit=normalize(match[2]).replace(/\s+/g," ").toLocaleLowerCase("pt-BR");return{valid:true,value,unit,unitLabel:normalize(match[2]),raw};
}
export function exercicioIdentity(exercicio){
  if(normalize(exercicio?.catalogExerciseId))return{key:`catalog:${normalize(exercicio.catalogExerciseId)}`,kind:"catalog",traceable:true};
  if(normalize(exercicio?.exerciseId))return{key:`exercise:${normalize(exercicio.exerciseId)}`,kind:"exercise",traceable:true};
  if(normalize(exercicio?.id))return{key:`snapshot:${normalize(exercicio.id)}`,kind:"snapshot",traceable:true};
  const historicalName=identityName(exercicio?.name);return historicalName?{key:`legacy-name:${historicalName}`,kind:"legacy-name",traceable:true}:{key:"untraceable",kind:"none",traceable:false};
}
function completed(registro){if(!registro||typeof registro!=="object"||typeof registro.completedAt!=="string"||!Number.isFinite(Date.parse(registro.completedAt)))return false;return !registro.status||completedStatuses.has(identityName(registro.status));}
function currentNames(catalogo=[]){const names=new Map();for(const exercicio of catalogo){if(exercicio?.id)names.set(`catalog:${exercicio.id}`,exercicio.name);if(exercicio?.catalogExerciseId)names.set(`catalog:${exercicio.catalogExerciseId}`,exercicio.name);if(exercicio?.exerciseId)names.set(`exercise:${exercicio.exerciseId}`,exercicio.name);}return names;}
export function buildHistoricoCargas(registros,{exerciseCatalog: catalogoExercicios=[]}={}){
  const names=currentNames(catalogoExercicios),groups=new Map(),issues=[];
  for(const registro of Array.isArray(registros)?registros:[]){if(!completed(registro))continue;const registroDate=typeof registro.date==="string"?registro.date:registro.completedAt.slice(0,10),dateValid=civil(registroDate);
    for(const bloco of Array.isArray(registro.blocks)?registro.blocks:[])for(const exercicio of Array.isArray(bloco.exercises)?bloco.exercises:[]){const identity=exercicioIdentity(exercicio),parsed=parseObjectiveCarga(exercicio.load),origin={recordId:normalize(registro.id)||null,workoutName:normalize(registro.workoutName)||"Treino histórico",blockName:normalize(bloco.name)||"Bloco histórico",exerciseName:normalize(exercicio.name)||"Exercício histórico"};
      if(!identity.traceable||!parsed.valid||!dateValid){issues.push({...origin,identityKey:identity.key,reason:!identity.traceable?"untraceable-exercise":!dateValid?"invalid-date":parsed.reason,rawLoad:parsed.raw});continue;}
      const prescritoRange=exercicio.rangeMin!=null&&exercicio.rangeMax!=null?`${exercicio.rangeMin}–${exercicio.rangeMax}`:null;
      const item={identityKey:identity.key,date:registroDate,completedAt:registro.completedAt,time:new Date(registro.completedAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}),value:parsed.value,unit:parsed.unit,unitLabel:parsed.unitLabel,rawLoad:parsed.raw,recordId:origin.recordId,workoutName:origin.workoutName,blockName:origin.blockName,rounds:Number.isFinite(Number(bloco.rounds))?Number(bloco.rounds):null,repetitions:normalize(exercicio.repetitions)||null,seconds:exercicio.prescriptionUnit==="s"?(exercicio.exactValue??prescritoRange):null,meters:exercicio.prescriptionUnit==="m"?(exercicio.exactValue??prescritoRange):null,laterality:exercicio.laterality==="unilateral"?"Unilateral":exercicio.laterality==="bilateral"?"Bilateral":null};
      if(!groups.has(identity.key))groups.set(identity.key,{key:identity.key,name:names.get(identity.key)||origin.exerciseName,historicalNames:new Set(),units:new Map(),identityKind:identity.kind});const group=groups.get(identity.key);group.historicalNames.add(origin.exerciseName);if(!group.units.has(parsed.unit))group.units.set(parsed.unit,[]);group.units.get(parsed.unit).push(item);
    }
  }
  const exercicios=[...groups.values()].map(group=>({key:group.key,name:group.name,historicalNames:[...group.historicalNames],identityKind:group.identityKind,units:[...group.units.entries()].map(([unit,entries])=>{const points=[...entries].sort((a,b)=>a.completedAt.localeCompare(b.completedAt)||String(a.recordId).localeCompare(String(b.recordId))),latest=points.at(-1),maximum=Math.max(...points.map(item=>item.value)),maximumPoint=[...points].reverse().find(item=>item.value===maximum);return{unit,unitLabel:points.find(item=>item.unitLabel)?.unitLabel||"sem unidade",points,records:[...points].reverse(),latest,maximum,maximumPoint,count:points.length};}).sort((a,b)=>a.unit.localeCompare(b.unit,"pt-BR"))})).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})||a.key.localeCompare(b.key));
  return{exercises: exercicios,issues,empty:exercicios.length===0};
}
