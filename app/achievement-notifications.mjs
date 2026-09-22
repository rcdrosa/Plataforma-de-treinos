import { INITIAL_ACHIEVEMENT_CATALOG } from "./achievement-catalog.mjs";
import { resolveAchievementEmblems } from "./achievement-emblems.mjs";
import { ACHIEVEMENT_INVENTORY_SCHEMA_VERSION,ACHIEVEMENT_INVENTORY_STORAGE_KEY,normalizeAchievementInventory,validateAchievementInventoryItem } from "./achievement-inventory.mjs";
import { validateSpecialAchievementGrant } from "./special-achievement-grants.mjs";
import { validateSpecialAchievementRecord } from "./special-achievements.mjs";
import { isEligibleAchievementProfile } from "./achievement-profile-access.mjs";

export const ACHIEVEMENT_NOTIFICATION_STORAGE_KEY="rpg-terra-achievement-notifications-v1";
export const ACHIEVEMENT_NOTIFICATION_SCHEMA_VERSION=1;
export const ACHIEVEMENT_NOTIFICATIONS_CHANGED_EVENT="rpg-terra:achievement-notifications-changed";

const clone=value=>structuredClone(value);
const stableJson=value=>JSON.stringify(value);
const validTimestamp=value=>typeof value==="string"&&!Number.isNaN(Date.parse(value));
const civilDate=value=>{
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [year,month,day]=value.split("-").map(Number),date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?value:null;
};
const encode=value=>encodeURIComponent(String(value));
export const automaticAchievementNotificationEventId=(practitionerId,itemId)=>`achievement-notification-v1:automatic:${encode(practitionerId)}:${encode(itemId)}`;
export const specialAchievementNotificationEventId=(practitionerId,achievementId,generation)=>`achievement-notification-v1:special:${encode(practitionerId)}:${encode(achievementId)}:generation:${generation}`;
const emptyDocument=()=>({schemaVersion:ACHIEVEMENT_NOTIFICATION_SCHEMA_VERSION,profiles:[]});

function readDocument(storage){
  let raw;
  try{raw=storage?.getItem?.(ACHIEVEMENT_NOTIFICATION_STORAGE_KEY)??null;}catch{return{compatible:false,raw:null,document:null,reason:"storage-read-failed"};}
  if(raw===null)return{compatible:true,raw,document:emptyDocument()};
  let value;try{value=JSON.parse(raw);}catch{return{compatible:false,raw,document:null,reason:"json-invalid"};}
  if(!value||typeof value!=="object"||Array.isArray(value))return{compatible:false,raw,document:null,reason:"document-invalid"};
  if(Number.isInteger(value.schemaVersion)&&value.schemaVersion!==ACHIEVEMENT_NOTIFICATION_SCHEMA_VERSION)return{compatible:false,raw,document:null,reason:value.schemaVersion>ACHIEVEMENT_NOTIFICATION_SCHEMA_VERSION?"schema-future":"schema-unsupported"};
  if(value.schemaVersion!==ACHIEVEMENT_NOTIFICATION_SCHEMA_VERSION||!Array.isArray(value.profiles))return{compatible:false,raw,document:null,reason:"schema-invalid"};
  const profiles=[],seenProfiles=new Set();
  for(const profile of value.profiles){
    if(!profile||typeof profile!=="object"||typeof profile.practitionerId!=="string"||seenProfiles.has(profile.practitionerId)||profile.baselineInitialized!==true||!validTimestamp(profile.baselineInitializedAt)||!Array.isArray(profile.knownEventIds)||!Array.isArray(profile.events))return{compatible:false,raw,document:null,reason:"profile-invalid"};
    const known=new Set();for(const id of profile.knownEventIds)if(typeof id!=="string"||!id||known.has(id))return{compatible:false,raw,document:null,reason:"known-event-invalid"};else known.add(id);
    const events=[],seenEvents=new Set();
    for(const event of profile.events){
      if(!event||typeof event!=="object"||typeof event.eventId!=="string"||seenEvents.has(event.eventId)||!known.has(event.eventId)||!["automatic","special"].includes(event.source)||typeof event.sourceId!=="string"||!event.sourceId||!Number.isInteger(event.sourceRevision)||event.sourceRevision<0||!civilDate(event.acquisitionCivilDate)||!validTimestamp(event.createdAt)||!["pending","acknowledged"].includes(event.state)||typeof event.available!=="boolean"||(event.state==="acknowledged"&&!validTimestamp(event.acknowledgedAt))||(event.state==="pending"&&event.acknowledgedAt!==null))return{compatible:false,raw,document:null,reason:"event-invalid"};
      seenEvents.add(event.eventId);events.push(clone(event));
    }
    profiles.push({practitionerId:profile.practitionerId,baselineInitialized:true,baselineInitializedAt:profile.baselineInitializedAt,knownEventIds:[...known].sort(),events:events.sort((a,b)=>a.eventId.localeCompare(b.eventId))});seenProfiles.add(profile.practitionerId);
  }
  profiles.sort((a,b)=>a.practitionerId.localeCompare(b.practitionerId));
  return{compatible:true,raw,document:{schemaVersion:ACHIEVEMENT_NOTIFICATION_SCHEMA_VERSION,profiles}};
}

