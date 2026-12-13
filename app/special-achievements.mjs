export const CONQUISTA_ESPECIAL_DB_NAME="rpg-terra-special-achievements-v1";
/** Conexão IndexedDB do app: fecha quando outra aba pede versão nova (senão a outra aba fica bloqueada). */
export function closeOnVersionChange(db){if(db&&typeof db==="object")db.onversionchange=()=>{try{db.close();}catch{/* já fechada */}};return db;}
export const CONQUISTA_ESPECIAL_STORE_NAME="definitions";
export const CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME="grants";
export const CONQUISTA_ESPECIAL_DATABASE_VERSION=2;
export const CONQUISTA_ESPECIAL_SCHEMA_VERSION=1;
export const CATEGORIA_CONQUISTA_ESPECIAL="special";
export const CONQUISTA_ESPECIAL_NOME_LIMIT=80;
export const EDICAO_CONQUISTA_ESPECIAL_LIMIT=40;
export const CONQUISTA_ESPECIAL_DESCRIPTION_LIMIT=300;
export const CONQUISTA_ESPECIAL_MAX_PNG_BYTES=5*1024*1024;

const PNG_SIGNATURE=Object.freeze([137,80,78,71,13,10,26,10]);
const clean=value=>String(value??"").trim().replace(/\s+/g," ");
export const normalizeConquistaEspecialIdentity=value=>clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR");
export const conquistaEspecialIdentityKey=(name,edicao)=>`${normalizeConquistaEspecialIdentity(name)}\u0000${normalizeConquistaEspecialIdentity(edicao)}`;
const isBlob=value=>typeof Blob!=="undefined"&&value instanceof Blob;
const validDate=value=>typeof value==="string"&&!Number.isNaN(Date.parse(value));
const clone=value=>structuredClone(value);

export function canManageConquistasEspeciais(access={}) {
  return access.role==="guild-master"&&access.hasManagementPermission===true&&access.authenticated===true&&access.panelAuthorized===true;
}

export function validateRegistroConquistaEspecial(registro) {
  const errors=[];
  if(registro?.schemaVersion!==CONQUISTA_ESPECIAL_SCHEMA_VERSION)errors.push("schema.unsupported");
  if(typeof registro?.id!=="string"||!registro.id.startsWith("special-achievement:"))errors.push("id.invalid");
  if(registro?.category!==CATEGORIA_CONQUISTA_ESPECIAL)errors.push("category.invalid");
  if(!clean(registro?.name)||clean(registro?.name).length>CONQUISTA_ESPECIAL_NOME_LIMIT)errors.push("name.invalid");
  if(!clean(registro?.edition)||clean(registro?.edition).length>EDICAO_CONQUISTA_ESPECIAL_LIMIT)errors.push("edition.invalid");
  if(!clean(registro?.description)||clean(registro?.description).length>CONQUISTA_ESPECIAL_DESCRIPTION_LIMIT)errors.push("description.invalid");
  if(!["active","archived"].includes(registro?.status))errors.push("status.invalid");
  if(!isBlob(registro?.imageBlob))errors.push("image.blob.invalid");
  if(registro?.imageMime!=="image/png"||registro?.imageWidth!==1024||registro?.imageHeight!==1024)errors.push("image.metadata.invalid");
  if(!Number.isInteger(registro?.imageSize)||registro.imageSize<1||registro.imageSize>CONQUISTA_ESPECIAL_MAX_PNG_BYTES||registro.imageBlob?.size!==registro.imageSize)errors.push("image.size.invalid");
  if(typeof registro?.imageSha256!=="string"||!/^[a-f0-9]{64}$/.test(registro.imageSha256))errors.push("image.sha256.invalid");
  if(!validDate(registro?.createdAt)||!validDate(registro?.updatedAt))errors.push("timestamp.invalid");
  if(typeof registro?.everGranted!=="boolean")errors.push("ever-granted.invalid");
  return errors;
}

export function validateConquistaEspecialFields(input={}) {
  const name=clean(input.name),edicao=clean(input.edition),description=clean(input.description),errors=[];
  if(!name||name.length>CONQUISTA_ESPECIAL_NOME_LIMIT)errors.push("name.invalid");
  if(!edicao||edicao.length>EDICAO_CONQUISTA_ESPECIAL_LIMIT)errors.push("edition.invalid");
  if(!description||description.length>CONQUISTA_ESPECIAL_DESCRIPTION_LIMIT)errors.push("description.invalid");
  return {valid:errors.length===0,errors,value:{name,edition: edicao,description}};
}

