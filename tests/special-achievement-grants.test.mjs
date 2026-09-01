import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildPractitionerAchievementGallery } from "../app/achievement-gallery.mjs";
import { buildPractitionerAchievementShowcase } from "../app/achievement-showcase.mjs";
import {
  SPECIAL_ACHIEVEMENT_CONTROLLED_PROFILES,
  authorizedSpecialGrantProfiles,
  createSpecialAchievementGrantRepository,
  formatSpecialGrantCivilDate,
  prepareSpecialAchievementGrantBatch,
  prepareSpecialAchievementGrantDateCorrection,
  prepareSpecialAchievementGrantRevocation,
  projectSpecialAchievementsForProfile,
  specialAchievementGrantId,
  specialGrantCivilDate,
  validateSpecialAchievementGrant,
} from "../app/special-achievement-grants.mjs";
import { SPECIAL_ACHIEVEMENT_DATABASE_VERSION,SPECIAL_ACHIEVEMENT_GRANT_STORE_NAME,createMemorySpecialAchievementBackend } from "../app/special-achievements.mjs";
import { INITIAL_TEST_PROFILES,TEST_PROFILE_IDS } from "../app/test-scenarios.mjs";

const access={role:"guild-master",hasManagementPermission:true,authenticated:true,panelAuthorized:true};
const profiles=structuredClone(INITIAL_TEST_PROFILES);
const profile=key=>profiles.find(item=>item.id===TEST_PROFILE_IDS[key]);
const realProfile=(extra={})=>({id:"practitioner-real-ana",name:"Ana",role:"practitioner",active:true,quarantined:false,...extra});
const timestamp="2026-08-30T12:00:00.000Z",today="2026-08-30";
function definition(extra={}){const imageBlob=new Blob([new Uint8Array([1,2,3])],{type:"image/png"});return{schemaVersion:1,id:"special-achievement:event-2026",category:"special",name:"Evento especial",edition:"2026",description:"Conquista concedida pelo Mestre.",status:"active",imageBlob,imageFileName:"event.png",imageMime:"image/png",imageSize:imageBlob.size,imageWidth:1024,imageHeight:1024,imageSha256:"a".repeat(64),createdAt:timestamp,updatedAt:timestamp,everGranted:false,...extra};}
const options=(extra={})=>({access,profiles,achievementId:definition().id,practitionerIds:[TEST_PROFILE_IDS.initial],grantedCivilDate:today,today,confirmed:true,now:()=>timestamp,...extra});
async function grantedState(practitionerIds=[TEST_PROFILE_IDS.initial]){const backend=createMemorySpecialAchievementBackend([definition()]),repository=createSpecialAchievementGrantRepository({backend}),result=await repository.grantBatch(options({practitionerIds}));assert.equal(result.applied,true);return{backend,repository,grant:backend.grantSnapshot()[0]};}

test("acesso administrativo exige os quatro sinais e barra URL, Conselheiro e Praticante",async()=>{
  const backend={readState(){throw new Error("storage touched")},mutateState(){throw new Error("storage touched")}},repository=createSpecialAchievementGrantRepository({backend});
  for(const denied of [{...access,role:"counselor"},{...access,role:"practitioner"},{...access,role:"guild-master",hasManagementPermission:false},{...access,authenticated:false},{...access,panelAuthorized:false}])assert.equal((await repository.listManagement({access:denied,profiles})).authorized,false);
});

test("somente os dois IDs controlados com isTestData true são elegíveis",()=>{
  assert.deepEqual(SPECIAL_ACHIEVEMENT_CONTROLLED_PROFILES.map(item=>item.id),[TEST_PROFILE_IDS.initial,TEST_PROFILE_IDS.advanced]);
  const mixed=[profile("advanced"),{id:"real",name:"Teste Inicial",isTestData:false},{id:"similar",name:"Teste Avançado",isTestData:true},{...profile("initial"),isTestData:false}];
  assert.deepEqual(authorizedSpecialGrantProfiles(mixed).map(item=>item.id),[TEST_PROFILE_IDS.advanced]);
});

