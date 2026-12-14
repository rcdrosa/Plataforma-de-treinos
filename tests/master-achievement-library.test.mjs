import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  CATALOGO_CONQUISTAS_STORAGE_KEY, CONQUISTA_DEFINITION_IDS, INITIAL_CATALOGO_CONQUISTAS,
  MODELO_TEMPORADA_IDS,
} from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import {
  buildBibliotecaConquistasAdministrador, canManageBibliotecaConquistas, filterBibliotecaConquistasCards,
  persistCatalogoConquistasChange, prepareCatalogoConquistasChange, readCatalogoConquistasForBiblioteca,
} from "../src/funcionalidades/gamificacao/biblioteca-conquistas.mjs";
import { INVENTARIO_CONQUISTAS_STORAGE_KEY } from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";
import { allowedAbaTreinador, safeAbaTreinador } from "../src/app/controle-acesso.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

function storage(initial={}) { const values=new Map(Object.entries(initial)),writes=[];return{values,writes,getItem:key=>values.get(key)??null,setItem(key,value){writes.push([key,value]);values.set(key,value)},removeItem:key=>values.delete(key)}; }
const cloneCatalogo=()=>structuredClone(INITIAL_CATALOGO_CONQUISTAS);
const administradorModel=(filters={},referenceYear=2026,catalogo=cloneCatalogo())=>buildBibliotecaConquistasAdministrador({role:"guild-master",catalog: catalogo,filters,referenceYear});
const card=(model,id)=>model.cards.find(item=>item.id===id);

test("somente a permissão real do Mestre expõe e administra a Biblioteca",()=>{
  assert.equal(canManageBibliotecaConquistas("guild-master"),true);assert.equal(canManageBibliotecaConquistas("counselor"),false);assert.equal(canManageBibliotecaConquistas("practitioner"),false);
  assert.equal(buildBibliotecaConquistasAdministrador({role:"counselor"}).visible,false);assert.equal(buildBibliotecaConquistasAdministrador({role:"practitioner"}).visible,false);assert.equal(buildBibliotecaConquistasAdministrador({role:"Mestre"}).visible,false);
  assert.equal(allowedAbaTreinador("guild-master","achievements"),true);assert.equal(allowedAbaTreinador("counselor","achievements"),false);assert.equal(safeAbaTreinador("counselor","achievements"),"workouts");
});

test("resumo e cartões derivam integralmente o catálogo oficial",()=>{
  const model=administradorModel();assert.equal(model.cards.length,INITIAL_CATALOGO_CONQUISTAS.definitions.length);assert.deepEqual(model.cards.map(item=>item.id),[...INITIAL_CATALOGO_CONQUISTAS.definitions].sort((a,b)=>a.displayOrder-b.displayOrder).map(item=>item.id));
  assert.deepEqual({total:model.summary.total,active:model.summary.active,archived:model.summary.archived,awaiting:model.summary.awaitingDataSource},{total:18,active:16,archived:0,awaiting:2});
  assert.equal(Object.values(model.summary.byFamily).reduce((sum,value)=>sum+value,0),18);assert.equal(Object.values(model.summary.byType).reduce((sum,value)=>sum+value,0),18);
});

test("pesquisa encontra nome, descrição e família ignorando caixa e acentos",()=>{
  const cards=administradorModel().cards;
  assert.deepEqual(filterBibliotecaConquistasCards(cards,{search:"LEVANTAMENTO TERRA"}).map(item=>item.id),[CONQUISTA_DEFINITION_IDS.deadlift]);
  assert.ok(filterBibliotecaConquistasCards(cards,{search:"distancia acumulada"}).some(item=>item.id===CONQUISTA_DEFINITION_IDS.farmerWalk));
  assert.ok(filterBibliotecaConquistasCards(cards,{search:"ABDOMINAIS"}).length>=2);
});

