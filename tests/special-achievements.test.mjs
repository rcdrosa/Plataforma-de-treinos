import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir,readFile } from "node:fs/promises";
import test from "node:test";
import {
  CATEGORIA_CONQUISTA_ESPECIAL,
  CONQUISTA_ESPECIAL_DB_NAME,
  CONQUISTA_ESPECIAL_MAX_PNG_BYTES,
  CONQUISTA_ESPECIAL_SCHEMA_VERSION,
  CONQUISTA_ESPECIAL_STORE_NAME,
  canManageConquistasEspeciais,
  createMemoryConquistaEspecialBackend,
  createConquistaEspecialRepository,
  filterConquistasEspeciais,
  prepareConquistaEspecialCreation,
  prepareConquistaEspecialDeletion,
  prepareConquistaEspecialImageReplacement,
  prepareConquistaEspecialStatus,
  conquistaEspecialIdentityKey,
  validateConquistaEspecialPng,
  validateRegistroConquistaEspecial,
} from "../src/funcionalidades/gamificacao/conquistas-especiais.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const access={role:"guild-master",hasManagementPermission:true,authenticated:true,panelAuthorized:true};
function pngFile({width=1024,height=1024,type="image/png",name="emblema.png",padding=0}={}) {
  const bytes=new Uint8Array(33+padding),view=new DataView(bytes.buffer);bytes.set([137,80,78,71,13,10,26,10]);view.setUint32(8,13);bytes.set([73,72,68,82],12);view.setUint32(16,width);view.setUint32(20,height);bytes[24]=8;bytes[25]=6;
  const file=new Blob([bytes],{type});Object.defineProperty(file,"name",{value:name});return{file,bytes};
}
const decode=({width=1024,height=1024,hasTransparency=true}={})=>async()=>({width,height,hasTransparency});
async function validatedImage(options={},decoded={}) {const {file}=pngFile(options),result=await validateConquistaEspecialPng(file,{decodePng:decode(decoded)});assert.equal(result.valid,true);return result.image;}
const input=(edicao="2026")=>({name:"8848 — Morro do Cristo",edition: edicao,description:"Conquista especial de uma edição oficial da academia."});
async function savedRegistro({edition: edicao="2026",everGranted: everConcedido=false}={}) {const image=await validatedImage(),result=prepareConquistaEspecialCreation({access,records:[],input:input(edicao),image,idFactory:()=>`special-achievement:test-${edicao}`,now:()=>"2026-08-30T12:00:00.000Z"});assert.equal(result.applied,true);return{...result.record,everGranted: everConcedido};}

test("acesso exige simultaneamente papel, permissão, autenticação e painel autorizado",()=>{
  assert.equal(canManageConquistasEspeciais(access),true);
  for(const variant of [{...access,role:"counselor"},{...access,role:"practitioner"},{...access,role:"Mestre"},{...access,hasManagementPermission:false},{...access,authenticated:false},{...access,panelAuthorized:false}])assert.equal(canManageConquistasEspeciais(variant),false);
});

test("criação válida gera ID injetável estável e categoria special",async()=>{
  const image=await validatedImage(),result=prepareConquistaEspecialCreation({access,records:[],input:input(),image,idFactory:()=>"special-achievement:deterministic",now:()=>"2026-08-30T12:00:00.000Z"});
  assert.equal(result.applied,true);assert.equal(result.record.id,"special-achievement:deterministic");assert.equal(result.record.category,CATEGORIA_CONQUISTA_ESPECIAL);assert.equal(result.record.schemaVersion,1);assert.equal(result.record.everGranted,false);assert.deepEqual(validateRegistroConquistaEspecial(result.record),[]);
});

test("nome e edição duplicados são rejeitados ignorando caixa, acentos e espaços",async()=>{
  const existing=await savedRegistro(),image=await validatedImage(),duplicate=prepareConquistaEspecialCreation({access,records:[existing],input:{...input(),name:"  8848  — MORRO DO CRISTO ",edition:"  2026  "},image});
  assert.equal(conquistaEspecialIdentityKey(" Edição Á "," 2026 "),conquistaEspecialIdentityKey("edição a","2026"));assert.equal(duplicate.reason,"duplicate");
});

test("mesmo nome pode existir em edições diferentes",async()=>{
  const existing=await savedRegistro(),image=await validatedImage(),next=prepareConquistaEspecialCreation({access,records:[existing],input:input("2027"),image,idFactory:()=>"special-achievement:2027",now:()=>"2026-08-30T12:00:01.000Z"});assert.equal(next.applied,true);
});

