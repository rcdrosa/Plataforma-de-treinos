import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ACHIEVEMENT_CATALOG_STORAGE_KEY, ACHIEVEMENT_DEFINITION_IDS, INITIAL_ACHIEVEMENT_CATALOG,
  SEASON_TEMPLATE_IDS,
} from "../app/achievement-catalog.mjs";
import {
  buildMasterAchievementLibrary, canManageAchievementLibrary, filterAchievementLibraryCards,
  persistAchievementCatalogChange, prepareAchievementCatalogChange, readAchievementCatalogForLibrary,
} from "../app/achievement-library.mjs";
import { ACHIEVEMENT_INVENTORY_STORAGE_KEY } from "../app/achievement-inventory.mjs";
import { allowedTrainerTab, safeTrainerTab } from "../app/access-control.mjs";

function storage(initial={}) { const values=new Map(Object.entries(initial)),writes=[];return{values,writes,getItem:key=>values.get(key)??null,setItem(key,value){writes.push([key,value]);values.set(key,value)},removeItem:key=>values.delete(key)}; }
const cloneCatalog=()=>structuredClone(INITIAL_ACHIEVEMENT_CATALOG);
const masterModel=(filters={},referenceYear=2026,catalog=cloneCatalog())=>buildMasterAchievementLibrary({role:"guild-master",catalog,filters,referenceYear});
const card=(model,id)=>model.cards.find(item=>item.id===id);

test("somente a permissão real do Mestre expõe e administra a Biblioteca",()=>{
  assert.equal(canManageAchievementLibrary("guild-master"),true);assert.equal(canManageAchievementLibrary("counselor"),false);assert.equal(canManageAchievementLibrary("practitioner"),false);
  assert.equal(buildMasterAchievementLibrary({role:"counselor"}).visible,false);assert.equal(buildMasterAchievementLibrary({role:"practitioner"}).visible,false);assert.equal(buildMasterAchievementLibrary({role:"Mestre"}).visible,false);
  assert.equal(allowedTrainerTab("guild-master","achievements"),true);assert.equal(allowedTrainerTab("counselor","achievements"),false);assert.equal(safeTrainerTab("counselor","achievements"),"workouts");
});

test("resumo e cartões derivam integralmente o catálogo oficial",()=>{
  const model=masterModel();assert.equal(model.cards.length,INITIAL_ACHIEVEMENT_CATALOG.definitions.length);assert.deepEqual(model.cards.map(item=>item.id),[...INITIAL_ACHIEVEMENT_CATALOG.definitions].sort((a,b)=>a.displayOrder-b.displayOrder).map(item=>item.id));
  assert.deepEqual({total:model.summary.total,active:model.summary.active,archived:model.summary.archived,awaiting:model.summary.awaitingDataSource},{total:18,active:16,archived:0,awaiting:2});
  assert.equal(Object.values(model.summary.byFamily).reduce((sum,value)=>sum+value,0),18);assert.equal(Object.values(model.summary.byType).reduce((sum,value)=>sum+value,0),18);
});

test("pesquisa encontra nome, descrição e família ignorando caixa e acentos",()=>{
  const cards=masterModel().cards;
  assert.deepEqual(filterAchievementLibraryCards(cards,{search:"LEVANTAMENTO TERRA"}).map(item=>item.id),[ACHIEVEMENT_DEFINITION_IDS.deadlift]);
  assert.ok(filterAchievementLibraryCards(cards,{search:"distancia acumulada"}).some(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.farmerWalk));
  assert.ok(filterAchievementLibraryCards(cards,{search:"ABDOMINAIS"}).length>=2);
});