test("família, tipo, estado e unidade filtram isolados e em conjunto",()=>{
  const model=administradorModel(),squat=card(model,CONQUISTA_DEFINITION_IDS.squat),summer=card(model,MODELO_TEMPORADA_IDS.summer),cafe=card(model,CONQUISTA_DEFINITION_IDS.coffee);
  assert.deepEqual(filterBibliotecaConquistasCards(model.cards,{family:squat.familyId}).map(item=>item.id),[squat.id]);
  assert.ok(filterBibliotecaConquistasCards(model.cards,{type:"seasonal"}).some(item=>item.id===summer.id));
  assert.deepEqual(filterBibliotecaConquistasCards(model.cards,{status:"awaiting_data_source"}).map(item=>item.id),[cafe.id,CONQUISTA_DEFINITION_IDS.tea]);
  assert.equal(filterBibliotecaConquistasCards(model.cards,{unit:"kilogram"}).length,2);
  assert.deepEqual(filterBibliotecaConquistasCards(model.cards,{search:"agachamento",family:squat.familyId,type:"continuous",status:"active",unit:"kilogram"}).map(item=>item.id),[squat.id]);
});

test("detalhes mantêm ID, família, tipo e unidade técnicos protegidos",()=>{
  const item=card(administradorModel(),CONQUISTA_DEFINITION_IDS.swing);assert.equal(item.id,CONQUISTA_DEFINITION_IDS.swing);assert.equal(item.technical.id,item.id);assert.equal(item.technical.familyId,item.familyId);assert.equal(item.technical.type,"continuous");assert.equal(item.technical.storageUnit,"repetition");
  const blocked=prepareCatalogoConquistasChange({role:"guild-master",catalog:cloneCatalogo(),definitionId:item.id,changes:{familyId:"forged"}});assert.equal(blocked.applied,false);assert.equal(blocked.reason,"protected-field");
});

test("nome e descrição válidos preservam o ID; vazios e limites inválidos são rejeitados",()=>{
  const catalogo=cloneCatalogo(),id=CONQUISTA_DEFINITION_IDS.swing,changed=prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,changes:{name:"  Swing oficial  ",description:" Descrição oficial ",displayOrder:50}});
  assert.equal(changed.applied,true);const definition=changed.catalog.definitions.find(item=>item.id===id);assert.equal(definition.id,id);assert.equal(definition.name,"Swing oficial");assert.equal(definition.description,"Descrição oficial");
  assert.equal(prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,changes:{name:""}}).reason,"name-invalid");assert.equal(prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,changes:{description:""}}).reason,"description-invalid");
});

test("ordem é numérica, determinística e conflitos são rejeitados",()=>{
  const catalogo=cloneCatalogo(),id=CONQUISTA_DEFINITION_IDS.swing,valid=prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,changes:{displayOrder:55}});assert.equal(valid.applied,true);assert.equal(valid.catalog.definitions.find(item=>item.id===id).displayOrder,55);
  assert.equal(prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,changes:{displayOrder:60}}).reason,"display-order-conflict");assert.equal(prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,changes:{displayOrder:-1}}).applied,false);
});

test("marcos exigem confirmação, valores positivos, únicos e crescentes",()=>{
  const catalogo=cloneCatalogo(),id=CONQUISTA_DEFINITION_IDS.swing,original=catalogo.definitions.find(item=>item.id===id),values=[200,500,1000,2500,5000];
  assert.equal(prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,action:"milestones",changes:{values}}).reason,"confirmation-required");
  const valid=prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,action:"milestones",changes:{values},confirmed:true});assert.equal(valid.applied,true);const next=valid.catalog.definitions.find(item=>item.id===id);assert.deepEqual(next.milestones.map(item=>item.value),values);assert.deepEqual(next.milestones.map(item=>item.id),original.milestones.map(item=>item.id));assert.equal(next.storageUnit,original.storageUnit);
  for(const invalid of [[0,500,1000,2500,5000],[100,500,500,2500,5000],[500,100,1000,2500,5000]])assert.equal(prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,action:"milestones",changes:{values:invalid},confirmed:true}).applied,false);
});

