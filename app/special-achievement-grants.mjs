import {
  canManageConquistasEspeciais,
  createIndexedDbConquistaEspecialBackend,
  validateRegistroConquistaEspecial,
} from "./special-achievements.mjs";
import { hasStableAlunoId,isEligiblePerfilConquista } from "./achievement-profile-access.mjs";
import { TEST_PERFIL_IDS } from "./test-scenarios.mjs";

export const CONCESSAO_CONQUISTA_ESPECIAL_SCHEMA_VERSION=1;
export const CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT="terra:conquistas-especiais-concessoes-alteradas";
export const CONQUISTA_ESPECIAL_CONTROLLED_PERFIS=Object.freeze([
  Object.freeze({id:TEST_PERFIL_IDS.initial,label:"Teste Inicial"}),
  Object.freeze({id:TEST_PERFIL_IDS.advanced,label:"Teste Avançado"}),
]);

const validTimestamp=value=>typeof value==="string"&&!Number.isNaN(Date.parse(value));
export const concessaoEspecialCivilDate=value=>{
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [year,month,day]=value.split("-").map(Number),date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?value:null;
};
export const formatConcessaoEspecialCivilDate=value=>{const valid=concessaoEspecialCivilDate(value);return valid?valid.split("-").reverse().join("/"):null;};
export const currentConcessaoEspecialCivilDate=(date=new Date())=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
export const concessaoConquistaEspecialId=(conquistaId,practitionerId)=>`special-grant:${encodeURIComponent(conquistaId)}:${practitionerId}`;
export const isEligiblePerfilConcessaoConquistaEspecial=profile=>isEligiblePerfilConquista(profile)&&profile.active===true&&profile.quarantined!==true;
export const authorizedPerfisConcessaoEspeciais=perfis=>(Array.isArray(perfis)?perfis:[]).filter(isEligiblePerfilConcessaoConquistaEspecial).map(profile=>({
  id:profile.id,
  name:profile.name,
  role:"practitioner",
  active:profile.active,
  quarantined:profile.quarantined,
  ...(profile.isTestData===undefined?{}:{isTestData:profile.isTestData}),
})).sort((left,right)=>Number(right.isTestData===true)-Number(left.isTestData===true)||left.name.localeCompare(right.name,"pt-BR",{sensitivity:"base"})||left.id.localeCompare(right.id));

export function validateConcessaoConquistaEspecial(registro) {
  const errors=[];
  if(registro?.schemaVersion!==CONCESSAO_CONQUISTA_ESPECIAL_SCHEMA_VERSION)errors.push("schema.unsupported");
  if(typeof registro?.achievementId!=="string"||!registro.achievementId.startsWith("special-achievement:"))errors.push("achievement.invalid");
  if(!hasStableAlunoId({id:registro?.practitionerId}))errors.push("practitioner.invalid");
  if(registro?.id!==concessaoConquistaEspecialId(registro?.achievementId,registro?.practitionerId))errors.push("id.invalid");
  if(!["active","revoked"].includes(registro?.status))errors.push("status.invalid");
  if(!concessaoEspecialCivilDate(registro?.grantedCivilDate))errors.push("date.invalid");
  if(!validTimestamp(registro?.firstGrantedAt)||!validTimestamp(registro?.updatedAt))errors.push("timestamp.invalid");
  if(registro?.status==="revoked"&&!validTimestamp(registro?.revokedAt))errors.push("revoked-at.invalid");
  if(registro?.status==="active"&&registro?.revokedAt!==null)errors.push("revoked-at.active");
  if(!Number.isInteger(registro?.regrantCount)||registro.regrantCount<0)errors.push("regrant.invalid");
  if(!Array.isArray(registro?.revocationHistory))errors.push("history.invalid");
  return errors;
}

const targetConcessao=(concessoes,conquistaId,practitionerId)=>concessoes.find(item=>item?.id===concessaoConquistaEspecialId(conquistaId,practitionerId));
const validateDate=(value,today)=>concessaoEspecialCivilDate(value)&&concessaoEspecialCivilDate(today)&&value<=today;