function writeChanged(storage,document,raw){const serialized=stableJson(document);if(serialized===raw)return false;storage.setItem(ACHIEVEMENT_NOTIFICATION_STORAGE_KEY,serialized);return true;}
function replaceProfile(document,profile){return{schemaVersion:ACHIEVEMENT_NOTIFICATION_SCHEMA_VERSION,profiles:[...document.profiles.filter(item=>item.practitionerId!==profile.practitionerId),profile].sort((a,b)=>a.practitionerId.localeCompare(b.practitionerId))};}

export function readAutomaticAchievementInventory(storage,profile){
  if(!isEligibleAchievementProfile(profile))return{authorized:false,compatible:false,inventory:null};
  let raw;try{raw=storage?.getItem?.(ACHIEVEMENT_INVENTORY_STORAGE_KEY)??null;}catch{return{authorized:true,compatible:false,inventory:null};}
  if(raw===null)return{authorized:true,compatible:true,inventory:null};
  let document;try{document=JSON.parse(raw);}catch{return{authorized:true,compatible:false,inventory:null};}
  if(document?.schemaVersion!==1||!Array.isArray(document.inventories))return{authorized:true,compatible:false,inventory:null};
  const source=document.inventories.find(item=>item?.practitionerId===profile.id);if(!source)return{authorized:true,compatible:true,inventory:null};
  if(source.schemaVersion!==ACHIEVEMENT_INVENTORY_SCHEMA_VERSION)return{authorized:true,compatible:false,inventory:null};
  const normalized=normalizeAchievementInventory(source,profile.id);return{authorized:true,compatible:normalized.compatible,inventory:normalized.compatible?normalized.inventory:null};
}

function automaticSources(profile,inventory){
  if(!inventory||inventory.practitionerId!==profile.id||!Array.isArray(inventory.items))return[];
  return inventory.items.filter(item=>validateAchievementInventoryItem(item).length===0&&item.state==="earned").map(item=>({eventId:automaticAchievementNotificationEventId(profile.id,item.id),source:"automatic",sourceId:item.id,sourceRevision:item.structuralVersion,acquisitionCivilDate:item.earnedAt,available:true}));
}
function specialSources(profile,definitions,grants){
  const validDefinitions=new Set((Array.isArray(definitions)?definitions:[]).filter(item=>validateSpecialAchievementRecord(item).length===0).map(item=>item.id));
  return(Array.isArray(grants)?grants:[]).filter(item=>validateSpecialAchievementGrant(item).length===0&&item.practitionerId===profile.id&&validDefinitions.has(item.achievementId)).map(grant=>({eventId:specialAchievementNotificationEventId(profile.id,grant.achievementId,grant.regrantCount),source:"special",sourceId:grant.achievementId,sourceRevision:grant.regrantCount,acquisitionCivilDate:grant.grantedCivilDate,available:grant.status==="active"}));
}
const currentSources=input=>[...automaticSources(input.profile,input.inventory),...specialSources(input.profile,input.specialDefinitions,input.specialGrants)].sort((a,b)=>a.eventId.localeCompare(b.eventId));

/** @param {any} input */
export function initializeAchievementNotificationBaseline(input={}){
  const {storage,profile,inventory,specialDefinitions=[],specialGrants=[],now=()=>new Date().toISOString()}=input;
  if(!isEligibleAchievementProfile(profile))return{authorized:false,written:false,reason:"profile-not-authorized"};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,reason:read.reason};
  if(read.document.profiles.some(item=>item.practitionerId===profile.id))return{authorized:true,compatible:true,written:false,initialized:false};
  const timestamp=now();if(!validTimestamp(timestamp))return{authorized:true,compatible:true,written:false,reason:"timestamp-invalid"};
  const profileDocument={practitionerId:profile.id,baselineInitialized:true,baselineInitializedAt:timestamp,knownEventIds:currentSources({profile,inventory,specialDefinitions,specialGrants}).map(item=>item.eventId),events:[]};
  const next=replaceProfile(read.document,profileDocument);
  try{return{authorized:true,compatible:true,initialized:true,written:writeChanged(storage,next,read.raw),profile:clone(profileDocument)};}catch{return{authorized:true,compatible:true,written:false,reason:"storage-write-failed"};}
}

