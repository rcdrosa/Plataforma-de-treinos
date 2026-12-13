import {
  canManageSpecialAchievements,
  createIndexedDbSpecialAchievementBackend,
  validateSpecialAchievementRecord,
} from "./special-achievements.mjs";
import { hasStablePractitionerId,isEligibleAchievementProfile } from "./achievement-profile-access.mjs";
import { TEST_PROFILE_IDS } from "./test-scenarios.mjs";

export const SPECIAL_ACHIEVEMENT_GRANT_SCHEMA_VERSION=1;
export const SPECIAL_ACHIEVEMENT_GRANTS_CHANGED_EVENT="terra:conquistas-especiais-concessoes-alteradas";
export const SPECIAL_ACHIEVEMENT_CONTROLLED_PROFILES=Object.freeze([
  Object.freeze({id:TEST_PROFILE_IDS.initial,label:"Teste Inicial"}),
  Object.freeze({id:TEST_PROFILE_IDS.advanced,label:"Teste Avançado"}),
]);

const validTimestamp=value=>typeof value==="string"&&!Number.isNaN(Date.parse(value));
export const specialGrantCivilDate=value=>{
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [year,month,day]=value.split("-").map(Number),date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?value:null;
};
export const formatSpecialGrantCivilDate=value=>{const valid=specialGrantCivilDate(value);return valid?valid.split("-").reverse().join("/"):null;};
export const currentSpecialGrantCivilDate=(date=new Date())=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
export const specialAchievementGrantId=(achievementId,practitionerId)=>`special-grant:${encodeURIComponent(achievementId)}:${practitionerId}`;
export const isEligibleSpecialAchievementGrantProfile=profile=>isEligibleAchievementProfile(profile)&&profile.active===true&&profile.quarantined!==true;
export const authorizedSpecialGrantProfiles=profiles=>(Array.isArray(profiles)?profiles:[]).filter(isEligibleSpecialAchievementGrantProfile).map(profile=>({
  id:profile.id,
  name:profile.name,
  role:"practitioner",
  active:profile.active,
  quarantined:profile.quarantined,
  ...(profile.isTestData===undefined?{}:{isTestData:profile.isTestData}),
})).sort((left,right)=>Number(right.isTestData===true)-Number(left.isTestData===true)||left.name.localeCompare(right.name,"pt-BR",{sensitivity:"base"})||left.id.localeCompare(right.id));

export function validateSpecialAchievementGrant(record) {
  const errors=[];
  if(record?.schemaVersion!==SPECIAL_ACHIEVEMENT_GRANT_SCHEMA_VERSION)errors.push("schema.unsupported");
  if(typeof record?.achievementId!=="string"||!record.achievementId.startsWith("special-achievement:"))errors.push("achievement.invalid");
  if(!hasStablePractitionerId({id:record?.practitionerId}))errors.push("practitioner.invalid");
  if(record?.id!==specialAchievementGrantId(record?.achievementId,record?.practitionerId))errors.push("id.invalid");
  if(!["active","revoked"].includes(record?.status))errors.push("status.invalid");
  if(!specialGrantCivilDate(record?.grantedCivilDate))errors.push("date.invalid");
  if(!validTimestamp(record?.firstGrantedAt)||!validTimestamp(record?.updatedAt))errors.push("timestamp.invalid");
  if(record?.status==="revoked"&&!validTimestamp(record?.revokedAt))errors.push("revoked-at.invalid");
  if(record?.status==="active"&&record?.revokedAt!==null)errors.push("revoked-at.active");
  if(!Number.isInteger(record?.regrantCount)||record.regrantCount<0)errors.push("regrant.invalid");
  if(!Array.isArray(record?.revocationHistory))errors.push("history.invalid");
  return errors;
}

const targetGrant=(grants,achievementId,practitionerId)=>grants.find(item=>item?.id===specialAchievementGrantId(achievementId,practitionerId));
const validateDate=(value,today)=>specialGrantCivilDate(value)&&specialGrantCivilDate(today)&&value<=today;

