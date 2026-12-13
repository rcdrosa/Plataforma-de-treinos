import { INITIAL_CATALOGO_CONQUISTAS } from "./achievement-catalog.mjs";
import { evaluateConquistaEngine } from "./achievement-engine.mjs";
import {
  INVENTARIO_CONQUISTAS_SCHEMA_VERSION,
  INVENTARIO_CONQUISTAS_STORAGE_KEY,
  normalizeInventarioConquistas,
} from "./achievement-inventory.mjs";
import { hasStableAlunoId, isAuthorizedRealConquistaSession, isEligibleRealPerfilConquista } from "./achievement-profile-access.mjs";

export const REAL_ATIVACOES_CONQUISTA_STORAGE_KEY = "terra-conquistas-ativacoes-v1";
export const REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION = 1;
const INVENTARIO_COLLECTION_SCHEMA_VERSION = 1;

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

function emptyAtivacoes(){return{schemaVersion:REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION,activations:[]};}
function emptyInventarios(){return{schemaVersion:INVENTARIO_COLLECTION_SCHEMA_VERSION,inventories:[]};}

export function readRealAtivacoesConquista(storage) {
  const read=readJson(storage,REAL_ATIVACOES_CONQUISTA_STORAGE_KEY);
  if(!read.compatible)return{...read,document:null};
  if(read.value===null)return{...read,document:emptyAtivacoes()};
  if(!read.value||typeof read.value!=="object"||Array.isArray(read.value)||read.value.schemaVersion!==REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION||!Array.isArray(read.value.activations))return{...read,compatible:false,document:null,diagnostics:[diagnostic("activation_document_incompatible")]};
  const ativacoes=[],seen=new Set();
  for(const item of read.value.activations){
    if(item?.schemaVersion!==REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION||!hasStableAlunoId({id:item?.practitionerId})||!civilDate(item?.activationCivilDate)||typeof item?.activationWorkoutEntryId!=="string"||!item.activationWorkoutEntryId||!validTimestamp(item?.createdAt)||seen.has(item.practitionerId))return{...read,compatible:false,document:null,diagnostics:[diagnostic("activation_item_incompatible")]};
    seen.add(item.practitionerId);ativacoes.push(clone(item));
  }
  ativacoes.sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId));
  return{...read,document:{schemaVersion:REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION,activations: ativacoes}};
}

export function readRealAtivacaoConquista(storage,practitionerId) {
  const read=readRealAtivacoesConquista(storage);
  return{...read,activation:read.compatible?read.document.activations.find(item=>item.practitionerId===practitionerId)||null:null};
}

function readInventarios(storage){
  const read=readJson(storage,INVENTARIO_CONQUISTAS_STORAGE_KEY);
  if(!read.compatible)return{...read,document:null};
  if(read.value===null)return{...read,document:emptyInventarios()};
  if(!read.value||typeof read.value!=="object"||Array.isArray(read.value)||read.value.schemaVersion!==INVENTARIO_COLLECTION_SCHEMA_VERSION||!Array.isArray(read.value.inventories))return{...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_document_incompatible")]};
  const inventarios=[],seen=new Set();
  for(const item of read.value.inventories){const practitionerId=item?.practitionerId;if(!hasStableAlunoId({id:practitionerId})||seen.has(practitionerId)||!Number.isInteger(item?.schemaVersion))return{...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_item_incompatible")]};if(item.schemaVersion===INVENTARIO_CONQUISTAS_SCHEMA_VERSION&&!normalizeInventarioConquistas(item,practitionerId).compatible)return{...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_item_incompatible")]};seen.add(practitionerId);inventarios.push(clone(item));}
  inventarios.sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId));return{...read,document:{schemaVersion:INVENTARIO_COLLECTION_SCHEMA_VERSION,inventories: inventarios}};
}

const writeChanged=(storage,key,document,raw)=>{const serialized=stableJson(document);if(serialized===raw)return false;storage.setItem(key,serialized);return true;};
const replaceInventario=(document,inventario)=>({schemaVersion:INVENTARIO_COLLECTION_SCHEMA_VERSION,inventories:[...document.inventories.filter(item=>item.practitionerId!==inventario.practitionerId),clone(inventario)].sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId))});
const historicoCollections=history=>history&&typeof history==="object"?Object.values(history).filter(Array.isArray):[];
const committedPerfilEntry=(profile,history,entryId)=>historicoCollections(history).flat().find(item=>item?.id===entryId&&item?.studentId===profile.id)||null;

export function realRegistrosConquistaFromAnchor({profile,history,activation: ativacao}={}) {
  const source=historicoCollections(history).find(items=>items.some(item=>item?.id===ativacao?.activationWorkoutEntryId&&item?.studentId===profile?.id))||[],anchorIndex=source.findIndex(item=>item?.id===ativacao?.activationWorkoutEntryId&&item?.studentId===profile?.id);
  if(anchorIndex<0)return{compatible:false,records:[],diagnostics:[diagnostic("activation_anchor_missing",{practitionerId:profile?.id,entryId:ativacao?.activationWorkoutEntryId})]};
  return{compatible:true,records:source.slice(anchorIndex).filter(item=>item?.studentId===profile.id).map(item=>({...clone(item),studentName:profile.name})),diagnostics:[]};
}

