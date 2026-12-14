import assert from "node:assert/strict";
import test from "node:test";
import { buildGaleriaConquistasAlunos } from "../src/funcionalidades/gamificacao/galeria-conquistas.mjs";
import { buildConquistaAlunoShowcase } from "../src/funcionalidades/gamificacao/vitrine-conquistas.mjs";
import {
  CONQUISTA_ESPECIAL_CONTROLLED_PERFIS,
  authorizedPerfisConcessaoEspeciais,
  createConcessaoConquistaEspecialRepository,
  formatConcessaoEspecialCivilDate,
  prepareConcessaoConquistaEspecialBatch,
  prepareConcessaoConquistaEspecialDateCorrection,
  prepareConcessaoConquistaEspecialRevocation,
  projectConquistasEspeciaisForPerfil,
  concessaoConquistaEspecialId,
  concessaoEspecialCivilDate,
  validateConcessaoConquistaEspecial,
} from "../src/funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs";
import { CONQUISTA_ESPECIAL_DATABASE_VERSION,CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME,createIndexedDbConquistaEspecialBackend,createMemoryConquistaEspecialBackend } from "../src/funcionalidades/gamificacao/conquistas-especiais.mjs";
import { INITIAL_TEST_PERFIS,TEST_PERFIL_IDS } from "../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const access={role:"guild-master",hasManagementPermission:true,authenticated:true,panelAuthorized:true};
const perfis=structuredClone(INITIAL_TEST_PERFIS);
const profile=key=>perfis.find(item=>item.id===TEST_PERFIL_IDS[key]);
const realPerfil=(extra={})=>({id:"practitioner-real-ana",name:"Ana",role:"practitioner",active:true,quarantined:false,...extra});
const timestamp="2026-08-30T12:00:00.000Z",today="2026-08-30";
function definition(extra={}){const imageBlob=new Blob([new Uint8Array([1,2,3])],{type:"image/png"});return{schemaVersion:1,id:"special-achievement:event-2026",category:"special",name:"Evento especial",edition:"2026",description:"Conquista concedida pelo Mestre.",status:"active",imageBlob,imageFileName:"event.png",imageMime:"image/png",imageSize:imageBlob.size,imageWidth:1024,imageHeight:1024,imageSha256:"a".repeat(64),createdAt:timestamp,updatedAt:timestamp,everGranted:false,...extra};}
const options=(extra={})=>({access,profiles: perfis,achievementId:definition().id,practitionerIds:[TEST_PERFIL_IDS.initial],grantedCivilDate:today,today,confirmed:true,now:()=>timestamp,...extra});
async function concedidoState(alunoIds=[TEST_PERFIL_IDS.initial]){const backend=createMemoryConquistaEspecialBackend([definition()]),repository=createConcessaoConquistaEspecialRepository({backend}),result=await repository.grantBatch(options({practitionerIds: alunoIds}));assert.equal(result.applied,true);return{backend,repository,grant:backend.grantSnapshot()[0]};}

test("acesso administrativo exige os quatro sinais e barra URL, Conselheiro e Praticante",async()=>{
  const backend={readState(){throw new Error("storage touched")},mutateState(){throw new Error("storage touched")}},repository=createConcessaoConquistaEspecialRepository({backend});
  for(const denied of [{...access,role:"counselor"},{...access,role:"practitioner"},{...access,role:"guild-master",hasManagementPermission:false},{...access,authenticated:false},{...access,panelAuthorized:false}])assert.equal((await repository.listManagement({access:denied,profiles: perfis})).authorized,false);
});

test("somente os dois IDs controlados com isTestData true são elegíveis",()=>{
  assert.deepEqual(CONQUISTA_ESPECIAL_CONTROLLED_PERFIS.map(item=>item.id),[TEST_PERFIL_IDS.initial,TEST_PERFIL_IDS.advanced]);
  const mixed=[profile("advanced"),{id:"real",name:"Teste Inicial",isTestData:false},{id:"similar",name:"Teste Avançado",isTestData:true},{...profile("initial"),isTestData:false}];
  assert.deepEqual(authorizedPerfisConcessaoEspeciais(mixed).map(item=>item.id),[TEST_PERFIL_IDS.advanced]);
});