const duplicateExists=(registros,fields,exceptId)=>registros.some(registro=>registro.id!==exceptId&&validateRegistroConquistaEspecial(registro).length===0&&conquistaEspecialIdentityKey(registro.name,registro.edition)===conquistaEspecialIdentityKey(fields.name,fields.edition));
const defaultId=()=>`special-achievement:${globalThis.crypto.randomUUID()}`;
const defaultNow=()=>new Date().toISOString();

export function prepareConquistaEspecialCreation({access,records: registros=[],input,image,idFactory=defaultId,now=defaultNow}={}) {
  if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};
  const fields=validateConquistaEspecialFields(input);
  if(!fields.valid)return{applied:false,reason:"fields-invalid",errors:fields.errors};
  if(duplicateExists(registros,fields.value))return{applied:false,reason:"duplicate"};
  if(!image?.validated||!isBlob(image.blob)||image.mime!=="image/png"||image.width!==1024||image.height!==1024||image.size!==image.blob.size||image.size>CONQUISTA_ESPECIAL_MAX_PNG_BYTES||!/^[a-f0-9]{64}$/.test(image.sha256||""))return{applied:false,reason:"image-invalid"};
  const timestamp=now(),id=idFactory();
  if(typeof id!=="string"||!id.startsWith("special-achievement:")||!validDate(timestamp))return{applied:false,reason:"identity-invalid"};
  const registro={schemaVersion:CONQUISTA_ESPECIAL_SCHEMA_VERSION,id,category:CATEGORIA_CONQUISTA_ESPECIAL,...fields.value,status:"active",imageBlob:image.blob,imageFileName:image.fileName,imageMime:image.mime,imageSize:image.size,imageWidth:image.width,imageHeight:image.height,imageSha256:image.sha256,createdAt:timestamp,updatedAt:timestamp,everGranted:false};
  const errors=validateRegistroConquistaEspecial(registro);
  return errors.length?{applied:false,reason:"record-invalid",errors}:{applied:true,record: registro};
}

export function prepareConquistaEspecialEdit({access,records: registros=[],record: registro,input,now=defaultNow}={}) {
  if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};
  if(validateRegistroConquistaEspecial(registro).length)return{applied:false,reason:"record-incompatible"};
  const fields=validateConquistaEspecialFields(input);
  if(!fields.valid)return{applied:false,reason:"fields-invalid",errors:fields.errors};
  if(duplicateExists(registros,fields.value,registro.id))return{applied:false,reason:"duplicate"};
  if(fields.value.name===registro.name&&fields.value.edition===registro.edition&&fields.value.description===registro.description)return{applied:false,reason:"unchanged"};
  return{applied:true,record:{...registro,...fields.value,updatedAt:now()}};
}

export function prepareConquistaEspecialImageReplacement({access,record: registro,image,confirmed=false,now=defaultNow}={}) {
  if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};
  if(validateRegistroConquistaEspecial(registro).length)return{applied:false,reason:"record-incompatible"};
  if(!confirmed)return{applied:false,reason:"confirmation-required"};
  if(!image?.validated||!isBlob(image.blob)||image.mime!=="image/png"||image.width!==1024||image.height!==1024||image.size!==image.blob.size||image.size>CONQUISTA_ESPECIAL_MAX_PNG_BYTES||!/^[a-f0-9]{64}$/.test(image.sha256||""))return{applied:false,reason:"image-invalid"};
  if(image.sha256===registro.imageSha256&&image.size===registro.imageSize)return{applied:false,reason:"unchanged"};
  return{applied:true,record:{...registro,imageBlob:image.blob,imageFileName:image.fileName,imageMime:image.mime,imageSize:image.size,imageWidth:image.width,imageHeight:image.height,imageSha256:image.sha256,updatedAt:now()}};
}

export function prepareConquistaEspecialStatus({access,record: registro,status,confirmed=false,now=defaultNow}={}) {
  if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};
  if(validateRegistroConquistaEspecial(registro).length)return{applied:false,reason:"record-incompatible"};
  if(!["active","archived"].includes(status))return{applied:false,reason:"status-invalid"};
  if(!confirmed)return{applied:false,reason:"confirmation-required"};
  if(registro.status===status)return{applied:false,reason:"unchanged"};
  return{applied:true,record:{...registro,status,updatedAt:now()}};
}