test("assinatura e MIME são verificados no arquivo real",async()=>{
  const fake=pngFile();new Uint8Array(await fake.file.arrayBuffer())[0]=0;
  const wrongSignatureFile=new Blob([new Uint8Array(33)],{type:"image/png"});Object.defineProperty(wrongSignatureFile,"name",{value:"falso.png"});
  assert.equal((await validateConquistaEspecialPng(wrongSignatureFile,{decodePng:decode()})).reason,"signature-invalid");
  for(const [type,name,reason] of [["image/jpeg","foto.jpg","file-invalid"],["image/webp","arte.webp","file-invalid"],["image/svg+xml","arte.svg","file-invalid"],["image/jpeg","renomeado.png","mime-invalid"]]){const file=pngFile({type,name}).file;assert.equal((await validateConquistaEspecialPng(file,{decodePng:decode()})).reason,reason);}
});

test("decodificação inválida, dimensão incorreta e ausência real de transparência são rejeitadas",async()=>{
  assert.equal((await validateConquistaEspecialPng(pngFile().file,{decodePng:async()=>{throw new Error("invalid")}})).reason,"decode-invalid");
  assert.equal((await validateConquistaEspecialPng(pngFile({width:512,height:512}).file,{decodePng:decode({width:512,height:512})})).reason,"dimensions-invalid");
  assert.equal((await validateConquistaEspecialPng(pngFile().file,{decodePng:decode({hasTransparency:false})})).reason,"transparency-required");
});

test("arquivo acima de 5 MB é rejeitado antes da decodificação",async()=>{
  const file=pngFile({padding:CONQUISTA_ESPECIAL_MAX_PNG_BYTES}).file;assert.equal((await validateConquistaEspecialPng(file,{decodePng:decode()})).reason,"size-invalid");
});

test("bytes originais e SHA-256 correto são preservados",async()=>{
  const {file,bytes}=pngFile({padding:17}),result=await validateConquistaEspecialPng(file,{decodePng:decode()}),stored=new Uint8Array(await result.image.blob.arrayBuffer()),expected=createHash("sha256").update(bytes).digest("hex");
  assert.deepEqual(stored,bytes);assert.equal(result.image.sha256,expected);assert.equal(result.image.size,bytes.length);
});

