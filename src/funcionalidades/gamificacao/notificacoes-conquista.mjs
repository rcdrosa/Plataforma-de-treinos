import { INITIAL_CATALOGO_CONQUISTAS } from "./catalogo-conquistas.mjs";
import { resolveEmblemasConquista } from "./emblemas-conquista.mjs";
import { INVENTARIO_CONQUISTAS_SCHEMA_VERSION,INVENTARIO_CONQUISTAS_STORAGE_KEY,normalizeInventarioConquistas,validateInventarioConquistasItem } from "./inventario-conquistas.mjs";
import { validateConcessaoConquistaEspecial } from "./concessoes-conquistas-especiais.mjs";
import { validateRegistroConquistaEspecial } from "./conquistas-especiais.mjs";
import { isEligiblePerfilConquista } from "./acesso-perfil-conquistas.mjs";

export const NOTIFICACAO_CONQUISTA_STORAGE_KEY="terra-conquistas-notificacoes-v1";
export const NOTIFICACAO_CONQUISTA_SCHEMA_VERSION=1;
export const NOTIFICACOES_CONQUISTA_CHANGED_EVENT="terra:conquistas-notificacoes-alteradas";

const clone=value=>structuredClone(value);
const stableJson=value=>JSON.stringify(value);
const validTimestamp=value=>typeof value==="string"&&!Number.isNaN(Date.parse(value));
const civilDate=value=>{
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [year,month,day]=value.split("-").map(Number),date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?value:null;
};
const encode=value=>encodeURIComponent(String(value));
export const automaticNotificacaoConquistaEventId=(practitionerId,itemId)=>`achievement-notification-v1:automatic:${encode(practitionerId)}:${encode(itemId)}`;
export const notificacaoConquistaEspecialEventId=(practitionerId,conquistaId,generation)=>`achievement-notification-v1:special:${encode(practitionerId)}:${encode(conquistaId)}:generation:${generation}`;
const emptyDocument=()=>({schemaVersion:NOTIFICACAO_CONQUISTA_SCHEMA_VERSION,profiles:[]});

function readDocument(storage){
  let raw;
  try{raw=storage?.getItem?.(NOTIFICACAO_CONQUISTA_STORAGE_KEY)??null;}catch{return{compatible:false,raw:null,document:null,reason:"storage-read-failed"};}
  if(raw===null)return{compatible:true,raw,document:emptyDocument()};
  let value;try{value=JSON.parse(raw);}catch{return{compatible:false,raw,document:null,reason:"json-invalid"};}
  if(!value||typeof value!=="object"||Array.isArray(value))return{compatible:false,raw,document:null,reason:"document-invalid"};
  if(Number.isInteger(value.schemaVersion)&&value.schemaVersion!==NOTIFICACAO_CONQUISTA_SCHEMA_VERSION)return{compatible:false,raw,document:null,reason:value.schemaVersion>NOTIFICACAO_CONQUISTA_SCHEMA_VERSION?"schema-future":"schema-unsupported"};
  if(value.schemaVersion!==NOTIFICACAO_CONQUISTA_SCHEMA_VERSION||!Array.isArray(value.profiles))return{compatible:false,raw,document:null,reason:"schema-invalid"};
  const perfis=[],seenPerfis=new Set();
  for(const profile of value.profiles){
    if(!profile||typeof profile!=="object"||typeof profile.practitionerId!=="string"||seenPerfis.has(profile.practitionerId)||profile.baselineInitialized!==true||!validTimestamp(profile.baselineInitializedAt)||!Array.isArray(profile.knownEventIds)||!Array.isArray(profile.events))return{compatible:false,raw,document:null,reason:"profile-invalid"};
    const known=new Set();for(const id of profile.knownEventIds)if(typeof id!=="string"||!id||known.has(id))return{compatible:false,raw,document:null,reason:"known-event-invalid"};else known.add(id);
    const events=[],seenEvents=new Set();
    for(const event of profile.events){
      if(!event||typeof event!=="object"||typeof event.eventId!=="string"||seenEvents.has(event.eventId)||!known.has(event.eventId)||!["automatic","special"].includes(event.source)||typeof event.sourceId!=="string"||!event.sourceId||!Number.isInteger(event.sourceRevision)||event.sourceRevision<0||!civilDate(event.acquisitionCivilDate)||!validTimestamp(event.createdAt)||!["pending","acknowledged"].includes(event.state)||typeof event.available!=="boolean"||(event.state==="acknowledged"&&!validTimestamp(event.acknowledgedAt))||(event.state==="pending"&&event.acknowledgedAt!==null))return{compatible:false,raw,document:null,reason:"event-invalid"};
      // C9: deferredAt (aviso adiado pelo ×) só vale em evento pendente e com data válida; fora disso é ignorado
      // (nunca torna o documento incompatível: aparelho com versão antiga só não conhece o campo).
      const copia=clone(event);if("deferredAt" in copia&&!(copia.state==="pending"&&validTimestamp(copia.deferredAt)))delete copia.deferredAt;
      seenEvents.add(event.eventId);events.push(copia);
    }
    perfis.push({practitionerId:profile.practitionerId,baselineInitialized:true,baselineInitializedAt:profile.baselineInitializedAt,knownEventIds:[...known].sort(),events:events.sort((a,b)=>a.eventId.localeCompare(b.eventId))});seenPerfis.add(profile.practitionerId);
  }
  perfis.sort((a,b)=>a.practitionerId.localeCompare(b.practitionerId));
  return{compatible:true,raw,document:{schemaVersion:NOTIFICACAO_CONQUISTA_SCHEMA_VERSION,profiles: perfis}};
}