test("família, tipo, estado e unidade filtram isolados e em conjunto",()=>{
  const model=masterModel(),squat=card(model,ACHIEVEMENT_DEFINITION_IDS.squat),summer=card(model,SEASON_TEMPLATE_IDS.summer),coffee=card(model,ACHIEVEMENT_DEFINITION_IDS.coffee);
  assert.deepEqual(filterAchievementLibraryCards(model.cards,{family:squat.familyId}).map(item=>item.id),[squat.id]);
  assert.ok(filterAchievementLibraryCards(model.cards,{type:"seasonal"}).some(item=>item.id===summer.id));
  assert.deepEqual(filterAchievementLibraryCards(model.cards,{status:"awaiting_data_source"}).map(item=>item.id),[coffee.id,ACHIEVEMENT_DEFINITION_IDS.tea]);
  assert.equal(filterAchievementLibraryCards(model.cards,{unit:"kilogram"}).length,2);
  assert.deepEqual(filterAchievementLibraryCards(model.cards,{search:"agachamento",family:squat.familyId,type:"continuous",status:"active",unit:"kilogram"}).map(item=>item.id),[squat.id]);
});

test("detalhes mantêm ID, família, tipo e unidade técnicos protegidos",()=>{
  const item=card(masterModel(),ACHIEVEMENT_DEFINITION_IDS.swing);assert.equal(item.id,ACHIEVEMENT_DEFINITION_IDS.swing);assert.equal(item.technical.id,item.id);assert.equal(item.technical.familyId,item.familyId);assert.equal(item.technical.type,"continuous");assert.equal(item.technical.storageUnit,"repetition");
  const blocked=prepareAchievementCatalogChange({role:"guild-master",catalog:cloneCatalog(),definitionId:item.id,changes:{familyId:"forged"}});assert.equal(blocked.applied,false);assert.equal(blocked.reason,"protected-field");
});

test("nome e descrição válidos preservam o ID; vazios e limites inválidos são rejeitados",()=>{
  const catalog=cloneCatalog(),id=ACHIEVEMENT_DEFINITION_IDS.swing,changed=prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,changes:{name:"  Swing oficial  ",description:" Descrição oficial ",displayOrder:50}});
  assert.equal(changed.applied,true);const definition=changed.catalog.definitions.find(item=>item.id===id);assert.equal(definition.id,id);assert.equal(definition.name,"Swing oficial");assert.equal(definition.description,"Descrição oficial");
  assert.equal(prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,changes:{name:""}}).reason,"name-invalid");assert.equal(prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,changes:{description:""}}).reason,"description-invalid");
});

test("ordem é numérica, determinística e conflitos são rejeitados",()=>{
  const catalog=cloneCatalog(),id=ACHIEVEMENT_DEFINITION_IDS.swing,valid=prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,changes:{displayOrder:55}});assert.equal(valid.applied,true);assert.equal(valid.catalog.definitions.find(item=>item.id===id).displayOrder,55);
  assert.equal(prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,changes:{displayOrder:60}}).reason,"display-order-conflict");assert.equal(prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,changes:{displayOrder:-1}}).applied,false);
});

test("marcos exigem confirmação, valores positivos, únicos e crescentes",()=>{
  const catalog=cloneCatalog(),id=ACHIEVEMENT_DEFINITION_IDS.swing,original=catalog.definitions.find(item=>item.id===id),values=[200,500,1000,2500,5000];
  assert.equal(prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,action:"milestones",changes:{values}}).reason,"confirmation-required");
  const valid=prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,action:"milestones",changes:{values},confirmed:true});assert.equal(valid.applied,true);const next=valid.catalog.definitions.find(item=>item.id===id);assert.deepEqual(next.milestones.map(item=>item.value),values);assert.deepEqual(next.milestones.map(item=>item.id),original.milestones.map(item=>item.id));assert.equal(next.storageUnit,original.storageUnit);
  for(const invalid of [[0,500,1000,2500,5000],[100,500,500,2500,5000],[500,100,1000,2500,5000]])assert.equal(prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,action:"milestones",changes:{values:invalid},confirmed:true}).applied,false);
});