test("persistência usa banco e store IndexedDB exclusivos e nunca localStorage",async()=>{
  const source=await readFile(new URL("../src/funcionalidades/gamificacao/conquistas-especiais.mjs",import.meta.url),"utf8");assert.equal(CONQUISTA_ESPECIAL_DB_NAME,"rpg-terra-special-achievements-v1");assert.equal(CONQUISTA_ESPECIAL_STORE_NAME,"definitions");assert.equal(CONQUISTA_ESPECIAL_SCHEMA_VERSION,1);assert.match(source,/indexedDB|createObjectStore|readwrite/);assert.doesNotMatch(source,/localStorage|sessionStorage|base64|data:image|Supabase|fetch\(/i);
});

test("abrir, pesquisar, filtrar e cancelar não produzem escrita",async()=>{
  const active=await savedRegistro(),archived={...await savedRegistro({edition:"2027"}),status:"archived"},backend=createMemoryConquistaEspecialBackend([active,archived]),repository=createConquistaEspecialRepository({backend});
  const listed=await repository.list({access});assert.equal(listed.records.length,2);assert.equal(filterConquistasEspeciais(listed.records,{search:"morro",status:"active"}).length,1);assert.equal(filterConquistasEspeciais(listed.records,{search:"2027",status:"archived"}).length,1);assert.equal(backend.writes,0);
});

test("acesso forjado e ações sem confirmação são barrados antes do armazenamento",async()=>{
  const backend={readAll:async()=>{throw new Error("storage-touched")},mutate:async()=>{throw new Error("storage-touched")}},repository=createConquistaEspecialRepository({backend}),forged={...access,panelAuthorized:false};
  assert.equal((await repository.list({access:forged})).authorized,false);assert.equal((await repository.edit({access:forged,id:"x",input:input()})).reason,"forbidden");assert.equal((await repository.setStatus({access,id:"x",status:"archived"})).reason,"confirmation-required");assert.equal((await repository.remove({access,id:"x"})).reason,"confirmation-required");
});

test("criação somente persiste depois da confirmação explícita",async()=>{
  const image=await validatedImage(),backend=createMemoryConquistaEspecialBackend(),repository=createConquistaEspecialRepository({backend}),draft={access,input:input(),image,decodePng:decode(),idFactory:()=>"special-achievement:confirmed",now:()=>"2026-08-30T12:00:00.000Z"};
  const blocked=await repository.create(draft);assert.equal(blocked.reason,"confirmation-required");assert.equal(backend.writes,0);assert.equal(backend.snapshot().length,0);
  const created=await repository.create({...draft,confirmed:true});assert.equal(created.applied,true);assert.equal(backend.writes,1);assert.equal(backend.snapshot().length,1);
});

test("conteúdo idêntico não escreve e edição preserva ID, createdAt e categoria",async()=>{
  const registro=await savedRegistro(),backend=createMemoryConquistaEspecialBackend([registro]),repository=createConquistaEspecialRepository({backend}),unchanged=await repository.edit({access,id:registro.id,input:input()});
  assert.equal(unchanged.reason,"unchanged");assert.equal(backend.writes,0);
  const edited=await repository.edit({access,id:registro.id,input:{...input(),description:"Descrição revisada."},now:()=>"2026-08-31T12:00:00.000Z"}),next=backend.snapshot()[0];assert.equal(edited.applied,true);assert.equal(next.id,registro.id);assert.equal(next.createdAt,registro.createdAt);assert.equal(next.category,"special");assert.equal(next.updatedAt,"2026-08-31T12:00:00.000Z");
});

test("substituição exige confirmação e troca Blob atomicamente",async()=>{
  const registro=await savedRegistro(),image=await validatedImage({padding:20}),blocked=prepareConquistaEspecialImageReplacement({access,record: registro,image});assert.equal(blocked.reason,"confirmation-required");
  const backend=createMemoryConquistaEspecialBackend([registro]),repository=createConquistaEspecialRepository({backend}),changed=await repository.replaceImage({access,id:registro.id,image,decodePng:decode(),confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"});assert.equal(changed.applied,true);assert.equal(backend.snapshot()[0].imageSha256,image.sha256);assert.notEqual(backend.snapshot()[0].imageSha256,registro.imageSha256);
});

test("falha transacional na substituição preserva integralmente imagem anterior",async()=>{
  const registro=await savedRegistro(),image=await validatedImage({padding:30}),backend=createMemoryConquistaEspecialBackend([registro],{failWrites:true}),repository=createConquistaEspecialRepository({backend});await assert.rejects(()=>repository.replaceImage({access,id:registro.id,image,decodePng:decode(),confirmed:true}));const after=backend.snapshot()[0];assert.equal(after.imageSha256,registro.imageSha256);assert.deepEqual(new Uint8Array(await after.imageBlob.arrayBuffer()),new Uint8Array(await registro.imageBlob.arrayBuffer()));
});

test("arquivamento e restauração confirmados reutilizam o mesmo ID",async()=>{
  const registro=await savedRegistro(),backend=createMemoryConquistaEspecialBackend([registro]),repository=createConquistaEspecialRepository({backend});assert.equal(prepareConquistaEspecialStatus({access,record: registro,status:"archived"}).reason,"confirmation-required");await repository.setStatus({access,id:registro.id,status:"archived",confirmed:true});assert.equal(backend.snapshot()[0].status,"archived");await repository.setStatus({access,id:registro.id,status:"active",confirmed:true});assert.equal(backend.snapshot()[0].status,"active");assert.equal(backend.snapshot()[0].id,registro.id);assert.equal(backend.snapshot().length,1);
});

test("exclusão forte funciona somente quando everGranted é false",async()=>{
  const registro=await savedRegistro();assert.equal(prepareConquistaEspecialDeletion({access,record: registro,confirmed:true,confirmationName:"nome errado"}).reason,"confirmation-required");const backend=createMemoryConquistaEspecialBackend([registro]),repository=createConquistaEspecialRepository({backend});assert.equal((await repository.remove({access,id:registro.id,confirmed:true,confirmationName:registro.name})).applied,true);assert.equal(backend.snapshot().length,0);
  const concedido=await savedRegistro({everGranted:true});assert.equal(prepareConquistaEspecialDeletion({access,record:concedido,confirmed:true,confirmationName:concedido.name}).reason,"ever-granted");
});

test("duas criações simultâneas equivalentes geram no máximo um registro",async()=>{
  const image=await validatedImage(),backend=createMemoryConquistaEspecialBackend(),repository=createConquistaEspecialRepository({backend}),args={access,input:input(),image,decodePng:decode(),idFactory:()=>"special-achievement:double",now:()=>"2026-08-30T12:00:00.000Z",confirmed:true},results=await Promise.all([repository.create(args),repository.create(args)]);assert.equal(results.filter(item=>item.applied).length,1);assert.equal(results.find(item=>!item.applied).reason,"duplicate");assert.equal(backend.snapshot().length,1);
});

test("falha de transação não cria registro parcial",async()=>{
  const image=await validatedImage(),backend=createMemoryConquistaEspecialBackend([],{failWrites:true}),repository=createConquistaEspecialRepository({backend});await assert.rejects(()=>repository.create({access,input:input(),image,decodePng:decode(),idFactory:()=>"special-achievement:failure",now:()=>"2026-08-30T12:00:00.000Z",confirmed:true}));assert.equal(backend.snapshot().length,0);
});

test("documentos inválidos e versões futuras são isolados e preservados",async()=>{
  const valid=await savedRegistro(),invalid={...valid,id:"invalid"},future={...valid,id:"special-achievement:future",schemaVersion:99},backend=createMemoryConquistaEspecialBackend([invalid,future]),repository=createConquistaEspecialRepository({backend}),before=backend.snapshot(),listed=await repository.list({access});assert.equal(listed.records.length,0);assert.equal(listed.incompatible.length,2);assert.deepEqual(backend.snapshot(),before);assert.equal(backend.writes,0);assert.equal((await repository.edit({access,id:future.id,input:input()})).reason,"record-incompatible");
});

test("domínio especial não toca catálogo, inventários, concessões ou progresso",async()=>{
  const source=await readFile(new URL("../src/funcionalidades/gamificacao/conquistas-especiais.mjs",import.meta.url),"utf8");assert.doesNotMatch(source,/terra-conquistas-catalogo-v1|terra-conquistas-inventario-v1|terra-conquistas-ativacoes-teste-v1|grantAchievement|awardAchievement|processTestConclusaoConquista|evaluateConquistaEngine|evaluatorActivationDate|xpGranted|ranking|workoutHistory/i);
});

test("UI exige autorização composta, mantém divisões separadas e gerencia URLs com ciclo de vida",async()=>{
  const [page,administrador,especial,blobImage]=await Promise.all(["../src/app/page.tsx","../src/funcionalidades/gamificacao/componentes/BibliotecaConquistasAdministrador.tsx","../src/funcionalidades/gamificacao/componentes/BibliotecaConquistasEspecial.tsx","../src/funcionalidades/gamificacao/componentes/ConquistaEspecialBlobImage.tsx"].map(url=>url==="../src/app/page.tsx"?readAppSource():readFile(new URL(url,import.meta.url),"utf8")));
  assert.match(page,/currentRole === "guild-master" && treinadorAuthorized && can\(currentRole,"achievements:manage"\)/);assert.match(administrador,/Automáticas/);assert.match(administrador,/Especiais/);assert.match(especial,/Nova conquista especial/);assert.match(blobImage,/URL\.revokeObjectURL/);assert.match(especial,/event\.key==="Escape"/);assert.match(especial,/aria-modal="true"/);assert.match(especial,/disabled=\{busy\}/);assert.doesNotMatch(especial,/toast|grantAchievement|awardAchievement|sessionStorage|dangerouslySetInnerHTML/i);assert.match(especial,/initializeNotificacaoConquistaBaseline/);assert.match(especial,/reconcileNotificacoesConquista/);
});

test("layout especial é responsivo e possui cartões, foco e controles legíveis",async()=>{
  const css=await readFile(new URL("../src/app/globals.css",import.meta.url),"utf8");assert.match(css,/\.special-achievement-grid\{display:grid;grid-template-columns:repeat\(3/);assert.match(css,/@media\(max-width:1050px\).*special-achievement-grid/);assert.match(css,/@media\(max-width:680px\).*special-achievement-toolbar.*special-achievement-grid/s);assert.match(css,/:focus-visible/);
});

test("os 83 PNGs aprovados permanecem com o hash agregado byte a byte",async()=>{
  const root=new URL("../public/achievements/v1/",import.meta.url);
  async function files(directory){const entries=await readdir(directory,{withFileTypes:true}),result=[];for(const entry of entries){const child=new URL(entry.name+(entry.isDirectory()?"/":""),directory);if(entry.isDirectory())result.push(...await files(child));else result.push(child);}return result;}
  const assets=(await files(root)).sort((a,b)=>a.pathname.localeCompare(b.pathname));assert.equal(assets.length,83);assert.equal(assets.every(item=>item.pathname.endsWith(".png")),true);const lines=[];for(const asset of assets){const bytes=await readFile(asset),relative=decodeURIComponent(asset.pathname.split("/public/achievements/v1/")[1]);lines.push(`${relative}:${createHash("sha256").update(bytes).digest("hex")}`);}assert.equal(createHash("sha256").update(lines.join("\n")).digest("hex"),"b98d6f763fad337eb997201d798a4daf8fb0483ba9a4f292c5e086dc4660d5f8");
});
