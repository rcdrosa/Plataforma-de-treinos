import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir,readFile } from "node:fs/promises";
import test from "node:test";
import {
  SPECIAL_ACHIEVEMENT_CATEGORY,
  SPECIAL_ACHIEVEMENT_DB_NAME,
  SPECIAL_ACHIEVEMENT_MAX_PNG_BYTES,
  SPECIAL_ACHIEVEMENT_SCHEMA_VERSION,
  SPECIAL_ACHIEVEMENT_STORE_NAME,
  canManageSpecialAchievements,
  createMemorySpecialAchievementBackend,
  createSpecialAchievementRepository,
  filterSpecialAchievements,
  prepareSpecialAchievementCreation,
  prepareSpecialAchievementDeletion,
  prepareSpecialAchievementImageReplacement,
  prepareSpecialAchievementStatus,
  specialAchievementIdentityKey,
  validateSpecialAchievementPng,
  validateSpecialAchievementRecord,
} from "../app/special-achievements.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const access={role:"guild-master",hasManagementPermission:true,authenticated:true,panelAuthorized:true};
function pngFile({width=1024,height=1024,type="image/png",name="emblema.png",padding=0}={}) {
  const bytes=new Uint8Array(33+padding),view=new DataView(bytes.buffer);bytes.set([137,80,78,71,13,10,26,10]);view.setUint32(8,13);bytes.set([73,72,68,82],12);view.setUint32(16,width);view.setUint32(20,height);bytes[24]=8;bytes[25]=6;
  const file=new Blob([bytes],{type});Object.defineProperty(file,"name",{value:name});return{file,bytes};
}
const decode=({width=1024,height=1024,hasTransparency=true}={})=>async()=>({width,height,hasTransparency});
async function validatedImage(options={},decoded={}) {const {file}=pngFile(options),result=await validateSpecialAchievementPng(file,{decodePng:decode(decoded)});assert.equal(result.valid,true);return result.image;}
const input=(edition="2026")=>({name:"8848 — Morro do Cristo",edition,description:"Conquista especial de uma edição oficial da academia."});
async function savedRecord({edition="2026",everGranted=false}={}) {const image=await validatedImage(),result=prepareSpecialAchievementCreation({access,records:[],input:input(edition),image,idFactory:()=>`special-achievement:test-${edition}`,now:()=>"2026-08-30T12:00:00.000Z"});assert.equal(result.applied,true);return{...result.record,everGranted};}

test("acesso exige simultaneamente papel, permissão, autenticação e painel autorizado",()=>{
  assert.equal(canManageSpecialAchievements(access),true);
  for(const variant of [{...access,role:"counselor"},{...access,role:"practitioner"},{...access,role:"Mestre"},{...access,hasManagementPermission:false},{...access,authenticated:false},{...access,panelAuthorized:false}])assert.equal(canManageSpecialAchievements(variant),false);
});

test("criação válida gera ID injetável estável e categoria special",async()=>{
  const image=await validatedImage(),result=prepareSpecialAchievementCreation({access,records:[],input:input(),image,idFactory:()=>"special-achievement:deterministic",now:()=>"2026-08-30T12:00:00.000Z"});
  assert.equal(result.applied,true);assert.equal(result.record.id,"special-achievement:deterministic");assert.equal(result.record.category,SPECIAL_ACHIEVEMENT_CATEGORY);assert.equal(result.record.schemaVersion,1);assert.equal(result.record.everGranted,false);assert.deepEqual(validateSpecialAchievementRecord(result.record),[]);
});

test("nome e edição duplicados são rejeitados ignorando caixa, acentos e espaços",async()=>{
  const existing=await savedRecord(),image=await validatedImage(),duplicate=prepareSpecialAchievementCreation({access,records:[existing],input:{...input(),name:"  8848  — MORRO DO CRISTO ",edition:"  2026  "},image});
  assert.equal(specialAchievementIdentityKey(" Edição Á "," 2026 "),specialAchievementIdentityKey("edição a","2026"));assert.equal(duplicate.reason,"duplicate");
});

test("mesmo nome pode existir em edições diferentes",async()=>{
  const existing=await savedRecord(),image=await validatedImage(),next=prepareSpecialAchievementCreation({access,records:[existing],input:input("2027"),image,idFactory:()=>"special-achievement:2027",now:()=>"2026-08-30T12:00:01.000Z"});assert.equal(next.applied,true);
});