test("leitura da Biblioteca nunca escreve e preserva JSON inválido e versões futuras",()=>{
  const empty=storage(),missing=readCatalogoConquistasForBiblioteca(empty);assert.equal(missing.compatible,true);assert.equal(missing.catalog.definitions.length,18);assert.deepEqual(empty.writes,[]);
  const invalid=storage({[CATALOGO_CONQUISTAS_STORAGE_KEY]:"{"}),invalidRead=readCatalogoConquistasForBiblioteca(invalid);assert.equal(invalidRead.compatible,false);assert.equal(invalid.getItem(CATALOGO_CONQUISTAS_STORAGE_KEY),"{");assert.deepEqual(invalid.writes,[]);
  const futureRaw=JSON.stringify({schemaVersion:99,evaluatorActivationDate:null,definitions:[]}),future=storage({[CATALOGO_CONQUISTAS_STORAGE_KEY]:futureRaw}),futureRead=readCatalogoConquistasForBiblioteca(future);assert.equal(futureRead.compatible,false);assert.equal(future.getItem(CATALOGO_CONQUISTAS_STORAGE_KEY),futureRaw);assert.deepEqual(future.writes,[]);
});

test("persistência escreve somente o catálogo em alteração válida e evita no-op",()=>{
  const catalogo=cloneCatalogo(),raw=JSON.stringify(catalogo),inventario=JSON.stringify({schemaVersion:1,inventories:[{practitionerId:"test",items:[{id:"earned"}]}]}),store=storage({[CATALOGO_CONQUISTAS_STORAGE_KEY]:raw,[INVENTARIO_CONQUISTAS_STORAGE_KEY]:inventario}),read=readCatalogoConquistasForBiblioteca(store),change=prepareCatalogoConquistasChange({role:"guild-master",catalog:read.catalog,definitionId:CONQUISTA_DEFINITION_IDS.swing,changes:{name:"Swing persistido"}}),saved=persistCatalogoConquistasChange(store,read,change);
  assert.equal(saved.written,true);assert.deepEqual(store.writes.map(item=>item[0]),[CATALOGO_CONQUISTAS_STORAGE_KEY]);assert.equal(store.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY),inventario);assert.equal(saved.catalog.evaluatorActivationDate,null);
  const noOp=persistCatalogoConquistasChange(store,readCatalogoConquistasForBiblioteca(store),{applied:true,catalog:saved.catalog});assert.equal(noOp.written,false);assert.equal(store.writes.length,1);
});

test("arquivamento e restauração exigem confirmação, preservam ID e não duplicam",()=>{
  const catalogo=cloneCatalogo(),id=CONQUISTA_DEFINITION_IDS.swing;assert.equal(prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,action:"archive"}).reason,"confirmation-required");
  const archived=prepareCatalogoConquistasChange({role:"guild-master",catalog: catalogo,definitionId:id,action:"archive",confirmed:true});assert.equal(archived.applied,true);assert.equal(archived.catalog.definitions.find(item=>item.id===id).status,"archived");assert.equal(archived.catalog.definitions.filter(item=>item.id===id).length,1);
  const restored=prepareCatalogoConquistasChange({role:"guild-master",catalog:archived.catalog,definitionId:id,action:"restore",confirmed:true});assert.equal(restored.catalog.definitions.find(item=>item.id===id).status,"active");assert.equal(restored.catalog.definitions.filter(item=>item.id===id).length,1);
});

test("Café e Chá permanecem separados e aguardando fonte oficial",()=>{
  const model=administradorModel(),cafe=card(model,CONQUISTA_DEFINITION_IDS.coffee),cha=card(model,CONQUISTA_DEFINITION_IDS.tea);assert.equal(cafe.status,"awaiting_data_source");assert.equal(cha.status,"awaiting_data_source");assert.notEqual(cafe.id,cha.id);assert.match(cafe.awaitingReason,/fonte oficial/i);
  assert.equal(prepareCatalogoConquistasChange({role:"guild-master",catalog:cloneCatalogo(),definitionId:cafe.id,action:"archive",confirmed:true}).reason,"awaiting-protected");
});