export function prepareConquistaEspecialDeletion({access,record: registro,confirmed=false,confirmationName=""}={}) {
  if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};
  if(validateRegistroConquistaEspecial(registro).length)return{applied:false,reason:"record-incompatible"};
  if(registro.everGranted===true)return{applied:false,reason:"ever-granted"};
  if(!confirmed||clean(confirmationName)!==registro.name)return{applied:false,reason:"confirmation-required"};
  return{applied:true,id:registro.id};
}

function pngHeader(bytes) {
  if(!(bytes instanceof Uint8Array)||bytes.length<33||PNG_SIGNATURE.some((value,index)=>bytes[index]!==value))return{valid:false,reason:"signature-invalid"};
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),length=view.getUint32(8),type=String.fromCharCode(...bytes.slice(12,16));
  if(length!==13||type!=="IHDR")return{valid:false,reason:"header-invalid"};
  return{valid:true,width:view.getUint32(16),height:view.getUint32(20),colorType:bytes[25]};
}

async function browserDecodePng(blob) {
  if(typeof createImageBitmap!=="function"||typeof document==="undefined")throw new Error("decoder-unavailable");
  const bitmap=await createImageBitmap(blob);
  try{
    const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;
    const context=canvas.getContext("2d",{willReadFrequently:true});if(!context)throw new Error("decoder-unavailable");
    context.drawImage(bitmap,0,0);const pixels=context.getImageData(0,0,bitmap.width,bitmap.height).data;
    let hasTransparency=false;for(let index=3;index<pixels.length;index+=4)if(pixels[index]<255){hasTransparency=true;break;}
    return{width:bitmap.width,height:bitmap.height,hasTransparency};
  }finally{bitmap.close();}
}

const sha256=async bytes=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",bytes))).map(value=>value.toString(16).padStart(2,"0")).join("");

export async function validateConquistaEspecialPng(file,{decodePng=browserDecodePng,hashBytes=sha256}={}) {
  if(!isBlob(file)||typeof file.name!=="string"||!file.name.toLocaleLowerCase("pt-BR").endsWith(".png"))return{valid:false,reason:"file-invalid"};
  if(file.type!=="image/png")return{valid:false,reason:"mime-invalid"};
  if(file.size<1||file.size>CONQUISTA_ESPECIAL_MAX_PNG_BYTES)return{valid:false,reason:"size-invalid"};
  const buffer=await file.arrayBuffer(),bytes=new Uint8Array(buffer),header=pngHeader(bytes);
  if(!header.valid)return{valid:false,reason:header.reason};
  let decoded;try{decoded=await decodePng(file);}catch{return{valid:false,reason:"decode-invalid"};}
  if(decoded?.width!==1024||decoded?.height!==1024||header.width!==1024||header.height!==1024)return{valid:false,reason:"dimensions-invalid"};
  if(decoded.hasTransparency!==true)return{valid:false,reason:"transparency-required"};
  const digest=await hashBytes(buffer);
  return{valid:true,image:{validated:true,blob:file,fileName:file.name,mime:file.type,size:file.size,width:decoded.width,height:decoded.height,sha256:digest}};
}

const requestResult=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error("indexeddb-request-failed"));});
const transactionDone=transaction=>new Promise((resolve,reject)=>{transaction.oncomplete=()=>resolve();transaction.onabort=()=>reject(transaction.error||new Error("indexeddb-transaction-aborted"));transaction.onerror=()=>reject(transaction.error||new Error("indexeddb-transaction-failed"));});

async function databaseInfo(factory) {
  if(typeof factory?.databases==="function")return(await factory.databases()).find(item=>item.name===CONQUISTA_ESPECIAL_DB_NAME)||null;
  return new Promise((resolve,reject)=>{let missing=false;const request=factory.open(CONQUISTA_ESPECIAL_DB_NAME);request.onupgradeneeded=()=>{missing=true;request.transaction.abort();};request.onsuccess=()=>{const db=closeOnVersionChange(request.result),info={name:db.name,version:db.version};db.close();resolve(info);};request.onerror=()=>missing?resolve(null):reject(request.error||new Error("indexeddb-open-failed"));request.onblocked=()=>reject(new Error("indexeddb-blocked"));});
}