function writeChanged(storage,document,raw){const serialized=stableJson(document);if(serialized===raw)return false;storage.setItem(NOTIFICACAO_CONQUISTA_STORAGE_KEY,serialized);return true;}
function replacePerfil(document,profile){return{schemaVersion:NOTIFICACAO_CONQUISTA_SCHEMA_VERSION,profiles:[...document.profiles.filter(item=>item.practitionerId!==profile.practitionerId),profile].sort((a,b)=>a.practitionerId.localeCompare(b.practitionerId))};}

export function readAutomaticInventarioConquistas(storage,profile){
  if(!isEligiblePerfilConquista(profile))return{authorized:false,compatible:false,inventory:null};
  let raw;try{raw=storage?.getItem?.(INVENTARIO_CONQUISTAS_STORAGE_KEY)??null;}catch{return{authorized:true,compatible:false,inventory:null};}
  if(raw===null)return{authorized:true,compatible:true,inventory:null};
  let document;try{document=JSON.parse(raw);}catch{return{authorized:true,compatible:false,inventory:null};}
  if(document?.schemaVersion!==1||!Array.isArray(document.inventories))return{authorized:true,compatible:false,inventory:null};
  const source=document.inventories.find(item=>item?.practitionerId===profile.id);if(!source)return{authorized:true,compatible:true,inventory:null};
  if(source.schemaVersion!==INVENTARIO_CONQUISTAS_SCHEMA_VERSION)return{authorized:true,compatible:false,inventory:null};
  const normalized=normalizeInventarioConquistas(source,profile.id);return{authorized:true,compatible:normalized.compatible,inventory:normalized.compatible?normalized.inventory:null};
}

function automaticSources(profile,inventario){
  if(!inventario||inventario.practitionerId!==profile.id||!Array.isArray(inventario.items))return[];
  return inventario.items.filter(item=>validateInventarioConquistasItem(item).length===0&&item.state==="earned").map(item=>({eventId:automaticNotificacaoConquistaEventId(profile.id,item.id),source:"automatic",sourceId:item.id,sourceRevision:item.structuralVersion,acquisitionCivilDate:item.earnedAt,available:true}));
}
function especialSources(profile,definitions,concessoes){
  const validDefinitions=new Set((Array.isArray(definitions)?definitions:[]).filter(item=>validateRegistroConquistaEspecial(item).length===0).map(item=>item.id));
  return(Array.isArray(concessoes)?concessoes:[]).filter(item=>validateConcessaoConquistaEspecial(item).length===0&&item.practitionerId===profile.id&&validDefinitions.has(item.achievementId)).map(concessao=>({eventId:notificacaoConquistaEspecialEventId(profile.id,concessao.achievementId,concessao.regrantCount),source:"special",sourceId:concessao.achievementId,sourceRevision:concessao.regrantCount,acquisitionCivilDate:concessao.grantedCivilDate,available:concessao.status==="active"}));
}
const currentSources=input=>[...automaticSources(input.profile,input.inventory),...especialSources(input.profile,input.specialDefinitions,input.specialGrants)].sort((a,b)=>a.eventId.localeCompare(b.eventId));