export function prepareConcessaoConquistaEspecialBatch({access,definitions=[],grants: concessoes=[],profiles: perfis=[],achievementId: conquistaId,practitionerIds: alunoIds=[],grantedCivilDate: concedidoCivilDate,today=currentConcessaoEspecialCivilDate(),confirmed=false,now=()=>new Date().toISOString()}={}) {
  if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};
  if(!confirmed)return{applied:false,reason:"confirmation-required"};
  const definition=definitions.find(item=>item?.id===conquistaId);
  if(!definition)return{applied:false,reason:"definition-not-found"};
  if(validateRegistroConquistaEspecial(definition).length)return{applied:false,reason:"definition-incompatible"};
  if(definition.status!=="active")return{applied:false,reason:"definition-archived"};
  const allowed=new Set(authorizedPerfisConcessaoEspeciais(perfis).map(item=>item.id)),selected=[...new Set(alunoIds)];
  if(!selected.length||selected.some(id=>!allowed.has(id)))return{applied:false,reason:"practitioner-forbidden"};
  if(!validateDate(concedidoCivilDate,today))return{applied:false,reason:"date-invalid"};
  const timestamp=now();if(!validTimestamp(timestamp))return{applied:false,reason:"timestamp-invalid"};
  const concessaoPuts=[],idempotent=[];
  for(const practitionerId of selected){
    const existing=targetConcessao(concessoes,conquistaId,practitionerId);
    if(existing&&validateConcessaoConquistaEspecial(existing).length)return{applied:false,reason:"grant-incompatible"};
    if(existing?.status==="active"){idempotent.push(existing.id);continue;}
    if(existing){concessaoPuts.push({...existing,status:"active",grantedCivilDate: concedidoCivilDate,updatedAt:timestamp,revokedAt:null,regrantCount:existing.regrantCount+1,revocationHistory:[...existing.revocationHistory,{revokedAt:existing.revokedAt,regrantedAt:timestamp}]});continue;}
    concessaoPuts.push({schemaVersion:CONCESSAO_CONQUISTA_ESPECIAL_SCHEMA_VERSION,id:concessaoConquistaEspecialId(conquistaId,practitionerId),achievementId: conquistaId,practitionerId,status:"active",grantedCivilDate: concedidoCivilDate,firstGrantedAt:timestamp,updatedAt:timestamp,revokedAt:null,regrantCount:0,revocationHistory:[]});
  }
  if(!concessaoPuts.length)return{applied:false,reason:"unchanged",idempotent};
  return{applied:true,definitionPut:definition.everGranted?null:{...definition,everGranted:true,updatedAt:timestamp},grantPuts: concessaoPuts,result:{applied:true,created:concessaoPuts.length,idempotent}};
}

export function prepareConcessaoConquistaEspecialDateCorrection({access,grant: concessao,grantedCivilDate: concedidoCivilDate,today=currentConcessaoEspecialCivilDate(),confirmed=false,now=()=>new Date().toISOString()}={}) {
  if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};
  if(!confirmed)return{applied:false,reason:"confirmation-required"};
  if(validateConcessaoConquistaEspecial(concessao).length)return{applied:false,reason:"grant-incompatible"};
  if(concessao.status!=="active")return{applied:false,reason:"grant-revoked"};
  if(!validateDate(concedidoCivilDate,today))return{applied:false,reason:"date-invalid"};
  if(concessao.grantedCivilDate===concedidoCivilDate)return{applied:false,reason:"unchanged"};
  const timestamp=now();if(!validTimestamp(timestamp))return{applied:false,reason:"timestamp-invalid"};
  return{applied:true,grantPut:{...concessao,grantedCivilDate: concedidoCivilDate,updatedAt:timestamp}};
}

export function prepareConcessaoConquistaEspecialRevocation({access,grant: concessao,confirmed=false,now=()=>new Date().toISOString()}={}) {
  if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};
  if(!confirmed)return{applied:false,reason:"confirmation-required"};
  if(validateConcessaoConquistaEspecial(concessao).length)return{applied:false,reason:"grant-incompatible"};
  if(concessao.status==="revoked")return{applied:false,reason:"unchanged"};
  const timestamp=now();if(!validTimestamp(timestamp))return{applied:false,reason:"timestamp-invalid"};return{applied:true,grantPut:{...concessao,status:"revoked",updatedAt:timestamp,revokedAt:timestamp}};
}