test("assinatura e MIME são verificados no arquivo real",async()=>{
  const fake=pngFile();new Uint8Array(await fake.file.arrayBuffer())[0]=0;
  const wrongSignatureFile=new Blob([new Uint8Array(33)],{type:"image/png"});Object.defineProperty(wrongSignatureFile,"name",{value:"falso.png"});
  assert.equal((await validateSpecialAchievementPng(wrongSignatureFile,{decodePng:decode()})).reason,"signature-invalid");
  for(const [type,name,reason] of [["image/jpeg","foto.jpg","file-invalid"],["image/webp","arte.webp","file-invalid"],["image/svg+xml","arte.svg","file-invalid"],["image/jpeg","renomeado.png","mime-invalid"]]){const file=pngFile({type,name}).file;assert.equal((await validateSpecialAchievementPng(file,{decodePng:decode()})).reason,reason);}
});

test("decodificação inválida, dimensão incorreta e ausência real de transparência são rejeitadas",async()=>{
  assert.equal((await validateSpecialAchievementPng(pngFile().file,{decodePng:async()=>{throw new Error("invalid")}})).reason,"decode-invalid");
  assert.equal((await validateSpecialAchievementPng(pngFile({width:512,height:512}).file,{decodePng:decode({width:512,height:512})})).reason,"dimensions-invalid");
  assert.equal((await validateSpecialAchievementPng(pngFile().file,{decodePng:decode({hasTransparency:false})})).reason,"transparency-required");
});

test("arquivo acima de 5 MB é rejeitado antes da decodificação",async()=>{
  const file=pngFile({padding:SPECIAL_ACHIEVEMENT_MAX_PNG_BYTES}).file;assert.equal((await validateSpecialAchievementPng(file,{decodePng:decode()})).reason,"size-invalid");
});

test("bytes originais e SHA-256 correto são preservados",async()=>{
  const {file,bytes}=pngFile({padding:17}),result=await validateSpecialAchievementPng(file,{decodePng:decode()}),stored=new Uint8Array(await result.image.blob.arrayBuffer()),expected=createHash("sha256").update(bytes).digest("hex");
  assert.deepEqual(stored,bytes);assert.equal(result.image.sha256,expected);assert.equal(result.image.size,bytes.length);
});