/** @param {any} input */
export function initializeNotificacaoConquistaBaseline(input={}){
  const {storage,profile,inventory: inventario,specialDefinitions: especialDefinitions=[],specialGrants: concessoesEspeciais=[],now=()=>new Date().toISOString()}=input;
  if(!isEligiblePerfilConquista(profile))return{authorized:false,written:false,reason:"profile-not-authorized"};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,reason:read.reason};
  if(read.document.profiles.some(item=>item.practitionerId===profile.id))return{authorized:true,compatible:true,written:false,initialized:false};
  const timestamp=now();if(!validTimestamp(timestamp))return{authorized:true,compatible:true,written:false,reason:"timestamp-invalid"};
  const perfilDocument={practitionerId:profile.id,baselineInitialized:true,baselineInitializedAt:timestamp,knownEventIds:currentSources({profile,inventory: inventario,specialDefinitions: especialDefinitions,specialGrants: concessoesEspeciais}).map(item=>item.eventId),events:[]};
  const next=replacePerfil(read.document,perfilDocument);
  try{return{authorized:true,compatible:true,initialized:true,written:writeChanged(storage,next,read.raw),profile:clone(perfilDocument)};}catch{return{authorized:true,compatible:true,written:false,reason:"storage-write-failed"};}
}

export function absorbNotificacaoConquistaBaseline(input={}){
  const {storage,profile,inventory: inventario,baselineInventory: baselineInventario=inventario,specialDefinitions: especialDefinitions=[],specialGrants: concessoesEspeciais=[],now=()=>new Date().toISOString()}=input;
  const initialized=initializeNotificacaoConquistaBaseline({storage,profile,inventory:baselineInventario,specialDefinitions: especialDefinitions,specialGrants: concessoesEspeciais,now});if(!initialized.compatible||initialized.reason||initialized.initialized)return initialized;
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,reason:read.reason};const previous=read.document.profiles.find(item=>item.practitionerId===profile.id),known=new Set(previous.knownEventIds);for(const source of currentSources({profile,inventory: inventario,specialDefinitions: especialDefinitions,specialGrants: concessoesEspeciais}))known.add(source.eventId);const nextPerfil={...previous,knownEventIds:[...known].sort()},next=replacePerfil(read.document,nextPerfil);try{return{authorized:true,compatible:true,written:writeChanged(storage,next,read.raw),profile:clone(nextPerfil)};}catch{return{authorized:true,compatible:true,written:false,reason:"storage-write-failed"};}
}

/** @param {any} input */
export function reconcileNotificacoesConquista(input={}){
  const {storage,profile,inventory: inventario,specialDefinitions: especialDefinitions=[],specialGrants: concessoesEspeciais=[],now=()=>new Date().toISOString()}=input;
  if(!isEligiblePerfilConquista(profile))return{authorized:false,written:false,pending:[],reason:"profile-not-authorized"};
  const baseline=initializeNotificacaoConquistaBaseline({storage,profile,inventory: inventario,specialDefinitions: especialDefinitions,specialGrants: concessoesEspeciais,now});
  if(!baseline.compatible||baseline.reason)return{...baseline,pending:[]};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,pending:[],reason:read.reason};
  const previous=read.document.profiles.find(item=>item.practitionerId===profile.id),known=new Set(previous.knownEventIds),byId=new Map(previous.events.map(item=>[item.eventId,clone(item)])),timestamp=now();
  if(!validTimestamp(timestamp))return{authorized:true,compatible:true,written:false,pending:[],reason:"timestamp-invalid"};
  for(const source of currentSources({profile,inventory: inventario,specialDefinitions: especialDefinitions,specialGrants: concessoesEspeciais})){
    const existing=byId.get(source.eventId);
    if(existing){existing.acquisitionCivilDate=source.acquisitionCivilDate;existing.available=source.available;existing.sourceRevision=source.sourceRevision;continue;}
    if(known.has(source.eventId))continue;
    known.add(source.eventId);byId.set(source.eventId,{...source,createdAt:timestamp,state:"pending",acknowledgedAt:null});
  }
  const activeEspecialIds=new Set(especialSources(profile,especialDefinitions,concessoesEspeciais).filter(item=>item.available).map(item=>item.eventId));
  for(const event of byId.values())if(event.source==="special"&&!activeEspecialIds.has(event.eventId))event.available=false;
  const nextPerfil={...previous,knownEventIds:[...known].sort(),events:[...byId.values()].sort((a,b)=>a.eventId.localeCompare(b.eventId))},next=replacePerfil(read.document,nextPerfil);
  let written=false;try{written=writeChanged(storage,next,read.raw);}catch{return{authorized:true,compatible:true,written:false,pending:[],reason:"storage-write-failed"};}
  return{authorized:true,compatible:true,written,pending:nextPerfil.events.filter(avisoAMostrar).map(clone),profile:clone(nextPerfil)};
}