export function projectConquistasEspeciaisForPerfil({profile,definitions=[],grants: concessoes=[]}={}) {
  if(!isEligiblePerfilConcessaoConquistaEspecial(profile))return[];
  const byId=new Map(definitions.filter(item=>validateRegistroConquistaEspecial(item).length===0).map(item=>[item.id,item]));
  return concessoes.filter(item=>validateConcessaoConquistaEspecial(item).length===0&&item.status==="active"&&item.practitionerId===profile.id).flatMap(concessao=>{const definition=byId.get(concessao.achievementId);return definition?[{id:concessao.id,practitionerId:concessao.practitionerId,achievementId:definition.id,name:definition.name,edition:definition.edition,description:definition.description,grantedCivilDate:concessao.grantedCivilDate,grantedCivilDateLabel:formatConcessaoEspecialCivilDate(concessao.grantedCivilDate),imageBlob:definition.imageBlob,imageSha256:definition.imageSha256,status:definition.status}]:[];}).sort((left,right)=>right.grantedCivilDate.localeCompare(left.grantedCivilDate)||left.id.localeCompare(right.id));
}

export function createConcessaoConquistaEspecialRepository({backend=createIndexedDbConquistaEspecialBackend()}={}) {
  const listManagement=async({access,profiles: perfis}={})=>{if(!canManageConquistasEspeciais(access))return{authorized:false,profiles:[],definitions:[],grants:[],incompatible:[]};const state=await backend.readState(),controlled=authorizedPerfisConcessaoEspeciais(perfis),controlledIds=new Set(controlled.map(item=>item.id)),definitions=[],concessoes=[],incompatible=[];for(const item of state.definitions)(validateRegistroConquistaEspecial(item).length?incompatible:definitions).push(item);for(const item of state.grants){if(validateConcessaoConquistaEspecial(item).length)incompatible.push(item);else if(controlledIds.has(item.practitionerId))concessoes.push(item);}return{authorized:true,profiles:controlled,definitions,grants: concessoes,incompatible};};
  const forPerfil=async({profile}={})=>{if(!isEligiblePerfilConcessaoConquistaEspecial(profile))return{authorized:false,items:[]};const state=await backend.readState();return{authorized:true,items:projectConquistasEspeciaisForPerfil({profile,...state})};};
  const notificacaoSourcesForPerfil=async({profile}={})=>{if(!isEligiblePerfilConcessaoConquistaEspecial(profile))return{authorized:false,definitions:[],grants:[]};const state=await backend.readState();return{authorized:true,definitions:state.definitions.filter(item=>validateRegistroConquistaEspecial(item).length===0),grants:state.grants.filter(item=>validateConcessaoConquistaEspecial(item).length===0&&item.practitionerId===profile.id)};};
  const concessaoBatch=async options=>{if(!canManageConquistasEspeciais(options?.access))return{applied:false,reason:"forbidden"};if(!options?.confirmed)return{applied:false,reason:"confirmation-required"};return backend.mutateState(state=>{const prepared=prepareConcessaoConquistaEspecialBatch({...options,...state});return prepared.applied?{definitionPut:prepared.definitionPut,grantPuts:prepared.grantPuts,result:prepared.result}:{result:prepared};});};
  const correctDate=async options=>{if(!canManageConquistasEspeciais(options?.access))return{applied:false,reason:"forbidden"};if(!options?.confirmed)return{applied:false,reason:"confirmation-required"};return backend.mutateState(state=>{const concessao=state.grants.find(item=>item?.id===options.grantId),definition=state.definitions.find(item=>item?.id===concessao?.achievementId);if(!definition||validateRegistroConquistaEspecial(definition).length)return{result:{applied:false,reason:"definition-incompatible"}};const prepared=prepareConcessaoConquistaEspecialDateCorrection({...options,grant: concessao});return prepared.applied?{grantPuts:[prepared.grantPut],result:{applied:true}}:{result:prepared};});};
  const revoke=async options=>{if(!canManageConquistasEspeciais(options?.access))return{applied:false,reason:"forbidden"};if(!options?.confirmed)return{applied:false,reason:"confirmation-required"};return backend.mutateState(state=>{const concessao=state.grants.find(item=>item?.id===options.grantId),definition=state.definitions.find(item=>item?.id===concessao?.achievementId);if(!definition||validateRegistroConquistaEspecial(definition).length)return{result:{applied:false,reason:"definition-incompatible"}};const prepared=prepareConcessaoConquistaEspecialRevocation({...options,grant: concessao});return prepared.applied?{grantPuts:[prepared.grantPut],result:{applied:true}}:{result:prepared};});};
  return{listManagement,forProfile: forPerfil,notificationSourcesForProfile: notificacaoSourcesForPerfil,grantBatch: concessaoBatch,correctDate,revoke};
}
