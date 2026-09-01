import { INITIAL_ACHIEVEMENT_CATALOG } from "./achievement-catalog.mjs";
import { evaluateAchievementEngine } from "./achievement-engine.mjs";
import {
  ACHIEVEMENT_INVENTORY_SCHEMA_VERSION,
  ACHIEVEMENT_INVENTORY_STORAGE_KEY,
  normalizeAchievementInventory,
} from "./achievement-inventory.mjs";
import { hasStablePractitionerId, isAuthorizedRealAchievementSession, isEligibleRealAchievementProfile } from "./achievement-profile-access.mjs";

export const REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY = "rpg-terra-achievement-activations-v1";
export const REAL_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION = 1;
const INVENTORY_COLLECTION_SCHEMA_VERSION = 1;

const clone = value => structuredClone(value);
const diagnostic = (code, context = {}) => ({ code, ...context });
const stableJson = value => JSON.stringify(value);
const validTimestamp = value => typeof value === "string" && !Number.isNaN(Date.parse(value));
const civilDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year,month,day] = value.split("-").map(Number), date = new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month-1 && date.getUTCDate() === day ? value : null;
};

function readJson(storage,key) {
  let raw;
  try { raw=storage?.getItem?.(key)??null; } catch { return {compatible:false,raw:null,value:null,diagnostics:[diagnostic("storage_read_failed",{key})]}; }
  if(raw===null)return{compatible:true,raw,value:null,diagnostics:[]};
  try{return{compatible:true,raw,value:JSON.parse(raw),diagnostics:[]};}catch{return{compatible:false,raw,value:null,diagnostics:[diagnostic("json_invalid",{key})]};}
}

function emptyActivations(){return{schemaVersion:REAL_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION,activations:[]};}
function emptyInventories(){return{schemaVersion:INVENTORY_COLLECTION_SCHEMA_VERSION,inventories:[]};}

export function readRealAchievementActivations(storage) {
  const read=readJson(storage,REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY);
  if(!read.compatible)return{...read,document:null};
  if(read.value===null)return{...read,document:emptyActivations()};
  if(!read.value||typeof read.value!=="object"||Array.isArray(read.value)||read.value.schemaVersion!==REAL_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION||!Array.isArray(read.value.activations))return{...read,compatible:false,document:null,diagnostics:[diagnostic("activation_document_incompatible")]};
  const activations=[],seen=new Set();
  for(const item of read.value.activations){
    if(item?.schemaVersion!==REAL_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION||!hasStablePractitionerId({id:item?.practitionerId})||!civilDate(item?.activationCivilDate)||typeof item?.activationWorkoutEntryId!=="string"||!item.activationWorkoutEntryId||!validTimestamp(item?.createdAt)||seen.has(item.practitionerId))return{...read,compatible:false,document:null,diagnostics:[diagnostic("activation_item_incompatible")]};
    seen.add(item.practitionerId);activations.push(clone(item));
  }
  activations.sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId));
  return{...read,document:{schemaVersion:REAL_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION,activations}};
}

export function readRealAchievementActivation(storage,practitionerId) {
  const read=readRealAchievementActivations(storage);
  return{...read,activation:read.compatible?read.document.activations.find(item=>item.practitionerId===practitionerId)||null:null};
}

function readInventories(storage){
  const read=readJson(storage,ACHIEVEMENT_INVENTORY_STORAGE_KEY);
  if(!read.compatible)return{...read,document:null};
  if(read.value===null)return{...read,document:emptyInventories()};
  if(!read.value||typeof read.value!=="object"||Array.isArray(read.value)||read.value.schemaVersion!==INVENTORY_COLLECTION_SCHEMA_VERSION||!Array.isArray(read.value.inventories))return{...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_document_incompatible")]};
  const inventories=[],seen=new Set();
  for(const item of read.value.inventories){const practitionerId=item?.practitionerId;if(!hasStablePractitionerId({id:practitionerId})||seen.has(practitionerId)||!Number.isInteger(item?.schemaVersion))return{...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_item_incompatible")]};if(item.schemaVersion===ACHIEVEMENT_INVENTORY_SCHEMA_VERSION&&!normalizeAchievementInventory(item,practitionerId).compatible)return{...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_item_incompatible")]};seen.add(practitionerId);inventories.push(clone(item));}
  inventories.sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId));return{...read,document:{schemaVersion:INVENTORY_COLLECTION_SCHEMA_VERSION,inventories}};
}

const writeChanged=(storage,key,document,raw)=>{const serialized=stableJson(document);if(serialized===raw)return false;storage.setItem(key,serialized);return true;};
const replaceInventory=(document,inventory)=>({schemaVersion:INVENTORY_COLLECTION_SCHEMA_VERSION,inventories:[...document.inventories.filter(item=>item.practitionerId!==inventory.practitionerId),clone(inventory)].sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId))});
const historyCollections=history=>history&&typeof history==="object"?Object.values(history).filter(Array.isArray):[];
const committedProfileEntry=(profile,history,entryId)=>historyCollections(history).flat().find(item=>item?.id===entryId&&item?.studentId===profile.id)||null;

export function realAchievementRecordsFromAnchor({profile,history,activation}={}) {
  const source=historyCollections(history).find(items=>items.some(item=>item?.id===activation?.activationWorkoutEntryId&&item?.studentId===profile?.id))||[],anchorIndex=source.findIndex(item=>item?.id===activation?.activationWorkoutEntryId&&item?.studentId===profile?.id);
  if(anchorIndex<0)return{compatible:false,records:[],diagnostics:[diagnostic("activation_anchor_missing",{practitionerId:profile?.id,entryId:activation?.activationWorkoutEntryId})]};
  return{compatible:true,records:source.slice(anchorIndex).filter(item=>item?.studentId===profile.id).map(item=>({...clone(item),studentName:profile.name})),diagnostics:[]};
}