// C9: pendente, disponível e não adiado (o × adia até o próximo treino).
const avisoAMostrar=item=>item.state==="pending"&&item.available&&!item.deferredAt;

/** C9: o × do aviso adia os eventos mostrados até o próximo treino (persiste: recarregar não traz de volta). @param {any} input */
export function adiarNotificacoesConquista(input={}){
  const {storage,profile,eventIds=[],now=()=>new Date().toISOString()}=input;
  if(!isEligiblePerfilConquista(profile))return{authorized:false,written:false,reason:"profile-not-authorized",deferred:0};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,reason:read.reason,deferred:0};
  const previous=read.document.profiles.find(item=>item.practitionerId===profile.id);if(!previous)return{authorized:true,compatible:true,written:false,deferred:0};
  const selected=new Set(eventIds),timestamp=now();if(!validTimestamp(timestamp))return{authorized:true,compatible:true,written:false,reason:"timestamp-invalid",deferred:0};
  let deferred=0;const events=previous.events.map(event=>{if(!selected.has(event.eventId)||!avisoAMostrar(event))return event;deferred++;return{...event,deferredAt:timestamp};});
  if(!deferred)return{authorized:true,compatible:true,written:false,deferred:0};
  const next=replacePerfil(read.document,{...previous,events});try{return{authorized:true,compatible:true,written:writeChanged(storage,next,read.raw),deferred};}catch{return{authorized:true,compatible:true,written:false,reason:"storage-write-failed",deferred:0};}
}

/** C9: no próximo treino (conclusão) os avisos adiados voltam a aparecer. @param {any} input */
export function retomarNotificacoesAdiadas(input={}){
  const {storage,profile}=input;
  if(!isEligiblePerfilConquista(profile))return{authorized:false,written:false,reason:"profile-not-authorized",resumed:0};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,reason:read.reason,resumed:0};
  const previous=read.document.profiles.find(item=>item.practitionerId===profile.id);if(!previous)return{authorized:true,compatible:true,written:false,resumed:0};
  let resumed=0;const events=previous.events.map(event=>{if(!event.deferredAt)return event;resumed++;const semAdiamento={...event};delete semAdiamento.deferredAt;return semAdiamento;});
  if(!resumed)return{authorized:true,compatible:true,written:false,resumed:0};
  const next=replacePerfil(read.document,{...previous,events});try{return{authorized:true,compatible:true,written:writeChanged(storage,next,read.raw),resumed};}catch{return{authorized:true,compatible:true,written:false,reason:"storage-write-failed",resumed:0};}
}

/** @param {any} input */
export function acknowledgeNotificacoesConquista(input={}){
  const {storage,profile,eventIds=[],now=()=>new Date().toISOString()}=input;
  if(!isEligiblePerfilConquista(profile))return{authorized:false,written:false,reason:"profile-not-authorized"};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,written:false,reason:read.reason};
  const previous=read.document.profiles.find(item=>item.practitionerId===profile.id);if(!previous)return{authorized:true,compatible:true,written:false,acknowledged:0};
  const selected=new Set(eventIds),timestamp=now();if(!validTimestamp(timestamp))return{authorized:true,compatible:true,written:false,reason:"timestamp-invalid"};
  let acknowledged=0;const events=previous.events.map(event=>{if(!selected.has(event.eventId)||event.state!=="pending"||!event.available)return event;acknowledged++;const semAdiamento={...event};delete semAdiamento.deferredAt;return{...semAdiamento,state:"acknowledged",acknowledgedAt:timestamp};});
  if(!acknowledged)return{authorized:true,compatible:true,written:false,acknowledged:0};
  const next=replacePerfil(read.document,{...previous,events});try{return{authorized:true,compatible:true,written:writeChanged(storage,next,read.raw),acknowledged};}catch{return{authorized:true,compatible:true,written:false,reason:"storage-write-failed",acknowledged:0};}
}