test("regras sazonais são legíveis e preservam meses, datas e IDs",()=>{
  const model=administradorModel({},2026),summer=card(model,MODELO_TEMPORADA_IDS.summer),winter=card(model,MODELO_TEMPORADA_IDS.winter),anual=card(model,MODELO_TEMPORADA_IDS.fourSeasons);
  assert.deepEqual(summer.seasonPreview.months.map(item=>item.label),["dezembro de 2025","janeiro de 2026","fevereiro de 2026"]);assert.equal(winter.seasonPreview.months.at(-1).label,"agosto de 2026");assert.equal(winter.seasonPreview.periodLabel,"01/06/2026 a 31/08/2026");assert.equal(summer.seasonal.decemberMinimumCompletedWorkouts,2);assert.equal(summer.seasonal.decemberEligibleThroughDay,20);assert.equal(summer.seasonPreview.id,`${MODELO_TEMPORADA_IDS.summer}:2026`);assert.deepEqual(anual.seasonPreview.dependencies,["Verão","Outono","Inverno","Primavera"]);
});

test("integração exige autenticação do Mestre e não oferece acesso forjado",async()=>{
  const page=await readAppSource(),component=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/BibliotecaConquistasAdministrador.tsx",import.meta.url),"utf8");
  assert.match(page,/allowedAbaTreinador\(currentRole,"achievements"\)/);assert.match(page,/adminAba === "achievements" && currentRole === "guild-master" && treinadorAuthorized/);assert.match(page,/if\(currentRole!=="guild-master"\|\|!treinadorAuthorized\)return/);assert.doesNotMatch(page,/ensureCatalogoConquistas\((?:window\.localStorage|appStorage)\)/);assert.doesNotMatch(component,/localStorage|sessionStorage|processTestConclusaoConquista|evaluateConquistaEngine/);
});

test("UI protege campos estruturais, confirma ações sensíveis e não oferece exclusão",async()=>{
  const component=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/BibliotecaConquistasAdministrador.tsx",import.meta.url),"utf8"),domain=await readFile(new URL("../src/funcionalidades/gamificacao/biblioteca-conquistas.mjs",import.meta.url),"utf8"),css=await readFile(new URL("../src/app/globals.css",import.meta.url),"utf8");
  assert.match(component,/ID técnico/);assert.match(component,/Somente leitura/);assert.match(component,/Protegid[oa]/);assert.match(component,/Alterar este marco poderá modificar o progresso calculado/);assert.match(component,/Arquivar conquista/);assert.match(component,/Restaurar conquista/);assert.match(component,/EmblemaConquista/);assert.doesNotMatch(component,/Excluir permanentemente|grantAchievement|awardAchievement|toast|notification|<img/);assert.doesNotMatch(domain,/Supabase|fetch\(|processTestConclusaoConquista|incorporateConquistaCandidates/);assert.match(css,/achievement-library-grid/);assert.match(css,/@media\(max-width:680px\)/);
});

test("cancelar e abrir são locais da interface; perfis, XP, ranking e Galeria ficam isolados",async()=>{
  const component=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/BibliotecaConquistasAdministrador.tsx",import.meta.url),"utf8"),page=await readAppSource();
  assert.match(component,/onClick=\{\(\)=>setEditing\(false\)\}>Cancelar/);assert.doesNotMatch(component,/setItem|removeItem|workoutHistory|trainingLog|xpGranted|ranking/);assert.match(page,/isAuthorizedTestPerfilConquista\(perfilConquista\)/);assert.match(page,/completedTreinoSessions\.current\.has\(executionId\)/);assert.match(page,/galeriaConquistasVisible && <button/);
});
