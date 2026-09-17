const completedStatuses=new Set(["completed","complete","concluido","concluida"]);
const normalize=value=>String(value??"").trim();
const identityName=value=>normalize(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const civil=value=>{const match=typeof value==="string"&&value.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!match)return false;const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]),date=new Date(Date.UTC(year,month-1,day));return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day;};
export function parseObjectiveLoad(input){
  if(typeof input!=="string"&&typeof input!=="number")return{valid:false,reason:"missing",raw:input};
  const raw=String(input).trim();if(!raw)return{valid:false,reason:"missing",raw};
  if(/^[+-]?(?:nan|infinity)$/i.test(raw))return{valid:false,reason:"non-finite",raw};
  const match=raw.match(/^([+-]?\d[\d.,]*)\s*([^\d\s].*)?$/u);if(!match)return{valid:false,reason:"invalid",raw};
  const numeric=match[1],unsigned=numeric.replace(/^[+-]/,""),normalized=/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(unsigned)?numeric.replaceAll(".","").replace(",","."):/^\d+(?:[.,]\d+)?$/.test(unsigned)?numeric.replace(",","."):null;
  if(normalized===null)return{valid:false,reason:"invalid",raw};const value=Number(normalized);if(!Number.isFinite(value))return{valid:false,reason:"non-finite",raw};if(value<0)return{valid:false,reason:"negative",raw};
  const unit=normalize(match[2]).replace(/\s+/g," ").toLocaleLowerCase("pt-BR");return{valid:true,value,unit,unitLabel:normalize(match[2]),raw};
}
export function exerciseIdentity(exercise){
  if(normalize(exercise?.catalogExerciseId))return{key:`catalog:${normalize(exercise.catalogExerciseId)}`,kind:"catalog",traceable:true};
  if(normalize(exercise?.exerciseId))return{key:`exercise:${normalize(exercise.exerciseId)}`,kind:"exercise",traceable:true};
  if(normalize(exercise?.id))return{key:`snapshot:${normalize(exercise.id)}`,kind:"snapshot",traceable:true};
  const historicalName=identityName(exercise?.name);return historicalName?{key:`legacy-name:${historicalName}`,kind:"legacy-name",traceable:true}:{key:"untraceable",kind:"none",traceable:false};
}
function completed(record){if(!record||typeof record!=="object"||typeof record.completedAt!=="string"||!Number.isFinite(Date.parse(record.completedAt)))return false;return !record.status||completedStatuses.has(identityName(record.status));}
function currentNames(catalog=[]){const names=new Map();for(const exercise of catalog){if(exercise?.id)names.set(`catalog:${exercise.id}`,exercise.name);if(exercise?.catalogExerciseId)names.set(`catalog:${exercise.catalogExerciseId}`,exercise.name);if(exercise?.exerciseId)names.set(`exercise:${exercise.exerciseId}`,exercise.name);}return names;}
export function buildLoadHistory(records,{exerciseCatalog=[]}={}){
  const names=currentNames(exerciseCatalog),groups=new Map(),issues=[];
  for(const record of Array.isArray(records)?records:[]){if(!completed(record))continue;const recordDate=typeof record.date==="string"?record.date:record.completedAt.slice(0,10),dateValid=civil(recordDate);
    for(const block of Array.isArray(record.blocks)?record.blocks:[])for(const exercise of Array.isArray(block.exercises)?block.exercises:[]){const identity=exerciseIdentity(exercise),parsed=parseObjectiveLoad(exercise.load),origin={recordId:normalize(record.id)||null,workoutName:normalize(record.workoutName)||"Treino histórico",blockName:normalize(block.name)||"Bloco histórico",exerciseName:normalize(exercise.name)||"Exercício histórico"};
      if(!identity.traceable||!parsed.valid||!dateValid){issues.push({...origin,identityKey:identity.key,reason:!identity.traceable?"untraceable-exercise":!dateValid?"invalid-date":parsed.reason,rawLoad:parsed.raw});continue;}
      const prescribedRange=exercise.rangeMin!=null&&exercise.rangeMax!=null?`${exercise.rangeMin}–${exercise.rangeMax}`:null;
      const item={identityKey:identity.key,date:recordDate,completedAt:record.completedAt,time:new Date(record.completedAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}),value:parsed.value,unit:parsed.unit,unitLabel:parsed.unitLabel,rawLoad:parsed.raw,recordId:origin.recordId,workoutName:origin.workoutName,blockName:origin.blockName,rounds:Number.isFinite(Number(block.rounds))?Number(block.rounds):null,repetitions:normalize(exercise.repetitions)||null,seconds:exercise.prescriptionUnit==="s"?(exercise.exactValue??prescribedRange):null,meters:exercise.prescriptionUnit==="m"?(exercise.exactValue??prescribedRange):null,laterality:exercise.laterality==="unilateral"?"Unilateral":exercise.laterality==="bilateral"?"Bilateral":null};
      if(!groups.has(identity.key))groups.set(identity.key,{key:identity.key,name:names.get(identity.key)||origin.exerciseName,historicalNames:new Set(),units:new Map(),identityKind:identity.kind});const group=groups.get(identity.key);group.historicalNames.add(origin.exerciseName);if(!group.units.has(parsed.unit))group.units.set(parsed.unit,[]);group.units.get(parsed.unit).push(item);
    }
  }
  const exercises=[...groups.values()].map(group=>({key:group.key,name:group.name,historicalNames:[...group.historicalNames],identityKind:group.identityKind,units:[...group.units.entries()].map(([unit,entries])=>{const points=[...entries].sort((a,b)=>a.completedAt.localeCompare(b.completedAt)||String(a.recordId).localeCompare(String(b.recordId))),latest=points.at(-1),maximum=Math.max(...points.map(item=>item.value)),maximumPoint=[...points].reverse().find(item=>item.value===maximum);return{unit,unitLabel:points.find(item=>item.unitLabel)?.unitLabel||"sem unidade",points,records:[...points].reverse(),latest,maximum,maximumPoint,count:points.length};}).sort((a,b)=>a.unit.localeCompare(b.unit,"pt-BR"))})).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})||a.key.localeCompare(b.key));
  return{exercises,issues,empty:exercises.length===0};
}