test("persistência usa banco e store IndexedDB exclusivos e nunca localStorage",async()=>{
  const source=await readFile(new URL("../app/special-achievements.mjs",import.meta.url),"utf8");assert.equal(SPECIAL_ACHIEVEMENT_DB_NAME,"rpg-terra-special-achievements-v1");assert.equal(SPECIAL_ACHIEVEMENT_STORE_NAME,"definitions");assert.equal(SPECIAL_ACHIEVEMENT_SCHEMA_VERSION,1);assert.match(source,/indexedDB|createObjectStore|readwrite/);assert.doesNotMatch(source,/localStorage|sessionStorage|base64|data:image|Supabase|fetch\(/i);
});

test("abrir, pesquisar, filtrar e cancelar não produzem escrita",async()=>{
  const active=await savedRecord(),archived={...await savedRecord({edition:"2027"}),status:"archived"},backend=createMemorySpecialAchievementBackend([active,archived]),repository=createSpecialAchievementRepository({backend});
  const listed=await repository.list({access});assert.equal(listed.records.length,2);assert.equal(filterSpecialAchievements(listed.records,{search:"morro",status:"active"}).length,1);assert.equal(filterSpecialAchievements(listed.records,{search:"2027",status:"archived"}).length,1);assert.equal(backend.writes,0);
});

test("acesso forjado e ações sem confirmação são barrados antes do armazenamento",async()=>{
  const backend={readAll:async()=>{throw new Error("storage-touched")},mutate:async()=>{throw new Error("storage-touched")}},repository=createSpecialAchievementRepository({backend}),forged={...access,panelAuthorized:false};
  assert.equal((await repository.list({access:forged})).authorized,false);assert.equal((await repository.edit({access:forged,id:"x",input:input()})).reason,"forbidden");assert.equal((await repository.setStatus({access,id:"x",status:"archived"})).reason,"confirmation-required");assert.equal((await repository.remove({access,id:"x"})).reason,"confirmation-required");
});

test("criação somente persiste depois da confirmação explícita",async()=>{
  const image=await validatedImage(),backend=createMemorySpecialAchievementBackend(),repository=createSpecialAchievementRepository({backend}),draft={access,input:input(),image,decodePng:decode(),idFactory:()=>"special-achievement:confirmed",now:()=>"2026-08-30T12:00:00.000Z"};
  const blocked=await repository.create(draft);assert.equal(blocked.reason,"confirmation-required");assert.equal(backend.writes,0);assert.equal(backend.snapshot().length,0);
  const created=await repository.create({...draft,confirmed:true});assert.equal(created.applied,true);assert.equal(backend.writes,1);assert.equal(backend.snapshot().length,1);
});

test("conteúdo idêntico não escreve e edição preserva ID, createdAt e categoria",async()=>{
  const record=await savedRecord(),backend=createMemorySpecialAchievementBackend([record]),repository=createSpecialAchievementRepository({backend}),unchanged=await repository.edit({access,id:record.id,input:input()});
  assert.equal(unchanged.reason,"unchanged");assert.equal(backend.writes,0);
  const edited=await repository.edit({access,id:record.id,input:{...input(),description:"Descrição revisada."},now:()=>"2026-08-31T12:00:00.000Z"}),next=backend.snapshot()[0];assert.equal(edited.applied,true);assert.equal(next.id,record.id);assert.equal(next.createdAt,record.createdAt);assert.equal(next.category,"special");assert.equal(next.updatedAt,"2026-08-31T12:00:00.000Z");
});

test("substituição exige confirmação e troca Blob atomicamente",async()=>{
  const record=await savedRecord(),image=await validatedImage({padding:20}),blocked=prepareSpecialAchievementImageReplacement({access,record,image});assert.equal(blocked.reason,"confirmation-required");
  const backend=createMemorySpecialAchievementBackend([record]),repository=createSpecialAchievementRepository({backend}),changed=await repository.replaceImage({access,id:record.id,image,decodePng:decode(),confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"});assert.equal(changed.applied,true);assert.equal(backend.snapshot()[0].imageSha256,image.sha256);assert.notEqual(backend.snapshot()[0].imageSha256,record.imageSha256);
});

test("falha transacional na substituição preserva integralmente imagem anterior",async()=>{
  const record=await savedRecord(),image=await validatedImage({padding:30}),backend=createMemorySpecialAchievementBackend([record],{failWrites:true}),repository=createSpecialAchievementRepository({backend});await assert.rejects(()=>repository.replaceImage({access,id:record.id,image,decodePng:decode(),confirmed:true}));const after=backend.snapshot()[0];assert.equal(after.imageSha256,record.imageSha256);assert.deepEqual(new Uint8Array(await after.imageBlob.arrayBuffer()),new Uint8Array(await record.imageBlob.arrayBuffer()));
});

test("arquivamento e restauração confirmados reutilizam o mesmo ID",async()=>{
  const record=await savedRecord(),backend=createMemorySpecialAchievementBackend([record]),repository=createSpecialAchievementRepository({backend});assert.equal(prepareSpecialAchievementStatus({access,record,status:"archived"}).reason,"confirmation-required");await repository.setStatus({access,id:record.id,status:"archived",confirmed:true});assert.equal(backend.snapshot()[0].status,"archived");await repository.setStatus({access,id:record.id,status:"active",confirmed:true});assert.equal(backend.snapshot()[0].status,"active");assert.equal(backend.snapshot()[0].id,record.id);assert.equal(backend.snapshot().length,1);
});

test("exclusão forte funciona somente quando everGranted é false",async()=>{
  const record=await savedRecord();assert.equal(prepareSpecialAchievementDeletion({access,record,confirmed:true,confirmationName:"nome errado"}).reason,"confirmation-required");const backend=createMemorySpecialAchievementBackend([record]),repository=createSpecialAchievementRepository({backend});assert.equal((await repository.remove({access,id:record.id,confirmed:true,confirmationName:record.name})).applied,true);assert.equal(backend.snapshot().length,0);
  const granted=await savedRecord({everGranted:true});assert.equal(prepareSpecialAchievementDeletion({access,record:granted,confirmed:true,confirmationName:granted.name}).reason,"ever-granted");
});

test("duas criações simultâneas equivalentes geram no máximo um registro",async()=>{
  const image=await validatedImage(),backend=createMemorySpecialAchievementBackend(),repository=createSpecialAchievementRepository({backend}),args={access,input:input(),image,decodePng:decode(),idFactory:()=>"special-achievement:double",now:()=>"2026-08-30T12:00:00.000Z",confirmed:true},results=await Promise.all([repository.create(args),repository.create(args)]);assert.equal(results.filter(item=>item.applied).length,1);assert.equal(results.find(item=>!item.applied).reason,"duplicate");assert.equal(backend.snapshot().length,1);
});

test("falha de transação não cria registro parcial",async()=>{
  const image=await validatedImage(),backend=createMemorySpecialAchievementBackend([],{failWrites:true}),repository=createSpecialAchievementRepository({backend});await assert.rejects(()=>repository.create({access,input:input(),image,decodePng:decode(),idFactory:()=>"special-achievement:failure",now:()=>"2026-08-30T12:00:00.000Z",confirmed:true}));assert.equal(backend.snapshot().length,0);
});

test("documentos inválidos e versões futuras são isolados e preservados",async()=>{
  const valid=await savedRecord(),invalid={...valid,id:"invalid"},future={...valid,id:"special-achievement:future",schemaVersion:99},backend=createMemorySpecialAchievementBackend([invalid,future]),repository=createSpecialAchievementRepository({backend}),before=backend.snapshot(),listed=await repository.list({access});assert.equal(listed.records.length,0);assert.equal(listed.incompatible.length,2);assert.deepEqual(backend.snapshot(),before);assert.equal(backend.writes,0);assert.equal((await repository.edit({access,id:future.id,input:input()})).reason,"record-incompatible");
});

test("domínio especial não toca catálogo, inventários, concessões ou progresso",async()=>{
  const source=await readFile(new URL("../app/special-achievements.mjs",import.meta.url),"utf8");assert.doesNotMatch(source,/rpg-terra-achievement-catalog-v1|rpg-terra-achievement-inventory-v1|rpg-terra-test-achievement-activations-v1|grantAchievement|awardAchievement|processTestAchievementCompletion|evaluateAchievementEngine|evaluatorActivationDate|xpGranted|ranking|workoutHistory/i);
});

test("UI exige autorização composta, mantém divisões separadas e gerencia URLs com ciclo de vida",async()=>{
  const [page,master,special,blobImage]=await Promise.all(["../app/page.tsx","../components/achievements/MasterAchievementLibrary.tsx","../components/achievements/SpecialAchievementLibrary.tsx","../components/achievements/SpecialAchievementBlobImage.tsx"].map(url=>url==="../app/page.tsx"?readAppSource():readFile(new URL(url,import.meta.url),"utf8")));
  assert.match(page,/currentRole === "guild-master" && trainerAuthorized && can\(currentRole,"achievements:manage"\)/);assert.match(master,/Automáticas/);assert.match(master,/Especiais/);assert.match(special,/Nova conquista especial/);assert.match(blobImage,/URL\.revokeObjectURL/);assert.match(special,/event\.key==="Escape"/);assert.match(special,/aria-modal="true"/);assert.match(special,/disabled=\{busy\}/);assert.doesNotMatch(special,/toast|grantAchievement|awardAchievement|sessionStorage|dangerouslySetInnerHTML/i);assert.match(special,/initializeAchievementNotificationBaseline/);assert.match(special,/reconcileAchievementNotifications/);
});

test("layout especial é responsivo e possui cartões, foco e controles legíveis",async()=>{
  const css=await readFile(new URL("../app/globals.css",import.meta.url),"utf8");assert.match(css,/\.special-achievement-grid\{display:grid;grid-template-columns:repeat\(3/);assert.match(css,/@media\(max-width:1050px\).*special-achievement-grid/);assert.match(css,/@media\(max-width:680px\).*special-achievement-toolbar.*special-achievement-grid/s);assert.match(css,/:focus-visible/);
});

test("os 83 PNGs aprovados permanecem com o hash agregado byte a byte",async()=>{
  const root=new URL("../public/achievements/v1/",import.meta.url);
  async function files(directory){const entries=await readdir(directory,{withFileTypes:true}),result=[];for(const entry of entries){const child=new URL(entry.name+(entry.isDirectory()?"/":""),directory);if(entry.isDirectory())result.push(...await files(child));else result.push(child);}return result;}
  const assets=(await files(root)).sort((a,b)=>a.pathname.localeCompare(b.pathname));assert.equal(assets.length,83);assert.equal(assets.every(item=>item.pathname.endsWith(".png")),true);const lines=[];for(const asset of assets){const bytes=await readFile(asset),relative=decodeURIComponent(asset.pathname.split("/public/achievements/v1/")[1]);lines.push(`${relative}:${createHash("sha256").update(bytes).digest("hex")}`);}assert.equal(createHash("sha256").update(lines.join("\n")).digest("hex"),"b98d6f763fad337eb997201d798a4daf8fb0483ba9a4f292c5e086dc4660d5f8");
});