export function absorbAchievementNotificationBaseline(input={}){
  const {storage,profile,inventory,baselineInventory=inventory,specialDefinitions=[],specialGrants=[],now=()=>new Date().toISOString()}=input;
  const initialized=initializeAchievementNotificationBaseline({storage,profile,inventory:baselineInventory,specialDefinitions,specialGrants,now});if(!initialized.compatible||initialized.reason||initialized.initialized)return initialized;
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,reason:read.reason};const previous=read.document.profiles.find(item=>item.practitionerId===profile.id),known=new Set(previous.knownEventIds);for(const source of currentSources({profile,inventory,specialDefinitions,specialGrants}))known.add(source.eventId);const nextProfile={...previous,knownEventIds:[...known].sort()},next=replaceProfile(read.document,nextProfile);try{return{authorized:true,compatible:true,written:writeChanged(storage,next,read.raw),profile:clone(nextProfile)};}catch{return{authorized:true,compatible:true,written:false,reason:"storage-write-failed"};}
}

/** @param {any} input */
export function reconcileAchievementNotifications(input={}){
  const {storage,profile,inventory,specialDefinitions=[],specialGrants=[],now=()=>new Date().toISOString()}=input;
  if(!isEligibleAchievementProfile(profile))return{authorized:false,written:false,pending:[],reason:"profile-not-authorized"};
  const baseline=initializeAchievementNotificationBaseline({storage,profile,inventory,specialDefinitions,specialGrants,now});
  if(!baseline.compatible||baseline.reason)return{...baseline,pending:[]};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,pending:[],reason:read.reason};
  const previous=read.document.profiles.find(item=>item.practitionerId===profile.id),known=new Set(previous.knownEventIds),byId=new Map(previous.events.map(item=>[item.eventId,clone(item)])),timestamp=now();
  if(!validTimestamp(timestamp))return{authorized:true,compatible:true,written:false,pending:[],reason:"timestamp-invalid"};
  for(const source of currentSources({profile,inventory,specialDefinitions,specialGrants})){
    const existing=byId.get(source.eventId);
    if(existing){existing.acquisitionCivilDate=source.acquisitionCivilDate;existing.available=source.available;existing.sourceRevision=source.sourceRevision;continue;}
    if(known.has(source.eventId))continue;
    known.add(source.eventId);byId.set(source.eventId,{...source,createdAt:timestamp,state:"pending",acknowledgedAt:null});
  }
  const activeSpecialIds=new Set(specialSources(profile,specialDefinitions,specialGrants).filter(item=>item.available).map(item=>item.eventId));
  for(const event of byId.values())if(event.source==="special"&&!activeSpecialIds.has(event.eventId))event.available=false;
  const nextProfile={...previous,knownEventIds:[...known].sort(),events:[...byId.values()].sort((a,b)=>a.eventId.localeCompare(b.eventId))},next=replaceProfile(read.document,nextProfile);
  let written=false;try{written=writeChanged(storage,next,read.raw);}catch{return{authorized:true,compatible:true,written:false,pending:[],reason:"storage-write-failed"};}
  return{authorized:true,compatible:true,written,pending:nextProfile.events.filter(item=>item.state==="pending"&&item.available).map(clone),profile:clone(nextProfile)};
}

/** @param {any} input */
export function acknowledgeAchievementNotifications(input={}){
  const {storage,profile,eventIds=[],now=()=>new Date().toISOString()}=input;
  if(!isEligibleAchievementProfile(profile))return{authorized:false,written:false,reason:"profile-not-authorized"};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,reason:read.reason};
  const previous=read.document.profiles.find(item=>item.practitionerId===profile.id);if(!previous)return{authorized:true,compatible:true,written:false,acknowledged:0};
  const selected=new Set(eventIds),timestamp=now();if(!validTimestamp(timestamp))return{authorized:true,compatible:true,written:false,reason:"timestamp-invalid"};
  let acknowledged=0;const events=previous.events.map(event=>{if(!selected.has(event.eventId)||event.state!=="pending"||!event.available)return event;acknowledged++;return{...event,state:"acknowledged",acknowledgedAt:timestamp};});
  if(!acknowledged)return{authorized:true,compatible:true,written:false,acknowledged:0};
  const next=replaceProfile(read.document,{...previous,events});try{return{authorized:true,compatible:true,written:writeChanged(storage,next,read.raw),acknowledged};}catch{return{authorized:true,compatible:true,written:false,reason:"storage-write-failed",acknowledged:0};}
}