function evaluateActivatedProfile({profile,activation,inventory,history,catalog,exerciseCatalog}){
  const anchored=realAchievementRecordsFromAnchor({profile,history,activation});if(!anchored.compatible)return{compatible:false,inventory:null,diagnostics:anchored.diagnostics};
  const activeCatalog={...clone(catalog||INITIAL_ACHIEVEMENT_CATALOG),evaluatorActivationDate:activation.activationCivilDate};
  const evaluationDate=anchored.records.map(item=>civilDate(item?.date)).filter(Boolean).sort().at(-1)||activation.activationCivilDate;
  const result=evaluateAchievementEngine({catalog:activeCatalog,records:anchored.records,exerciseCatalog:Array.isArray(exerciseCatalog)?exerciseCatalog:[],evaluationDate,inventories:inventory?[inventory]:[]});
  return{compatible:true,result,inventory:result.inventories.find(item=>item.practitionerId===profile.id)||inventory||null,diagnostics:result.diagnostics};
}

/** @param {any} [input] */
export function processRealAchievementCompletion(input={}){
  const {storage,profile,access,completionResult,history,catalog,exerciseCatalog,now=()=>new Date().toISOString()}=input;
  if(!isEligibleRealAchievementProfile(profile))return{processed:false,reason:"profile_not_eligible",diagnostics:[]};
  if(!isAuthorizedRealAchievementSession(access,profile))return{processed:false,reason:"session_not_authorized",diagnostics:[]};
  const entry=completionResult?.applied===true?completionResult.entry:null;
  if(!entry||typeof entry.id!=="string"||!entry.id||!civilDate(entry.date)||!validTimestamp(entry.completedAt))return{processed:false,reason:"completion_not_valid",diagnostics:[]};
  if(!committedProfileEntry(profile,history,entry.id))return{processed:false,reason:"completion_not_committed",diagnostics:[]};
  try{
    const activations=readRealAchievementActivations(storage);if(!activations.compatible)return{processed:false,reason:"activation_storage_incompatible",diagnostics:activations.diagnostics};
    let activation=activations.document.activations.find(item=>item.practitionerId===profile.id)||null,activationWritten=false;
    if(!activation){const createdAt=now();if(!validTimestamp(createdAt))return{processed:false,reason:"timestamp_invalid",diagnostics:[]};activation={schemaVersion:REAL_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION,practitionerId:profile.id,activationCivilDate:entry.date,activationWorkoutEntryId:entry.id,createdAt};const document={schemaVersion:REAL_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION,activations:[...activations.document.activations,activation].sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId))};activationWritten=writeChanged(storage,REAL_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY,document,activations.raw);}
    const inventories=readInventories(storage);if(!inventories.compatible)return{processed:false,reason:"inventory_storage_incompatible",activationWritten,diagnostics:inventories.diagnostics};
    const existing=inventories.document.inventories.find(item=>item.practitionerId===profile.id)||null,evaluated=evaluateActivatedProfile({profile,activation,inventory:existing,history,catalog,exerciseCatalog});
    if(!evaluated.compatible)return{processed:false,reason:"activation_anchor_missing",activationWritten,diagnostics:evaluated.diagnostics};
    if(!evaluated.inventory)return{processed:true,activationWritten,inventoryWritten:false,activation:clone(activation),diagnostics:evaluated.diagnostics};
    const next=replaceInventory(inventories.document,evaluated.inventory),inventoryWritten=writeChanged(storage,ACHIEVEMENT_INVENTORY_STORAGE_KEY,next,inventories.raw);
    return{processed:true,activationWritten,inventoryWritten,activation:clone(activation),inventory:clone(evaluated.inventory),diagnostics:evaluated.diagnostics};
  }catch{return{processed:false,reason:"persistence_failed",diagnostics:[diagnostic("storage_write_failed")]};}
}

/** @param {any} [input] */
export function hydrateRealAchievementPersistence(input={}){
  const {storage,profiles=[],history={},catalog,exerciseCatalog=[]}=input;
  const eligible=(Array.isArray(profiles)?profiles:[]).filter(isEligibleRealAchievementProfile);
  try{
    const activations=readRealAchievementActivations(storage),inventories=readInventories(storage),diagnostics=[...activations.diagnostics,...inventories.diagnostics];
    if(!activations.compatible||!inventories.compatible)return{processedProfileIds:[],inventoryWritten:false,diagnostics};
    let next=inventories.document;const processedProfileIds=[];
    for(const activation of activations.document.activations){const profile=eligible.find(item=>item.id===activation.practitionerId);if(!profile)continue;const existing=next.inventories.find(item=>item.practitionerId===profile.id)||null,evaluated=evaluateActivatedProfile({profile,activation,inventory:existing,history,catalog,exerciseCatalog});diagnostics.push(...evaluated.diagnostics);if(!evaluated.compatible)continue;if(evaluated.inventory)next=replaceInventory(next,evaluated.inventory);processedProfileIds.push(profile.id);}
    const inventoryWritten=processedProfileIds.length>0&&writeChanged(storage,ACHIEVEMENT_INVENTORY_STORAGE_KEY,next,inventories.raw);return{processedProfileIds,inventoryWritten,diagnostics};
  }catch{return{processedProfileIds:[],inventoryWritten:false,diagnostics:[diagnostic("storage_write_failed")]};}
}