async function openDatabase(factory,{create=false}={}) {
  if(!factory)throw new Error("indexeddb-unavailable");
  const info=await databaseInfo(factory);
  if(!info&&!create)return null;
  if(info?.version>CONQUISTA_ESPECIAL_DATABASE_VERSION)throw Object.assign(new Error("schema-future"),{code:"schema-future"});
  return new Promise((resolve,reject)=>{const request=factory.open(CONQUISTA_ESPECIAL_DB_NAME,CONQUISTA_ESPECIAL_DATABASE_VERSION);request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(CONQUISTA_ESPECIAL_STORE_NAME))db.createObjectStore(CONQUISTA_ESPECIAL_STORE_NAME,{keyPath:"id"});if(!db.objectStoreNames.contains(CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME)){const concessoes=db.createObjectStore(CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME,{keyPath:"id"});concessoes.createIndex("achievementPractitioner",["achievementId","practitionerId"],{unique:true});}};request.onsuccess=()=>{const db=closeOnVersionChange(request.result);if(!db.objectStoreNames.contains(CONQUISTA_ESPECIAL_STORE_NAME)||!db.objectStoreNames.contains(CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME)){db.close();reject(Object.assign(new Error("store-missing"),{code:"store-missing"}));return;}resolve(db);};request.onerror=()=>reject(request.error||new Error("indexeddb-open-failed"));request.onblocked=()=>reject(new Error("indexeddb-blocked"));});
}

export function createIndexedDbConquistaEspecialBackend(factory=globalThis.indexedDB) {
  return{
    async readAll(){const db=await openDatabase(factory);if(!db)return[];try{const transaction=db.transaction(CONQUISTA_ESPECIAL_STORE_NAME,"readonly"),registros=await requestResult(transaction.objectStore(CONQUISTA_ESPECIAL_STORE_NAME).getAll());await transactionDone(transaction);return registros;}finally{db.close();}},
    async mutate(operation){const db=await openDatabase(factory,{create:true});try{const transaction=db.transaction(CONQUISTA_ESPECIAL_STORE_NAME,"readwrite"),store=transaction.objectStore(CONQUISTA_ESPECIAL_STORE_NAME),registros=await requestResult(store.getAll());let prepared;try{prepared=await operation(registros);}catch(error){transaction.abort();throw error;}if(prepared?.write?.type==="add")await requestResult(store.add(prepared.write.record));if(prepared?.write?.type==="put")await requestResult(store.put(prepared.write.record));if(prepared?.write?.type==="delete")await requestResult(store.delete(prepared.write.id));await transactionDone(transaction);return prepared?.result;}finally{db.close();}},
    async readState(){const db=await openDatabase(factory);if(!db)return{definitions:[],grants:[]};try{const transaction=db.transaction([CONQUISTA_ESPECIAL_STORE_NAME,CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME],"readonly"),definitions=await requestResult(transaction.objectStore(CONQUISTA_ESPECIAL_STORE_NAME).getAll()),concessoes=await requestResult(transaction.objectStore(CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME).getAll());await transactionDone(transaction);return{definitions,grants: concessoes};}finally{db.close();}},
    async mutateState(operation){const db=await openDatabase(factory,{create:true});try{const transaction=db.transaction([CONQUISTA_ESPECIAL_STORE_NAME,CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME],"readwrite"),definitionsStore=transaction.objectStore(CONQUISTA_ESPECIAL_STORE_NAME),concessoesStore=transaction.objectStore(CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME),definitions=await requestResult(definitionsStore.getAll()),concessoes=await requestResult(concessoesStore.getAll());let prepared;try{prepared=await operation({definitions,grants: concessoes});}catch(error){transaction.abort();throw error;}if(prepared?.definitionPut)await requestResult(definitionsStore.put(prepared.definitionPut));for(const concessao of prepared?.grantPuts||[])await requestResult(concessoesStore.put(concessao));await transactionDone(transaction);return prepared?.result;}finally{db.close();}},
  };
}

export function createMemoryConquistaEspecialBackend(initial=[],{failWrites=false,grants:initialConcessoes=[]}={}) {
  let registros=clone(initial),concessoes=clone(initialConcessoes),writes=0,queue=Promise.resolve();
  const enqueue=operation=>{const task=queue.then(operation);queue=task.then(()=>undefined,()=>undefined);return task;};
  return{get writes(){return writes;},snapshot:()=>clone(registros),grantSnapshot:()=>clone(concessoes),async readAll(){await queue;return clone(registros);},async readState(){await queue;return{definitions:clone(registros),grants:clone(concessoes)};},mutate(operation){return enqueue(async()=>{const prepared=await operation(clone(registros));if(prepared?.write){if(failWrites)throw new Error("transaction-failed");if(prepared.write.type==="add")registros.push(clone(prepared.write.record));if(prepared.write.type==="put")registros=registros.map(item=>item.id===prepared.write.record.id?clone(prepared.write.record):item);if(prepared.write.type==="delete")registros=registros.filter(item=>item.id!==prepared.write.id);writes++;}return prepared?.result;});},mutateState(operation){return enqueue(async()=>{const prepared=await operation({definitions:clone(registros),grants:clone(concessoes)});if(prepared?.definitionPut||(prepared?.grantPuts||[]).length){if(failWrites)throw new Error("transaction-failed");if(prepared.definitionPut)registros=registros.map(item=>item.id===prepared.definitionPut.id?clone(prepared.definitionPut):item);for(const concessao of prepared.grantPuts||[]){const index=concessoes.findIndex(item=>item.id===concessao.id);if(index<0)concessoes.push(clone(concessao));else concessoes[index]=clone(concessao);}writes++;}return prepared?.result;});}};
}