export function prepareSpecialAchievementGrantBatch({access,definitions=[],grants=[],profiles=[],achievementId,practitionerIds=[],grantedCivilDate,today=currentSpecialGrantCivilDate(),confirmed=false,now=()=>new Date().toISOString()}={}) {
  if(!canManageSpecialAchievements(access))return{applied:false,reason:"forbidden"};
  if(!confirmed)return{applied:false,reason:"confirmation-required"};
  const definition=definitions.find(item=>item?.id===achievementId);
  if(!definition)return{applied:false,reason:"definition-not-found"};
  if(validateSpecialAchievementRecord(definition).length)return{applied:false,reason:"definition-incompatible"};
  if(definition.status!=="active")return{applied:false,reason:"definition-archived"};
  const allowed=new Set(authorizedSpecialGrantProfiles(profiles).map(item=>item.id)),selected=[...new Set(practitionerIds)];
  if(!selected.length||selected.some(id=>!allowed.has(id)))return{applied:false,reason:"practitioner-forbidden"};
  if(!validateDate(grantedCivilDate,today))return{applied:false,reason:"date-invalid"};
  const timestamp=now();if(!validTimestamp(timestamp))return{applied:false,reason:"timestamp-invalid"};
  const grantPuts=[],idempotent=[];
  for(const practitionerId of selected){
    const existing=targetGrant(grants,achievementId,practitionerId);
    if(existing&&validateSpecialAchievementGrant(existing).length)return{applied:false,reason:"grant-incompatible"};
    if(existing?.status==="active"){idempotent.push(existing.id);continue;}
    if(existing){grantPuts.push({...existing,status:"active",grantedCivilDate,updatedAt:timestamp,revokedAt:null,regrantCount:existing.regrantCount+1,revocationHistory:[...existing.revocationHistory,{revokedAt:existing.revokedAt,regrantedAt:timestamp}]});continue;}
    grantPuts.push({schemaVersion:SPECIAL_ACHIEVEMENT_GRANT_SCHEMA_VERSION,id:specialAchievementGrantId(achievementId,practitionerId),achievementId,practitionerId,status:"active",grantedCivilDate,firstGrantedAt:timestamp,updatedAt:timestamp,revokedAt:null,regrantCount:0,revocationHistory:[]});
  }
  if(!grantPuts.length)return{applied:false,reason:"unchanged",idempotent};
  return{applied:true,definitionPut:definition.everGranted?null:{...definition,everGranted:true,updatedAt:timestamp},grantPuts,result:{applied:true,created:grantPuts.length,idempotent}};
}

export function prepareSpecialAchievementGrantDateCorrection({access,grant,grantedCivilDate,today=currentSpecialGrantCivilDate(),confirmed=false,now=()=>new Date().toISOString()}={}) {
  if(!canManageSpecialAchievements(access))return{applied:false,reason:"forbidden"};
  if(!confirmed)return{applied:false,reason:"confirmation-required"};
  if(validateSpecialAchievementGrant(grant).length)return{applied:false,reason:"grant-incompatible"};
  if(grant.status!=="active")return{applied:false,reason:"grant-revoked"};
  if(!validateDate(grantedCivilDate,today))return{applied:false,reason:"date-invalid"};
  if(grant.grantedCivilDate===grantedCivilDate)return{applied:false,reason:"unchanged"};
  const timestamp=now();if(!validTimestamp(timestamp))return{applied:false,reason:"timestamp-invalid"};
  return{applied:true,grantPut:{...grant,grantedCivilDate,updatedAt:timestamp}};
}

export function prepareSpecialAchievementGrantRevocation({access,grant,confirmed=false,now=()=>new Date().toISOString()}={}) {
  if(!canManageSpecialAchievements(access))return{applied:false,reason:"forbidden"};
  if(!confirmed)return{applied:false,reason:"confirmation-required"};
  if(validateSpecialAchievementGrant(grant).length)return{applied:false,reason:"grant-incompatible"};
  if(grant.status==="revoked")return{applied:false,reason:"unchanged"};
  const timestamp=now();if(!validTimestamp(timestamp))return{applied:false,reason:"timestamp-invalid"};return{applied:true,grantPut:{...grant,status:"revoked",updatedAt:timestamp,revokedAt:timestamp}};
}