/** @param {any} input */
export function readPendingAchievementNotifications(input={}){
  const {storage,profile}=input;
  if(!isEligibleAchievementProfile(profile))return{authorized:false,compatible:false,pending:[]};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,pending:[],reason:read.reason};
  const record=read.document.profiles.find(item=>item.practitionerId===profile.id);return{authorized:true,compatible:true,pending:(record?.events||[]).filter(item=>item.state==="pending"&&item.available).map(clone)};
}
export function readAchievementNotificationBaseline(input={}){const{storage,profile}=input;if(!isEligibleAchievementProfile(profile))return{authorized:false,compatible:false,baselineInitializedAt:null};const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,baselineInitializedAt:null,reason:read.reason};return{authorized:true,compatible:true,baselineInitializedAt:read.document.profiles.find(item=>item.practitionerId===profile.id)?.baselineInitializedAt||null};}

function automaticPresentation(event,inventory,catalog){
  const item=inventory?.items?.find(candidate=>candidate.id===event.sourceId&&candidate.state==="earned");if(!item)return null;
  const definition=(catalog?.definitions||[]).find(candidate=>candidate.id===item.definitionId);if(!definition)return null;
  const emblems=resolveAchievementEmblems(definition,{years:[Number(String(item.targetId).match(/(20\d{2})/)?.[1])].filter(Number.isFinite)}),emblem=emblems.find(candidate=>candidate.milestoneId===item.targetId||candidate.seasonEdition===item.targetId)||null;if(!emblem)return null;
  const milestone=(definition.milestones||[]).find(candidate=>candidate.id===item.targetId);
  return{...event,name:definition.name,description:definition.description,detail:milestone?.label||emblem.label,originLabel:"Conquista automática registrada pelo seu treino.",emblem:{...emblem,visualState:"earned",earnedAt:item.earnedAt}};
}
function specialPresentation(event,profile,definitions,grants){
  const definition=(definitions||[]).find(item=>item.id===event.sourceId&&validateSpecialAchievementRecord(item).length===0),grant=(grants||[]).find(item=>item.achievementId===event.sourceId&&item.practitionerId===profile.id&&item.regrantCount===event.sourceRevision&&item.status==="active");if(!definition||!grant)return null;
  return{...event,name:definition.name,description:definition.description,detail:`Edição ${definition.edition}`,originLabel:"Conquista especial concedida pelo Mestre.",imageBlob:definition.imageBlob};
}
/** @param {any} input */
export function buildAchievementNotificationQueue(input={}){
  const {profile,events=[],inventory,catalog=INITIAL_ACHIEVEMENT_CATALOG,specialDefinitions=[],specialGrants=[]}=input;
  if(!isEligibleAchievementProfile(profile))return[];
  const order=new Map((catalog?.definitions||[]).map(item=>[item.id,item.displayOrder]));
  return events.filter(item=>item?.state==="pending"&&item.available===true).flatMap(event=>{const presented=event.source==="automatic"?automaticPresentation(event,inventory,catalog):specialPresentation(event,profile,specialDefinitions,specialGrants);return presented?[presented]:[];}).sort((left,right)=>{
    if(left.source!==right.source)return left.source==="special"?-1:1;
    return left.acquisitionCivilDate.localeCompare(right.acquisitionCivilDate)||(left.source==="automatic"?((order.get(left.emblem?.definitionId)||0)-(order.get(right.emblem?.definitionId)||0)):0)||left.eventId.localeCompare(right.eventId);
  });
}

/** Presentation only: the completion result is authoritative and this never touches the pending queue. @param {any} input */
export function buildWorkoutAchievementCelebration({profile,beforeInventory,completionInventory,catalog=INITIAL_ACHIEVEMENT_CATALOG}={}){
  if(!isEligibleAchievementProfile(profile)||completionInventory?.practitionerId!==profile.id)return[];
  const previousIds=new Set((beforeInventory?.items||[]).map(item=>item.id));
  const events=(completionInventory.items||[]).filter(item=>!previousIds.has(item.id)).map(item=>({
    eventId:automaticAchievementNotificationEventId(profile.id,item.id),source:"automatic",sourceId:item.id,
    sourceRevision:item.structuralVersion,acquisitionCivilDate:item.earnedAt,available:true,state:"pending",
  }));
  return buildAchievementNotificationQueue({profile,events,inventory:completionInventory,catalog});
}
export const formatAchievementNotificationCivilDate=value=>civilDate(value)?.split("-").reverse().join("/")||null;