test("leitura da Biblioteca nunca escreve e preserva JSON inválido e versões futuras",()=>{
  const empty=storage(),missing=readAchievementCatalogForLibrary(empty);assert.equal(missing.compatible,true);assert.equal(missing.catalog.definitions.length,18);assert.deepEqual(empty.writes,[]);
  const invalid=storage({[ACHIEVEMENT_CATALOG_STORAGE_KEY]:"{"}),invalidRead=readAchievementCatalogForLibrary(invalid);assert.equal(invalidRead.compatible,false);assert.equal(invalid.getItem(ACHIEVEMENT_CATALOG_STORAGE_KEY),"{");assert.deepEqual(invalid.writes,[]);
  const futureRaw=JSON.stringify({schemaVersion:99,evaluatorActivationDate:null,definitions:[]}),future=storage({[ACHIEVEMENT_CATALOG_STORAGE_KEY]:futureRaw}),futureRead=readAchievementCatalogForLibrary(future);assert.equal(futureRead.compatible,false);assert.equal(future.getItem(ACHIEVEMENT_CATALOG_STORAGE_KEY),futureRaw);assert.deepEqual(future.writes,[]);
});

test("persistência escreve somente o catálogo em alteração válida e evita no-op",()=>{
  const catalog=cloneCatalog(),raw=JSON.stringify(catalog),inventory=JSON.stringify({schemaVersion:1,inventories:[{practitionerId:"test",items:[{id:"earned"}]}]}),legacy="legacy-preserved",store=storage({[ACHIEVEMENT_CATALOG_STORAGE_KEY]:raw,[ACHIEVEMENT_INVENTORY_STORAGE_KEY]:inventory,"rpg-terra-achievements":legacy}),read=readAchievementCatalogForLibrary(store),change=prepareAchievementCatalogChange({role:"guild-master",catalog:read.catalog,definitionId:ACHIEVEMENT_DEFINITION_IDS.swing,changes:{name:"Swing persistido"}}),saved=persistAchievementCatalogChange(store,read,change);
  assert.equal(saved.written,true);assert.deepEqual(store.writes.map(item=>item[0]),[ACHIEVEMENT_CATALOG_STORAGE_KEY]);assert.equal(store.getItem(ACHIEVEMENT_INVENTORY_STORAGE_KEY),inventory);assert.equal(store.getItem("rpg-terra-achievements"),legacy);assert.equal(saved.catalog.evaluatorActivationDate,null);
  const noOp=persistAchievementCatalogChange(store,readAchievementCatalogForLibrary(store),{applied:true,catalog:saved.catalog});assert.equal(noOp.written,false);assert.equal(store.writes.length,1);
});

test("arquivamento e restauração exigem confirmação, preservam ID e não duplicam",()=>{
  const catalog=cloneCatalog(),id=ACHIEVEMENT_DEFINITION_IDS.swing;assert.equal(prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,action:"archive"}).reason,"confirmation-required");
  const archived=prepareAchievementCatalogChange({role:"guild-master",catalog,definitionId:id,action:"archive",confirmed:true});assert.equal(archived.applied,true);assert.equal(archived.catalog.definitions.find(item=>item.id===id).status,"archived");assert.equal(archived.catalog.definitions.filter(item=>item.id===id).length,1);
  const restored=prepareAchievementCatalogChange({role:"guild-master",catalog:archived.catalog,definitionId:id,action:"restore",confirmed:true});assert.equal(restored.catalog.definitions.find(item=>item.id===id).status,"active");assert.equal(restored.catalog.definitions.filter(item=>item.id===id).length,1);
});

test("Café e Chá permanecem separados e aguardando fonte oficial",()=>{
  const model=masterModel(),coffee=card(model,ACHIEVEMENT_DEFINITION_IDS.coffee),tea=card(model,ACHIEVEMENT_DEFINITION_IDS.tea);assert.equal(coffee.status,"awaiting_data_source");assert.equal(tea.status,"awaiting_data_source");assert.notEqual(coffee.id,tea.id);assert.match(coffee.awaitingReason,/fonte oficial/i);
  assert.equal(prepareAchievementCatalogChange({role:"guild-master",catalog:cloneCatalog(),definitionId:coffee.id,action:"archive",confirmed:true}).reason,"awaiting-protected");
});