test("perfil real hidratado preserva elegibilidade entre listagem e transação",async()=>{
  const absent=realPerfil(),explicitFalse=realPerfil({id:"practitioner-real-false",name:"Real False",isTestData:false}),backend=createMemoryConquistaEspecialBackend([definition()]),repository=createConcessaoConquistaEspecialRepository({backend});
  const management=await repository.listManagement({access,profiles:[absent,explicitFalse,...perfis]});
  const listedAbsent=management.profiles.find(item=>item.id===absent.id),listedFalse=management.profiles.find(item=>item.id===explicitFalse.id);
  assert.equal(listedAbsent.role,"practitioner");assert.equal(listedAbsent.active,true);assert.equal(listedAbsent.quarantined,false);assert.equal("isTestData" in listedAbsent,false);assert.equal(listedFalse.isTestData,false);
  const result=await repository.grantBatch({access,profiles:management.profiles,achievementId:definition().id,practitionerIds:[absent.id],grantedCivilDate:"2026-08-30",today,confirmed:true,now:()=>timestamp});
  assert.equal(result.applied,true);assert.equal(backend.grantSnapshot()[0].practitionerId,absent.id);assert.equal(backend.snapshot()[0].everGranted,true);assert.equal(backend.writes,1);
  const reloaded=createConcessaoConquistaEspecialRepository({backend}),persisted=await reloaded.forProfile({profile:absent});assert.equal(persisted.items.length,1);
  const concessaoId=backend.grantSnapshot()[0].id;assert.equal((await reloaded.revoke({access,grantId: concessaoId,confirmed:true,now:()=>"2026-08-31T12:00:00.000Z"})).applied,true);assert.equal((await reloaded.grantBatch({access,profiles:management.profiles,achievementId:definition().id,practitionerIds:[absent.id],grantedCivilDate:"2026-08-30",today,confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"})).applied,true);assert.equal(backend.grantSnapshot()[0].regrantCount,1);
});

test("perfil real é rejeitado antes de consultar o adaptador",async()=>{
  const repository=createConcessaoConquistaEspecialRepository({backend:{readState(){throw new Error("real profile queried")}}});
  assert.deepEqual(await repository.forProfile({profile:{id:"real",name:"Teste Inicial",isTestData:false}}),{authorized:false,items:[]});
  assert.deepEqual(projectConquistasEspeciaisForPerfil({profile:{id:"real",name:"Teste Inicial",isTestData:false},definitions:new Proxy([],{get(){throw new Error("definitions touched")}})}),[]);
});

test("concessão individual funciona para Teste Inicial e Teste Avançado",async()=>{
  for(const practitionerId of [TEST_PERFIL_IDS.initial,TEST_PERFIL_IDS.advanced]){const {backend}=await concedidoState([practitionerId]),concessao=backend.grantSnapshot()[0];assert.equal(concessao.practitionerId,practitionerId);assert.equal(concessao.status,"active");assert.equal(concessao.id,concessaoConquistaEspecialId(definition().id,practitionerId));assert.deepEqual(validateConcessaoConquistaEspecial(concessao),[]);}
});

test("lote aos dois perfis e everGranted usam uma única mutação atômica",async()=>{
  const backend=createMemoryConquistaEspecialBackend([definition()]),repository=createConcessaoConquistaEspecialRepository({backend}),result=await repository.grantBatch(options({practitionerIds:[TEST_PERFIL_IDS.initial,TEST_PERFIL_IDS.advanced]}));
  assert.equal(result.created,2);assert.equal(backend.grantSnapshot().length,2);assert.equal(backend.snapshot()[0].everGranted,true);assert.equal(backend.writes,1);
});

test("falha transacional no lote preserva definição e não deixa concessão parcial",async()=>{
  const backend=createMemoryConquistaEspecialBackend([definition()],{failWrites:true}),repository=createConcessaoConquistaEspecialRepository({backend});
  await assert.rejects(()=>repository.grantBatch(options({practitionerIds:[TEST_PERFIL_IDS.initial,TEST_PERFIL_IDS.advanced]})));assert.equal(backend.grantSnapshot().length,0);assert.equal(backend.snapshot()[0].everGranted,false);
});

test("data civil atual e passada são aceitas, futura e calendário inválido são rejeitados sem fuso",()=>{
  assert.equal(prepareConcessaoConquistaEspecialBatch({...options(),definitions:[definition()],grants:[]}).applied,true);
  assert.equal(prepareConcessaoConquistaEspecialBatch({...options({grantedCivilDate:"2025-12-01"}),definitions:[definition()],grants:[]}).applied,true);
  assert.equal(prepareConcessaoConquistaEspecialBatch({...options({grantedCivilDate:"2026-08-31"}),definitions:[definition()],grants:[]}).reason,"date-invalid");
  assert.equal(concessaoEspecialCivilDate("2026-02-30"),null);assert.equal(formatConcessaoEspecialCivilDate("2025-12-01"),"01/12/2025");assert.equal(formatConcessaoEspecialCivilDate("2026-09-01"),"01/09/2026");
});

test("definição arquivada, inválida e futura bloqueia nova concessão sem ser alterada",()=>{
  for(const [item,reason] of [[definition({status:"archived"}),"definition-archived"],[definition({imageMime:"image/jpeg"}),"definition-incompatible"],[definition({schemaVersion:99}),"definition-incompatible"]]){const before=structuredClone(item),result=prepareConcessaoConquistaEspecialBatch({...options(),definitions:[item],grants:[]});assert.equal(result.reason,reason);assert.deepEqual(item,before);}
});

test("clique repetido e segunda concessão ativa são idempotentes sem escrita",async()=>{
  const backend=createMemoryConquistaEspecialBackend([definition()]),repository=createConcessaoConquistaEspecialRepository({backend}),args=options(),results=await Promise.all([repository.grantBatch(args),repository.grantBatch(args)]);
  assert.equal(results.filter(item=>item.applied).length,1);assert.equal(results.find(item=>!item.applied).reason,"unchanged");assert.equal(backend.grantSnapshot().length,1);assert.equal(backend.writes,1);
  assert.equal((await repository.grantBatch(args)).reason,"unchanged");assert.equal(backend.writes,1);
});

test("correção de data preserva identidade e firstGrantedAt e no-op não escreve",async()=>{
  const {backend,repository,grant: concessao}=await concedidoState(),beforeWrites=backend.writes,result=await repository.correctDate({access,grantId:concessao.id,grantedCivilDate:"2026-08-20",today,confirmed:true,now:()=>"2026-08-31T12:00:00.000Z"}),corrected=backend.grantSnapshot()[0];
  assert.equal(result.applied,true);assert.equal(corrected.id,concessao.id);assert.equal(corrected.firstGrantedAt,concessao.firstGrantedAt);assert.equal(corrected.grantedCivilDate,"2026-08-20");
  assert.equal((await repository.correctDate({access,grantId:concessao.id,grantedCivilDate:"2026-08-20",today,confirmed:true})).reason,"unchanged");assert.equal(backend.writes,beforeWrites+1);
  assert.equal(prepareConcessaoConquistaEspecialDateCorrection({access,grant:corrected,grantedCivilDate:"2026-09-01",today,confirmed:true}).reason,"date-invalid");
});

test("revogação preserva registro e everGranted e bloqueia exclusão futura",async()=>{
  const {backend,repository,grant: concessao}=await concedidoState(),result=await repository.revoke({access,grantId:concessao.id,confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"}),revoked=backend.grantSnapshot()[0];
  assert.equal(result.applied,true);assert.equal(revoked.id,concessao.id);assert.equal(revoked.status,"revoked");assert.equal(revoked.revokedAt,"2026-09-01T12:00:00.000Z");assert.equal(backend.snapshot()[0].everGranted,true);
  assert.equal(prepareConcessaoConquistaEspecialRevocation({access,grant:revoked,confirmed:true}).reason,"unchanged");
});

test("reconcessão reutiliza identidade, limpa revogação corrente e incrementa histórico",async()=>{
  const state=await concedidoState(),original=state.grant;await state.repository.revoke({access,grantId:original.id,confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"});
  const result=await state.repository.grantBatch(options({grantedCivilDate:"2026-08-25",now:()=>"2026-09-02T12:00:00.000Z"})),regranted=state.backend.grantSnapshot()[0];
  assert.equal(result.applied,true);assert.equal(regranted.id,original.id);assert.equal(regranted.firstGrantedAt,original.firstGrantedAt);assert.equal(regranted.status,"active");assert.equal(regranted.revokedAt,null);assert.equal(regranted.regrantCount,1);assert.equal(regranted.revocationHistory.length,1);
});

test("autoridade visual exige definição válida e concessão ativa, inclusive se arquivada depois",async()=>{
  const state=await concedidoState(),concessao=state.backend.grantSnapshot()[0],archived=definition({status:"archived",everGranted:true});
  assert.equal(projectConquistasEspeciaisForPerfil({profile:profile("initial"),definitions:[archived],grants:[concessao]}).length,1);
  assert.equal(projectConquistasEspeciaisForPerfil({profile:profile("advanced"),definitions:[archived],grants:[concessao]}).length,0);
  assert.equal(projectConquistasEspeciaisForPerfil({profile:profile("initial"),definitions:[archived],grants:[{...concessao,status:"revoked",revokedAt:timestamp}]}).length,0);
});

test("recarga consulta a store grants e preserva a projeção sem duplicar Blob",async()=>{
  const {backend,repository}=await concedidoState(),first=await repository.forProfile({profile:profile("initial")}),reloaded=createConcessaoConquistaEspecialRepository({backend}),second=await reloaded.forProfile({profile:profile("initial")});
  assert.equal(first.items.length,1);assert.equal(second.items.length,1);assert.equal(second.items[0].imageSha256,definition().imageSha256);assert.equal(backend.writes,1);
});

test("Galeria mostra especial sem ativação automática e painel a projeta primeiro sem progresso",()=>{
  const especial=projectConquistasEspeciaisForPerfil({profile:profile("initial"),definitions:[definition({everGranted:true})],grants:[prepareConcessaoConquistaEspecialBatch({...options(),definitions:[definition()],grants:[]}).grantPuts[0]]}),storage={getItem:()=>null};
  const galeria=buildGaleriaConquistasAlunos({profile:profile("initial"),storage,history:{},specialAchievements:especial});assert.equal(galeria.state,"inactive");assert.equal(galeria.specialAchievements.length,1);
  const showcase=buildConquistaAlunoShowcase(galeria);assert.equal(showcase.items[0].category,"special");assert.equal(showcase.items[0].progressPercent,null);assert.equal(showcase.items[0].nextLabel,null);
});

test("especiais são ordenadas por data decrescente com desempate técnico",()=>{
  const base=prepareConcessaoConquistaEspecialBatch({...options(),definitions:[definition()],grants:[]}).grantPuts[0],older={...base,id:concessaoConquistaEspecialId("special-achievement:older",base.practitionerId),achievementId:"special-achievement:older",grantedCivilDate:"2026-08-01"},same={...base,id:concessaoConquistaEspecialId("special-achievement:z",base.practitionerId),achievementId:"special-achievement:z"},definitions=[definition({everGranted:true}),definition({id:"special-achievement:older",everGranted:true}),definition({id:"special-achievement:z",everGranted:true})];
  assert.deepEqual(projectConquistasEspeciaisForPerfil({profile:profile("initial"),definitions,grants:[older,same,base]}).map(item=>item.achievementId),[definition().id,"special-achievement:z","special-achievement:older"]);
});

// IndexedDB falso (o projeto não tem fake-indexeddb): registra criação de stores/índices e cada transação.
function fakeIndexedDb({version=0,stores={}}={}){
  const log={opens:[],createdStores:[],indexes:[],transactions:[]},data=new Map(Object.entries(stores).map(([name,items])=>[name,new Map(items.map(item=>[item.id,item]))]));let currentVersion=version;
  const later=fn=>setTimeout(fn,0);
  const request=(tx,run)=>{const req={};tx.pending++;later(()=>{if(tx.aborted){req.error=new Error("aborted");req.onerror?.();}else{req.result=run();req.onsuccess?.();}tx.pending--;tx.settle();});return req;};
  const db={name:"",get version(){return currentVersion;},objectStoreNames:{contains:name=>data.has(name)},close(){},
    createObjectStore(name,options){log.createdStores.push([name,options]);data.set(name,new Map());return{createIndex:(indexName,keyPath,indexOptions)=>log.indexes.push([name,indexName,keyPath,indexOptions])};},
    transaction(names,mode){const list=[names].flat(),tx={stores:list,mode,puts:[],aborted:false,pending:0,done:false,abort(){tx.aborted=true;log.aborts=(log.aborts||0)+1;later(()=>tx.onabort?.());},settle(){later(()=>{if(!tx.pending&&!tx.done&&!tx.aborted){tx.done=true;tx.oncomplete?.();}});},
      objectStore(name){if(!list.includes(name))throw new Error("store fora da transação: "+name);const store=data.get(name);return{getAll:()=>request(tx,()=>structuredClone([...store.values()])),put:item=>request(tx,()=>{if(mode!=="readwrite")throw new Error("readonly");tx.puts.push([name,item.id]);store.set(item.id,item);}),add:item=>request(tx,()=>{tx.puts.push([name,item.id]);store.set(item.id,item);}),delete:id=>request(tx,()=>store.delete(id))};}};log.transactions.push(tx);return tx;}};
  const factory={log,data,async databases(){return currentVersion?[{name:"rpg-terra-special-achievements-v1",version:currentVersion}]:[];},
    open(name,requested){log.opens.push([name,requested]);db.name=name;const req={};later(()=>{req.result=db;if(requested>currentVersion){currentVersion=requested;req.onupgradeneeded?.();}req.onsuccess?.();});return req;}};
  return factory;
}

test("banco evolui sem duplicar PNG e usa store e índice composto de concessões",async()=>{
  assert.equal(CONQUISTA_ESPECIAL_DATABASE_VERSION,2);assert.equal(CONCESSAO_CONQUISTA_ESPECIAL_STORE_NAME,"grants");
  const existing=definition(),factory=fakeIndexedDb({version:1,stores:{definitions:[existing]}}),repository=createConcessaoConquistaEspecialRepository({backend:createIndexedDbConquistaEspecialBackend(factory)});
  const result=await repository.grantBatch(options({practitionerIds:[TEST_PERFIL_IDS.initial,TEST_PERFIL_IDS.advanced]}));
  assert.equal(result.applied,true);
  assert.deepEqual(factory.log.opens.at(-1),["rpg-terra-special-achievements-v1",2]);
  assert.deepEqual(factory.log.createdStores,[["grants",{keyPath:"id"}]],"upgrade da v1 cria só a store de concessões; definitions (com o PNG) não é recriada");
  assert.deepEqual(factory.log.indexes,[["grants","achievementPractitioner",["achievementId","practitionerId"],{unique:true}]]);
  const writes=factory.log.transactions.filter(tx=>tx.mode==="readwrite");
  assert.equal(writes.length,1,"lote inteiro numa única transação");assert.deepEqual(writes[0].stores,["definitions","grants"]);
  assert.deepEqual(writes[0].puts.map(([store])=>store).sort(),["definitions","grants","grants"]);
  assert.equal(factory.data.get("definitions").size,1);const kept=factory.data.get("definitions").get(existing.id);assert.equal(kept.imageSha256,existing.imageSha256);assert.deepEqual(new Uint8Array(await kept.imageBlob.arrayBuffer()),new Uint8Array(await existing.imageBlob.arrayBuffer()));assert.equal(kept.everGranted,true);assert.equal(factory.data.get("grants").size,2);
});

test("banco novo cria as duas stores e versão futura ou falha na operação não gravam",async()=>{
  const fresh=fakeIndexedDb(),backend=createIndexedDbConquistaEspecialBackend(fresh);
  assert.deepEqual(await backend.readState(),{definitions:[],grants:[]});assert.equal(fresh.log.opens.length,0,"leitura sem banco não cria banco");
  await backend.mutateState(()=>({definitionPut:definition(),grantPuts:[],result:{applied:true}}));
  assert.deepEqual(fresh.log.createdStores.map(([name])=>name),["definitions","grants"]);assert.deepEqual(fresh.log.indexes.map(item=>item[3]),[{unique:true}]);
  const failing=fakeIndexedDb({version:2,stores:{definitions:[],grants:[]}});
  await assert.rejects(()=>createIndexedDbConquistaEspecialBackend(failing).mutateState(()=>{throw new Error("falhou");}),/falhou/);
  assert.equal(failing.log.aborts,1);assert.equal(failing.data.get("definitions").size,0);
  const future=fakeIndexedDb({version:3,stores:{definitions:[],grants:[]}});
  await assert.rejects(()=>createIndexedDbConquistaEspecialBackend(future).readState(),/schema-future/);assert.equal(future.log.transactions.length,0);
  await assert.rejects(()=>createIndexedDbConquistaEspecialBackend(undefined).readState(),/indexeddb-unavailable/);
});

test("concessão, correção e revogação exigem confirmação explícita sem escrever",async()=>{
  const base={...options(),definitions:[definition()],grants:[]};delete base.confirmed;
  assert.equal(prepareConcessaoConquistaEspecialBatch(base).reason,"confirmation-required");assert.equal(prepareConcessaoConquistaEspecialBatch({...base,confirmed:false}).reason,"confirmation-required");
  const {backend,repository,grant: concessao}=await concedidoState(),writes=backend.writes;
  assert.equal(prepareConcessaoConquistaEspecialDateCorrection({access,grant:concessao,grantedCivilDate:"2026-08-20",today}).reason,"confirmation-required");
  assert.equal(prepareConcessaoConquistaEspecialRevocation({access,grant:concessao}).reason,"confirmation-required");
  const unconfirmed=options({practitionerIds:[TEST_PERFIL_IDS.advanced]});delete unconfirmed.confirmed;
  assert.equal((await repository.grantBatch(unconfirmed)).reason,"confirmation-required");
  assert.equal((await repository.correctDate({access,grantId:concessao.id,grantedCivilDate:"2026-08-20",today})).reason,"confirmation-required");
  assert.equal((await repository.revoke({access,grantId:concessao.id,confirmed:false})).reason,"confirmation-required");
  assert.equal(backend.writes,writes);assert.equal(backend.grantSnapshot().length,1);assert.equal(backend.grantSnapshot()[0].status,"active");
});

test("concessões rodam sem tocar localStorage, sessionStorage, window, document ou rede",async()=>{
  const backend=createMemoryConquistaEspecialBackend([definition()]),repository=createConcessaoConquistaEspecialRepository({backend}),armadilha=armarNavegador();let snapshot;
  try{
    await repository.listManagement({access,profiles: perfis});
    assert.equal((await repository.grantBatch(options({practitionerIds:[TEST_PERFIL_IDS.initial,TEST_PERFIL_IDS.advanced]}))).applied,true);
    const concessao=backend.grantSnapshot()[0];
    assert.equal((await repository.correctDate({access,grantId:concessao.id,grantedCivilDate:"2026-08-20",today,confirmed:true,now:()=>timestamp})).applied,true);
    assert.equal((await repository.revoke({access,grantId:concessao.id,confirmed:true,now:()=>timestamp})).applied,true);
    assert.equal((await repository.grantBatch(options({now:()=>timestamp}))).applied,true);
    await repository.forProfile({profile:profile("initial")});await repository.notificationSourcesForProfile({profile:profile("initial")});
    snapshot={grants:backend.grantSnapshot(),definitions:backend.snapshot()};
  }finally{armadilha.desarmar();}
  assert.deepEqual(armadilha.acessos,[]);
  assert.equal(snapshot.grants.length,2);assert.equal(snapshot.definitions[0].everGranted,true);
  assert.deepEqual(Object.keys(snapshot.grants[0]).filter(key=>/xp|ranking|workoutHistory|trainingLog|inventory|cycle/i.test(key)),[]);
});