function evaluateActivatedPerfil({profile,activation: ativacao,inventory: inventario,history,catalog: catalogo,exerciseCatalog: catalogoExercicios}){
  const anchored=realRegistrosConquistaFromAnchor({profile,history,activation: ativacao});if(!anchored.compatible)return{compatible:false,inventory:null,diagnostics:anchored.diagnostics};
  const activeCatalogo={...clone(catalogo||INITIAL_CATALOGO_CONQUISTAS),evaluatorActivationDate:ativacao.activationCivilDate};
  const evaluationDate=anchored.records.map(item=>civilDate(item?.date)).filter(Boolean).sort().at(-1)||ativacao.activationCivilDate;
  const result=evaluateConquistaEngine({catalog:activeCatalogo,records:anchored.records,exerciseCatalog:Array.isArray(catalogoExercicios)?catalogoExercicios:[],evaluationDate,inventories:inventario?[inventario]:[]});
  return{compatible:true,result,inventory:result.inventories.find(item=>item.practitionerId===profile.id)||inventario||null,diagnostics:result.diagnostics};
}

/** @param {any} [input] */
export function processRealConclusaoConquista(input={}){
  const {storage,profile,access,completionResult: conclusaoResult,history,catalog: catalogo,exerciseCatalog: catalogoExercicios,now=()=>new Date().toISOString()}=input;
  if(!isEligibleRealPerfilConquista(profile))return{processed:false,reason:"profile_not_eligible",diagnostics:[]};
  if(!isAuthorizedRealConquistaSession(access,profile))return{processed:false,reason:"session_not_authorized",diagnostics:[]};
  const entry=conclusaoResult?.applied===true?conclusaoResult.entry:null;
  if(!entry||typeof entry.id!=="string"||!entry.id||!civilDate(entry.date)||!validTimestamp(entry.completedAt))return{processed:false,reason:"completion_not_valid",diagnostics:[]};
  if(!committedPerfilEntry(profile,history,entry.id))return{processed:false,reason:"completion_not_committed",diagnostics:[]};
  try{
    const ativacoes=readRealAtivacoesConquista(storage);if(!ativacoes.compatible)return{processed:false,reason:"activation_storage_incompatible",diagnostics:ativacoes.diagnostics};
    let ativacao=ativacoes.document.activations.find(item=>item.practitionerId===profile.id)||null,ativacaoWritten=false;
    if(!ativacao){const createdAt=now();if(!validTimestamp(createdAt))return{processed:false,reason:"timestamp_invalid",diagnostics:[]};ativacao={schemaVersion:REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION,practitionerId:profile.id,activationCivilDate:entry.date,activationWorkoutEntryId:entry.id,createdAt};const document={schemaVersion:REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION,activations:[...ativacoes.document.activations,ativacao].sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId))};ativacaoWritten=writeChanged(storage,REAL_ATIVACOES_CONQUISTA_STORAGE_KEY,document,ativacoes.raw);}
    const inventarios=readInventarios(storage);if(!inventarios.compatible)return{processed:false,reason:"inventory_storage_incompatible",activationWritten: ativacaoWritten,diagnostics:inventarios.diagnostics};
    const existing=inventarios.document.inventories.find(item=>item.practitionerId===profile.id)||null,evaluated=evaluateActivatedPerfil({profile,activation: ativacao,inventory:existing,history,catalog: catalogo,exerciseCatalog: catalogoExercicios});
    if(!evaluated.compatible)return{processed:false,reason:"activation_anchor_missing",activationWritten: ativacaoWritten,diagnostics:evaluated.diagnostics};
    if(!evaluated.inventory)return{processed:true,activationWritten: ativacaoWritten,inventoryWritten:false,activation:clone(ativacao),diagnostics:evaluated.diagnostics};
    const next=replaceInventario(inventarios.document,evaluated.inventory),inventarioWritten=writeChanged(storage,INVENTARIO_CONQUISTAS_STORAGE_KEY,next,inventarios.raw);
    return{processed:true,activationWritten: ativacaoWritten,inventoryWritten: inventarioWritten,activation:clone(ativacao),inventory:clone(evaluated.inventory),diagnostics:evaluated.diagnostics};
  }catch{return{processed:false,reason:"persistence_failed",diagnostics:[diagnostic("storage_write_failed")]};}
}

/** @param {any} [input] */
export function hydrateRealConquistaPersistence(input={}){
  const {storage,profiles: perfis=[],history={},catalog: catalogo,exerciseCatalog: catalogoExercicios=[]}=input;
  const eligible=(Array.isArray(perfis)?perfis:[]).filter(isEligibleRealPerfilConquista);
  try{
    const ativacoes=readRealAtivacoesConquista(storage),inventarios=readInventarios(storage),diagnostics=[...ativacoes.diagnostics,...inventarios.diagnostics];
    if(!ativacoes.compatible||!inventarios.compatible)return{processedProfileIds:[],inventoryWritten:false,diagnostics};
    let next=inventarios.document;const processedPerfilIds=[];
    for(const ativacao of ativacoes.document.activations){const profile=eligible.find(item=>item.id===ativacao.practitionerId);if(!profile)continue;const existing=next.inventories.find(item=>item.practitionerId===profile.id)||null,evaluated=evaluateActivatedPerfil({profile,activation: ativacao,inventory:existing,history,catalog: catalogo,exerciseCatalog: catalogoExercicios});diagnostics.push(...evaluated.diagnostics);if(!evaluated.compatible)continue;if(evaluated.inventory)next=replaceInventario(next,evaluated.inventory);processedPerfilIds.push(profile.id);}
    const inventarioWritten=processedPerfilIds.length>0&&writeChanged(storage,INVENTARIO_CONQUISTAS_STORAGE_KEY,next,inventarios.raw);return{processedProfileIds: processedPerfilIds,inventoryWritten: inventarioWritten,diagnostics};
  }catch{return{processedProfileIds:[],inventoryWritten:false,diagnostics:[diagnostic("storage_write_failed")]};}
}