test("perfil real hidratado preserva elegibilidade entre listagem e transação",async()=>{
  const absent=realProfile(),explicitFalse=realProfile({id:"practitioner-real-false",name:"Real False",isTestData:false}),backend=createMemorySpecialAchievementBackend([definition()]),repository=createSpecialAchievementGrantRepository({backend});
  const management=await repository.listManagement({access,profiles:[absent,explicitFalse,...profiles]});
  const listedAbsent=management.profiles.find(item=>item.id===absent.id),listedFalse=management.profiles.find(item=>item.id===explicitFalse.id);
  assert.equal(listedAbsent.role,"practitioner");assert.equal(listedAbsent.active,true);assert.equal(listedAbsent.quarantined,false);assert.equal("isTestData" in listedAbsent,false);assert.equal(listedFalse.isTestData,false);
  const result=await repository.grantBatch({access,profiles:management.profiles,achievementId:definition().id,practitionerIds:[absent.id],grantedCivilDate:"2026-08-30",today,confirmed:true,now:()=>timestamp});
  assert.equal(result.applied,true);assert.equal(backend.grantSnapshot()[0].practitionerId,absent.id);assert.equal(backend.snapshot()[0].everGranted,true);assert.equal(backend.writes,1);
  const reloaded=createSpecialAchievementGrantRepository({backend}),persisted=await reloaded.forProfile({profile:absent});assert.equal(persisted.items.length,1);
  const grantId=backend.grantSnapshot()[0].id;assert.equal((await reloaded.revoke({access,grantId,confirmed:true,now:()=>"2026-08-31T12:00:00.000Z"})).applied,true);assert.equal((await reloaded.grantBatch({access,profiles:management.profiles,achievementId:definition().id,practitionerIds:[absent.id],grantedCivilDate:"2026-08-30",today,confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"})).applied,true);assert.equal(backend.grantSnapshot()[0].regrantCount,1);
});

test("perfil real é rejeitado antes de consultar o adaptador",async()=>{
  const repository=createSpecialAchievementGrantRepository({backend:{readState(){throw new Error("real profile queried")}}});
  assert.deepEqual(await repository.forProfile({profile:{id:"real",name:"Teste Inicial",isTestData:false}}),{authorized:false,items:[]});
  assert.deepEqual(projectSpecialAchievementsForProfile({profile:{id:"real",name:"Teste Inicial",isTestData:false},definitions:new Proxy([],{get(){throw new Error("definitions touched")}})}),[]);
});

test("concessão individual funciona para Teste Inicial e Teste Avançado",async()=>{
  for(const practitionerId of [TEST_PROFILE_IDS.initial,TEST_PROFILE_IDS.advanced]){const {backend}=await grantedState([practitionerId]),grant=backend.grantSnapshot()[0];assert.equal(grant.practitionerId,practitionerId);assert.equal(grant.status,"active");assert.equal(grant.id,specialAchievementGrantId(definition().id,practitionerId));assert.deepEqual(validateSpecialAchievementGrant(grant),[]);}
});

test("lote aos dois perfis e everGranted usam uma única mutação atômica",async()=>{
  const backend=createMemorySpecialAchievementBackend([definition()]),repository=createSpecialAchievementGrantRepository({backend}),result=await repository.grantBatch(options({practitionerIds:[TEST_PROFILE_IDS.initial,TEST_PROFILE_IDS.advanced]}));
  assert.equal(result.created,2);assert.equal(backend.grantSnapshot().length,2);assert.equal(backend.snapshot()[0].everGranted,true);assert.equal(backend.writes,1);
});

test("falha transacional no lote preserva definição e não deixa concessão parcial",async()=>{
  const backend=createMemorySpecialAchievementBackend([definition()],{failWrites:true}),repository=createSpecialAchievementGrantRepository({backend});
  await assert.rejects(()=>repository.grantBatch(options({practitionerIds:[TEST_PROFILE_IDS.initial,TEST_PROFILE_IDS.advanced]})));assert.equal(backend.grantSnapshot().length,0);assert.equal(backend.snapshot()[0].everGranted,false);
});

test("data civil atual e passada são aceitas, futura e calendário inválido são rejeitados sem fuso",()=>{
  assert.equal(prepareSpecialAchievementGrantBatch({...options(),definitions:[definition()],grants:[]}).applied,true);
  assert.equal(prepareSpecialAchievementGrantBatch({...options({grantedCivilDate:"2025-12-01"}),definitions:[definition()],grants:[]}).applied,true);
  assert.equal(prepareSpecialAchievementGrantBatch({...options({grantedCivilDate:"2026-08-31"}),definitions:[definition()],grants:[]}).reason,"date-invalid");
  assert.equal(specialGrantCivilDate("2026-02-30"),null);assert.equal(formatSpecialGrantCivilDate("2025-12-01"),"01/12/2025");assert.equal(formatSpecialGrantCivilDate("2026-09-01"),"01/09/2026");
});

test("definição arquivada, inválida e futura bloqueia nova concessão sem ser alterada",()=>{
  for(const [item,reason] of [[definition({status:"archived"}),"definition-archived"],[definition({imageMime:"image/jpeg"}),"definition-incompatible"],[definition({schemaVersion:99}),"definition-incompatible"]]){const before=structuredClone(item),result=prepareSpecialAchievementGrantBatch({...options(),definitions:[item],grants:[]});assert.equal(result.reason,reason);assert.deepEqual(item,before);}
});

test("clique repetido e segunda concessão ativa são idempotentes sem escrita",async()=>{
  const backend=createMemorySpecialAchievementBackend([definition()]),repository=createSpecialAchievementGrantRepository({backend}),args=options(),results=await Promise.all([repository.grantBatch(args),repository.grantBatch(args)]);
  assert.equal(results.filter(item=>item.applied).length,1);assert.equal(results.find(item=>!item.applied).reason,"unchanged");assert.equal(backend.grantSnapshot().length,1);assert.equal(backend.writes,1);
  assert.equal((await repository.grantBatch(args)).reason,"unchanged");assert.equal(backend.writes,1);
});

test("correção de data preserva identidade e firstGrantedAt e no-op não escreve",async()=>{
  const {backend,repository,grant}=await grantedState(),beforeWrites=backend.writes,result=await repository.correctDate({access,grantId:grant.id,grantedCivilDate:"2026-08-20",today,confirmed:true,now:()=>"2026-08-31T12:00:00.000Z"}),corrected=backend.grantSnapshot()[0];
  assert.equal(result.applied,true);assert.equal(corrected.id,grant.id);assert.equal(corrected.firstGrantedAt,grant.firstGrantedAt);assert.equal(corrected.grantedCivilDate,"2026-08-20");
  assert.equal((await repository.correctDate({access,grantId:grant.id,grantedCivilDate:"2026-08-20",today,confirmed:true})).reason,"unchanged");assert.equal(backend.writes,beforeWrites+1);
  assert.equal(prepareSpecialAchievementGrantDateCorrection({access,grant:corrected,grantedCivilDate:"2026-09-01",today,confirmed:true}).reason,"date-invalid");
});

test("revogação preserva registro e everGranted e bloqueia exclusão futura",async()=>{
  const {backend,repository,grant}=await grantedState(),result=await repository.revoke({access,grantId:grant.id,confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"}),revoked=backend.grantSnapshot()[0];
  assert.equal(result.applied,true);assert.equal(revoked.id,grant.id);assert.equal(revoked.status,"revoked");assert.equal(revoked.revokedAt,"2026-09-01T12:00:00.000Z");assert.equal(backend.snapshot()[0].everGranted,true);
  assert.equal(prepareSpecialAchievementGrantRevocation({access,grant:revoked,confirmed:true}).reason,"unchanged");
});

test("reconcessão reutiliza identidade, limpa revogação corrente e incrementa histórico",async()=>{
  const state=await grantedState(),original=state.grant;await state.repository.revoke({access,grantId:original.id,confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"});
  const result=await state.repository.grantBatch(options({grantedCivilDate:"2026-08-25",now:()=>"2026-09-02T12:00:00.000Z"})),regranted=state.backend.grantSnapshot()[0];
  assert.equal(result.applied,true);assert.equal(regranted.id,original.id);assert.equal(regranted.firstGrantedAt,original.firstGrantedAt);assert.equal(regranted.status,"active");assert.equal(regranted.revokedAt,null);assert.equal(regranted.regrantCount,1);assert.equal(regranted.revocationHistory.length,1);
});

test("autoridade visual exige definição válida e concessão ativa, inclusive se arquivada depois",async()=>{
  const state=await grantedState(),grant=state.backend.grantSnapshot()[0],archived=definition({status:"archived",everGranted:true});
  assert.equal(projectSpecialAchievementsForProfile({profile:profile("initial"),definitions:[archived],grants:[grant]}).length,1);
  assert.equal(projectSpecialAchievementsForProfile({profile:profile("advanced"),definitions:[archived],grants:[grant]}).length,0);
  assert.equal(projectSpecialAchievementsForProfile({profile:profile("initial"),definitions:[archived],grants:[{...grant,status:"revoked",revokedAt:timestamp}]}).length,0);
});

test("recarga consulta a store grants e preserva a projeção sem duplicar Blob",async()=>{
  const {backend,repository}=await grantedState(),first=await repository.forProfile({profile:profile("initial")}),reloaded=createSpecialAchievementGrantRepository({backend}),second=await reloaded.forProfile({profile:profile("initial")});
  assert.equal(first.items.length,1);assert.equal(second.items.length,1);assert.equal(second.items[0].imageSha256,definition().imageSha256);assert.equal(backend.writes,1);
});

test("Galeria mostra especial sem ativação automática e painel a projeta primeiro sem progresso",()=>{
  const special=projectSpecialAchievementsForProfile({profile:profile("initial"),definitions:[definition({everGranted:true})],grants:[prepareSpecialAchievementGrantBatch({...options(),definitions:[definition()],grants:[]}).grantPuts[0]]}),storage={getItem:()=>null};
  const gallery=buildPractitionerAchievementGallery({profile:profile("initial"),storage,history:{},specialAchievements:special});assert.equal(gallery.state,"inactive");assert.equal(gallery.specialAchievements.length,1);
  const showcase=buildPractitionerAchievementShowcase(gallery);assert.equal(showcase.items[0].category,"special");assert.equal(showcase.items[0].progressPercent,null);assert.equal(showcase.items[0].nextLabel,null);
});

test("especiais são ordenadas por data decrescente com desempate técnico",()=>{
  const base=prepareSpecialAchievementGrantBatch({...options(),definitions:[definition()],grants:[]}).grantPuts[0],older={...base,id:specialAchievementGrantId("special-achievement:older",base.practitionerId),achievementId:"special-achievement:older",grantedCivilDate:"2026-08-01"},same={...base,id:specialAchievementGrantId("special-achievement:z",base.practitionerId),achievementId:"special-achievement:z"},definitions=[definition({everGranted:true}),definition({id:"special-achievement:older",everGranted:true}),definition({id:"special-achievement:z",everGranted:true})];
  assert.deepEqual(projectSpecialAchievementsForProfile({profile:profile("initial"),definitions,grants:[older,same,base]}).map(item=>item.achievementId),[definition().id,"special-achievement:z","special-achievement:older"]);
});

test("banco evolui sem duplicar PNG e usa store e índice composto de concessões",async()=>{
  const source=await readFile(new URL("../app/special-achievements.mjs",import.meta.url),"utf8");assert.equal(SPECIAL_ACHIEVEMENT_DATABASE_VERSION,2);assert.equal(SPECIAL_ACHIEVEMENT_GRANT_STORE_NAME,"grants");assert.match(source,/createIndex\("achievementPractitioner",\["achievementId","practitionerId"\],\{unique:true\}\)/);assert.match(source,/transaction\(\[SPECIAL_ACHIEVEMENT_STORE_NAME,SPECIAL_ACHIEVEMENT_GRANT_STORE_NAME\],"readwrite"\)/);
});

test("UI lista somente perfis controlados, confirma ações e revoga object URLs",async()=>{
  const [library,gallery,showcase,image,css]=await Promise.all(["../components/achievements/SpecialAchievementLibrary.tsx","../components/achievements/PractitionerAchievementGallery.tsx","../components/achievements/PractitionerEarnedEmblems.tsx","../components/achievements/SpecialAchievementBlobImage.tsx","../app/globals.css"].map(path=>readFile(new URL(path,import.meta.url),"utf8")));
  assert.match(library,/Praticantes elegíveis/);assert.match(library,/grantError&&<p className="special-achievement-error" role="alert">/);assert.match(library,/busy\?"Processando…":"Confirmar"/);assert.match(library,/setGrantError\(""\)/);
  assert.match(library,/Conceder/);assert.match(library,/Gerenciar concessões/);assert.match(library,/Teste Inicial|controlledProfiles/);assert.match(library,/type="date"/);assert.match(library,/role="alertdialog"/);assert.match(gallery,/Conquistas especiais[\s\S]*model\.sections/);assert.match(showcase,/Conquista especial concedida pelo Mestre/);assert.match(showcase,/selected\.category==="special"\?<p>Conquista especial concedida pelo Mestre<\/p>:selected\.completedEdition/);assert.match(image,/URL\.createObjectURL/);assert.match(image,/URL\.revokeObjectURL/);assert.match(css,/\.special-grant-modal/);assert.match(css,/@media\(max-width:680px\).*special-grant/s);
});

test("concessões preservam inventários automáticos, XP, ranking e histórico",async()=>{
  const domain=await readFile(new URL("../app/special-achievement-grants.mjs",import.meta.url),"utf8"),source=(await Promise.all(["../components/achievements/SpecialAchievementLibrary.tsx","../components/achievements/SpecialAchievementBlobImage.tsx"].map(path=>readFile(new URL(path,import.meta.url),"utf8")))).join("\n");
  assert.doesNotMatch(domain,/rpg-terra-achievement-inventory-v1|rpg-terra-test-achievement-activations-v1|rpg-terra-achievements|localStorage|sessionStorage|xpGranted|ranking|workoutHistory|cyclePlans|exerciseLoads|toast|Supabase|fetch\(|data:image|base64/i);
  assert.doesNotMatch(source,/xpGranted|ranking|workoutHistory|cyclePlans|exerciseLoads|Supabase|fetch\(|data:image|base64/i);assert.match(source,/initializeAchievementNotificationBaseline/);assert.match(source,/reconcileAchievementNotifications/);
});