test("regras sazonais são legíveis e preservam meses, datas e IDs",()=>{
  const model=masterModel({},2026),summer=card(model,SEASON_TEMPLATE_IDS.summer),winter=card(model,SEASON_TEMPLATE_IDS.winter),annual=card(model,SEASON_TEMPLATE_IDS.fourSeasons);
  assert.deepEqual(summer.seasonPreview.months.map(item=>item.label),["dezembro/2025","janeiro/2026","fevereiro/2026"]);assert.equal(winter.seasonPreview.months.at(-1).label,"agosto/2026");assert.equal(winter.seasonPreview.periodLabel,"01/06/2026 a 31/08/2026");assert.equal(summer.seasonal.decemberMinimumCompletedWorkouts,2);assert.equal(summer.seasonal.decemberEligibleThroughDay,20);assert.equal(summer.seasonPreview.id,`${SEASON_TEMPLATE_IDS.summer}:2026`);assert.deepEqual(annual.seasonPreview.dependencies,["Verão","Outono","Inverno","Primavera"]);
});

test("integração exige autenticação do Mestre e não oferece acesso forjado",async()=>{
  const page=await readFile(new URL("../app/page.tsx",import.meta.url),"utf8"),component=await readFile(new URL("../components/achievements/MasterAchievementLibrary.tsx",import.meta.url),"utf8");
  assert.match(page,/allowedTrainerTab\(currentRole,"achievements"\)/);assert.match(page,/adminTab === "achievements" && currentRole === "guild-master" && trainerAuthorized/);assert.match(page,/if\(currentRole!=="guild-master"\|\|!trainerAuthorized\)return/);assert.doesNotMatch(page,/ensureAchievementCatalog\(window\.localStorage\)/);assert.doesNotMatch(component,/localStorage|sessionStorage|processTestAchievementCompletion|evaluateAchievementEngine/);
});

test("UI protege campos estruturais, confirma ações sensíveis e não oferece exclusão",async()=>{
  const component=await readFile(new URL("../components/achievements/MasterAchievementLibrary.tsx",import.meta.url),"utf8"),domain=await readFile(new URL("../app/achievement-library.mjs",import.meta.url),"utf8"),css=await readFile(new URL("../app/globals.css",import.meta.url),"utf8");
  assert.match(component,/ID técnico/);assert.match(component,/Somente leitura/);assert.match(component,/Protegid[oa]/);assert.match(component,/Alterar este marco poderá modificar o progresso calculado/);assert.match(component,/Arquivar conquista/);assert.match(component,/Restaurar conquista/);assert.match(component,/AchievementEmblem/);assert.doesNotMatch(component,/Excluir permanentemente|grantAchievement|awardAchievement|toast|notification|<img/);assert.doesNotMatch(domain,/Supabase|fetch\(|rpg-terra-achievements|processTestAchievementCompletion|incorporateAchievementCandidates/);assert.match(css,/achievement-library-grid/);assert.match(css,/@media\(max-width:680px\)/);
});

test("cancelar e abrir são locais da interface; perfis, XP, ranking e Galeria ficam isolados",async()=>{
  const component=await readFile(new URL("../components/achievements/MasterAchievementLibrary.tsx",import.meta.url),"utf8"),page=await readFile(new URL("../app/page.tsx",import.meta.url),"utf8");
  assert.match(component,/onClick=\{\(\)=>setEditing\(false\)\}>Cancelar/);assert.doesNotMatch(component,/setItem|removeItem|workoutHistory|trainingLog|xpGranted|ranking/);assert.match(page,/isAuthorizedTestAchievementProfile\(achievementProfile\)/);assert.match(page,/completedWorkoutSessions\.current\.has\(executionId\)/);assert.match(page,/achievementGalleryVisible && <button/);
});