export function projectSpecialAchievementsForProfile({profile,definitions=[],grants=[]}={}) {
  if(!isEligibleSpecialAchievementGrantProfile(profile))return[];
  const byId=new Map(definitions.filter(item=>validateSpecialAchievementRecord(item).length===0).map(item=>[item.id,item]));
  return grants.filter(item=>validateSpecialAchievementGrant(item).length===0&&item.status==="active"&&item.practitionerId===profile.id).flatMap(grant=>{const definition=byId.get(grant.achievementId);return definition?[{id:grant.id,practitionerId:grant.practitionerId,achievementId:definition.id,name:definition.name,edition:definition.edition,description:definition.description,grantedCivilDate:grant.grantedCivilDate,grantedCivilDateLabel:formatSpecialGrantCivilDate(grant.grantedCivilDate),imageBlob:definition.imageBlob,imageSha256:definition.imageSha256,status:definition.status}]:[];}).sort((left,right)=>right.grantedCivilDate.localeCompare(left.grantedCivilDate)||left.id.localeCompare(right.id));
}

export function createSpecialAchievementGrantRepository({backend=createIndexedDbSpecialAchievementBackend()}={}) {
  const listManagement=async({access,profiles}={})=>{if(!canManageSpecialAchievements(access))return{authorized:false,profiles:[],definitions:[],grants:[],incompatible:[]};const state=await backend.readState(),controlled=authorizedSpecialGrantProfiles(profiles),controlledIds=new Set(controlled.map(item=>item.id)),definitions=[],grants=[],incompatible=[];for(const item of state.definitions)(validateSpecialAchievementRecord(item).length?incompatible:definitions).push(item);for(const item of state.grants){if(validateSpecialAchievementGrant(item).length)incompatible.push(item);else if(controlledIds.has(item.practitionerId))grants.push(item);}return{authorized:true,profiles:controlled,definitions,grants,incompatible};};
  const forProfile=async({profile}={})=>{if(!isEligibleSpecialAchievementGrantProfile(profile))return{authorized:false,items:[]};const state=await backend.readState();return{authorized:true,items:projectSpecialAchievementsForProfile({profile,...state})};};
  const notificationSourcesForProfile=async({profile}={})=>{if(!isEligibleSpecialAchievementGrantProfile(profile))return{authorized:false,definitions:[],grants:[]};const state=await backend.readState();return{authorized:true,definitions:state.definitions.filter(item=>validateSpecialAchievementRecord(item).length===0),grants:state.grants.filter(item=>validateSpecialAchievementGrant(item).length===0&&item.practitionerId===profile.id)};};
  const grantBatch=async options=>{if(!canManageSpecialAchievements(options?.access))return{applied:false,reason:"forbidden"};if(!options?.confirmed)return{applied:false,reason:"confirmation-required"};return backend.mutateState(state=>{const prepared=prepareSpecialAchievementGrantBatch({...options,...state});return prepared.applied?{definitionPut:prepared.definitionPut,grantPuts:prepared.grantPuts,result:prepared.result}:{result:prepared};});};
  const correctDate=async options=>{if(!canManageSpecialAchievements(options?.access))return{applied:false,reason:"forbidden"};if(!options?.confirmed)return{applied:false,reason:"confirmation-required"};return backend.mutateState(state=>{const grant=state.grants.find(item=>item?.id===options.grantId),definition=state.definitions.find(item=>item?.id===grant?.achievementId);if(!definition||validateSpecialAchievementRecord(definition).length)return{result:{applied:false,reason:"definition-incompatible"}};const prepared=prepareSpecialAchievementGrantDateCorrection({...options,grant});return prepared.applied?{grantPuts:[prepared.grantPut],result:{applied:true}}:{result:prepared};});};
  const revoke=async options=>{if(!canManageSpecialAchievements(options?.access))return{applied:false,reason:"forbidden"};if(!options?.confirmed)return{applied:false,reason:"confirmation-required"};return backend.mutateState(state=>{const grant=state.grants.find(item=>item?.id===options.grantId),definition=state.definitions.find(item=>item?.id===grant?.achievementId);if(!definition||validateSpecialAchievementRecord(definition).length)return{result:{applied:false,reason:"definition-incompatible"}};const prepared=prepareSpecialAchievementGrantRevocation({...options,grant});return prepared.applied?{grantPuts:[prepared.grantPut],result:{applied:true}}:{result:prepared};});};
  return{listManagement,forProfile,notificationSourcesForProfile,grantBatch,correctDate,revoke};
}