/** @param {any} input */
export function readPendingNotificacoesConquista(input={}){
  const {storage,profile}=input;
  if(!isEligiblePerfilConquista(profile))return{authorized:false,compatible:false,pending:[]};
  const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,pending:[],reason:read.reason};
  const registro=read.document.profiles.find(item=>item.practitionerId===profile.id);return{authorized:true,compatible:true,pending:(registro?.events||[]).filter(avisoAMostrar).map(clone)};
}
export function readNotificacaoConquistaBaseline(input={}){const{storage,profile}=input;if(!isEligiblePerfilConquista(profile))return{authorized:false,compatible:false,baselineInitializedAt:null};const read=readDocument(storage);if(!read.compatible)return{authorized:true,compatible:false,baselineInitializedAt:null,reason:read.reason};return{authorized:true,compatible:true,baselineInitializedAt:read.document.profiles.find(item=>item.practitionerId===profile.id)?.baselineInitializedAt||null};}

function automaticPresentation(event,inventario,catalogo){
  const item=inventario?.items?.find(candidate=>candidate.id===event.sourceId&&candidate.state==="earned");if(!item)return null;
  const definition=(catalogo?.definitions||[]).find(candidate=>candidate.id===item.definitionId);if(!definition)return null;
  const emblemas=resolveEmblemasConquista(definition,{years:[Number(String(item.targetId).match(/(20\d{2})/)?.[1])].filter(Number.isFinite)}),emblema=emblemas.find(candidate=>candidate.milestoneId===item.targetId||candidate.seasonEdition===item.targetId)||null;if(!emblema)return null;
  const marco=(definition.milestones||[]).find(candidate=>candidate.id===item.targetId);
  return{...event,name:definition.name,description:definition.description,detail:marco?.label||emblema.label,originLabel:"Conquista automática registrada pelo seu treino.",emblem:{...emblema,visualState:"earned",earnedAt:item.earnedAt}};
}
function especialPresentation(event,profile,definitions,concessoes){
  const definition=(definitions||[]).find(item=>item.id===event.sourceId&&validateRegistroConquistaEspecial(item).length===0),concessao=(concessoes||[]).find(item=>item.achievementId===event.sourceId&&item.practitionerId===profile.id&&item.regrantCount===event.sourceRevision&&item.status==="active");if(!definition||!concessao)return null;
  return{...event,name:definition.name,description:definition.description,detail:`Edição ${definition.edition}`,originLabel:"Reconhecimento especial, concedido pela academia.",imageBlob:definition.imageBlob};
}
/** @param {any} input */
export function buildNotificacaoConquistaQueue(input={}){
  const {profile,events=[],inventory: inventario,catalog: catalogo=INITIAL_CATALOGO_CONQUISTAS,specialDefinitions: especialDefinitions=[],specialGrants: concessoesEspeciais=[]}=input;
  if(!isEligiblePerfilConquista(profile))return[];
  const order=new Map((catalogo?.definitions||[]).map(item=>[item.id,item.displayOrder]));
  return events.filter(item=>item?.state==="pending"&&item.available===true).flatMap(event=>{const presented=event.source==="automatic"?automaticPresentation(event,inventario,catalogo):especialPresentation(event,profile,especialDefinitions,concessoesEspeciais);return presented?[presented]:[];}).sort((left,right)=>{
    if(left.source!==right.source)return left.source==="special"?-1:1;
    return left.acquisitionCivilDate.localeCompare(right.acquisitionCivilDate)||(left.source==="automatic"?((order.get(left.emblem?.definitionId)||0)-(order.get(right.emblem?.definitionId)||0)):0)||left.eventId.localeCompare(right.eventId);
  });
}

/** Presentation only: the completion result is authoritative and this never touches the pending queue. @param {any} input */
export function buildCelebracaoConquistaTreino({profile,beforeInventory: beforeInventario,completionInventory: inventarioConclusao,catalog: catalogo=INITIAL_CATALOGO_CONQUISTAS}={}){
  if(!isEligiblePerfilConquista(profile)||inventarioConclusao?.practitionerId!==profile.id)return[];
  const previousIds=new Set((beforeInventario?.items||[]).map(item=>item.id));
  const events=(inventarioConclusao.items||[]).filter(item=>!previousIds.has(item.id)).map(item=>({
    eventId:automaticNotificacaoConquistaEventId(profile.id,item.id),source:"automatic",sourceId:item.id,
    sourceRevision:item.structuralVersion,acquisitionCivilDate:item.earnedAt,available:true,state:"pending",
  }));
  return buildNotificacaoConquistaQueue({profile,events,inventory:inventarioConclusao,catalog: catalogo});
}
export const formatNotificacaoConquistaCivilDate=value=>civilDate(value)?.split("-").reverse().join("/")||null;