export function createConquistaEspecialRepository({backend=createIndexedDbConquistaEspecialBackend()}={}) {
  const list=async({access}={})=>{if(!canManageConquistasEspeciais(access))return{authorized:false,records:[],incompatible:[]};const raw=await backend.readAll(),registros=[],incompatible=[];for(const item of raw){const errors=validateRegistroConquistaEspecial(item);(errors.length?incompatible:registros).push(errors.length?{record:item,errors}:item);}return{authorized:true,records:registros.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id)),incompatible};};
  const create=async options=>{const {access,input,image,idFactory,now,confirmed=false,decodePng}=options||{};if(!confirmed)return{applied:false,reason:"confirmation-required"};const preflight=prepareConquistaEspecialCreation({access,records:[],input,image,idFactory:()=>"special-achievement:preflight",now:()=>"2026-01-01T00:00:00.000Z"});if(!preflight.applied)return preflight;const repeated=await validateConquistaEspecialPng(image.blob,{decodePng});if(!repeated.valid)return{applied:false,reason:"image-invalid",imageReason:repeated.reason};return backend.mutate(registros=>{const prepared=prepareConquistaEspecialCreation({access,records: registros,input,image:repeated.image,idFactory,now});return{write:prepared.applied?{type:"add",record:prepared.record}:null,result:prepared};});};
  const edit=async({access,id,input,now}={})=>{if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};return backend.mutate(registros=>{const registro=registros.find(item=>item.id===id),prepared=registro?prepareConquistaEspecialEdit({access,records: registros,record: registro,input,now}):{applied:false,reason:"not-found"};return{write:prepared.applied?{type:"put",record:prepared.record}:null,result:prepared};});};
  const replaceImage=async({access,id,image,confirmed,now,decodePng}={})=>{if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};if(!confirmed)return{applied:false,reason:"confirmation-required"};const repeated=await validateConquistaEspecialPng(image?.blob,{decodePng});if(!repeated.valid)return{applied:false,reason:"image-invalid",imageReason:repeated.reason};return backend.mutate(registros=>{const registro=registros.find(item=>item.id===id),prepared=registro?prepareConquistaEspecialImageReplacement({access,record: registro,image:repeated.image,confirmed,now}):{applied:false,reason:"not-found"};return{write:prepared.applied?{type:"put",record:prepared.record}:null,result:prepared};});};
  const setStatus=async({access,id,status,confirmed,now}={})=>{if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};if(!confirmed)return{applied:false,reason:"confirmation-required"};return backend.mutate(registros=>{const registro=registros.find(item=>item.id===id),prepared=registro?prepareConquistaEspecialStatus({access,record: registro,status,confirmed,now}):{applied:false,reason:"not-found"};return{write:prepared.applied?{type:"put",record:prepared.record}:null,result:prepared};});};
  const remove=async({access,id,confirmed,confirmationName}={})=>{if(!canManageConquistasEspeciais(access))return{applied:false,reason:"forbidden"};if(!confirmed)return{applied:false,reason:"confirmation-required"};return backend.mutate(registros=>{const registro=registros.find(item=>item.id===id),prepared=registro?prepareConquistaEspecialDeletion({access,record: registro,confirmed,confirmationName}):{applied:false,reason:"not-found"};return{write:prepared.applied?{type:"delete",id}:null,result:prepared};});};
  return{list,create,edit,replaceImage,setStatus,remove};
}

export function filterConquistasEspeciais(registros,{search="",status=""}={}) {
  const query=normalizeConquistaEspecialIdentity(search);
  return registros.filter(item=>!status||item.status===status).filter(item=>!query||[item.name,item.edition,item.description].some(value=>normalizeConquistaEspecialIdentity(value).includes(query)));
}
