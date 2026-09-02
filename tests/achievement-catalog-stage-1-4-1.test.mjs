import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import "./continuous-achievement-evaluator.test.mjs";
import "./consecutive-weeks-evaluator.test.mjs";
import "./seasonal-achievement-evaluator.test.mjs";
import "./legacy-achievements-visual-removal.test.mjs";
import "./achievement-inventory.test.mjs";
import "./achievement-engine.test.mjs";
import "./test-achievement-persistence.test.mjs";
import "./practitioner-achievement-gallery.test.mjs";
import "./repeated-test-workout-completion.test.mjs";
import "./master-achievement-library.test.mjs";
import "./achievement-emblems.test.mjs";
import "./practitioner-earned-emblems.test.mjs";
import "./special-achievements.test.mjs";
import "./special-achievement-grants.test.mjs";
import "./achievement-notifications.test.mjs";
import "./free-workout-selection.test.mjs";
import "./real-achievement-activation.test.mjs";
import "./xp-progression.cases.mjs";
import "./xp-rewards.cases.mjs";
import "./practitioner-registration.test.mjs";
import { ACHIEVEMENT_FAMILY_IDS } from "../app/exercise-library.mjs";
import {
  ACHIEVEMENT_CATALOG_SCHEMA_VERSION, ACHIEVEMENT_CATALOG_STORAGE_KEY,
  ACHIEVEMENT_DEFINITION_IDS, ACHIEVEMENT_TYPES, INITIAL_ACHIEVEMENT_CATALOG,
  INITIAL_ACHIEVEMENT_DEFINITIONS, SEASON_TEMPLATE_IDS, archiveAchievementDefinition,
  createSeasonEdition, ensureAchievementCatalog, restoreAchievementDefinition,
  seedAchievementCatalog, validateAchievementCatalog, validateAchievementDefinition,
  validateAchievementDefinitionChange,
} from "../app/achievement-catalog.mjs";

const byId = id => INITIAL_ACHIEVEMENT_DEFINITIONS.find(item => item.id === id);
const values = id => byId(id).milestones.map(item => item.value);
const memoryStorage = initial => { const data = new Map(Object.entries(initial || {})); return { getItem:key=>data.has(key)?data.get(key):null,setItem:(key,value)=>data.set(key,value),snapshot:()=>Object.fromEntries(data) }; };

test("catálogo inicial contém 13 linhas mensuráveis e cinco templates sazonais",()=>{assert.equal(INITIAL_ACHIEVEMENT_DEFINITIONS.length,18);assert.deepEqual(validateAchievementCatalog(INITIAL_ACHIEVEMENT_CATALOG),[])});
test("IDs das definições são estáveis e únicos",()=>{assert.equal(new Set(INITIAL_ACHIEVEMENT_DEFINITIONS.map(item=>item.id)).size,18);assert.equal(ACHIEVEMENT_DEFINITION_IDS.completedWorkouts,"achievement-completed-workouts-v1")});
test("tipos públicos ficam limitados a contínua e sequência",()=>{assert.deepEqual(ACHIEVEMENT_TYPES,["continuous","streak"]);assert.equal(INITIAL_ACHIEVEMENT_DEFINITIONS.every(item=>ACHIEVEMENT_TYPES.includes(item.type)),true)});
test("marcos de treinos e meses são exatos",()=>{assert.deepEqual(values(ACHIEVEMENT_DEFINITION_IDS.completedWorkouts),[10,20,50,75,100,250,500]);assert.deepEqual(values(ACHIEVEMENT_DEFINITION_IDS.activeMonths),[1,3,6,12,24,36])});
test("marcos de tonelagem são exatos em quilogramas e apresentados em toneladas",()=>{for(const id of [ACHIEVEMENT_DEFINITION_IDS.squat,ACHIEVEMENT_DEFINITION_IDS.deadlift]){const item=byId(id);assert.equal(item.storageUnit,"kilogram");assert.equal(item.presentationUnit,"tonne");assert.deepEqual(values(id),[1000,5000,10000,25000,50000]);assert.deepEqual(item.milestones.map(mark=>mark.presentationValue),[1,5,10,25,50])}});
test("marcos de Swing, Apoios e abdominais por repetição são exatos",()=>{for(const id of [ACHIEVEMENT_DEFINITION_IDS.swing,ACHIEVEMENT_DEFINITION_IDS.supports,ACHIEVEMENT_DEFINITION_IDS.abdominalRepetitions])assert.deepEqual(values(id),[100,500,1000,2500,5000])});
test("caminhada usa metros e marcos exatos",()=>{const item=byId(ACHIEVEMENT_DEFINITION_IDS.farmerWalk);assert.equal(item.storageUnit,"meter");assert.deepEqual(values(item.id),[100,500,1000,5000,10000])});
test("barra fixa possui seus marcos exatos",()=>assert.deepEqual(values(ACHIEVEMENT_DEFINITION_IDS.pullUp),[10,50,100,250,500]));
test("isometria usa segundos e marcos exatos",()=>{const item=byId(ACHIEVEMENT_DEFINITION_IDS.abdominalIsometry);assert.equal(item.storageUnit,"second");assert.deepEqual(values(item.id),[300,900,1800,3600,7200])});
test("abdominais por repetição e isometria são linhas independentes",()=>{const repetitions=byId(ACHIEVEMENT_DEFINITION_IDS.abdominalRepetitions),isometry=byId(ACHIEVEMENT_DEFINITION_IDS.abdominalIsometry);assert.notEqual(repetitions.id,isometry.id);assert.notEqual(repetitions.metricKey,isometry.metricKey);assert.equal(repetitions.familyId,ACHIEVEMENT_FAMILY_IDS.abdominals);assert.equal(isometry.familyId,ACHIEVEMENT_FAMILY_IDS.abdominals)});
test("café e chá são métricas independentes com limite futuro de um por treino",()=>{const coffee=byId(ACHIEVEMENT_DEFINITION_IDS.coffee),tea=byId(ACHIEVEMENT_DEFINITION_IDS.tea);assert.notEqual(coffee.metricKey,tea.metricKey);assert.deepEqual(values(coffee.id),[1,10,25,50,100]);assert.deepEqual(values(tea.id),[1,10,25,50,100]);assert.equal(coffee.ruleConfig.maximumPerWorkout,1);assert.equal(tea.ruleConfig.maximumPerWorkout,1)});
test("mês ativo exige quatro treinos",()=>assert.equal(byId(ACHIEVEMENT_DEFINITION_IDS.activeMonths).ruleConfig.minimumCompletedWorkouts,4));
test("sequência usa semana de segunda a domingo e um treino mínimo",()=>{const config=byId(ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks).ruleConfig;assert.equal(config.weekStartsOn,1);assert.equal(config.weekEndsOn,0);assert.equal(config.minimumCompletedWorkouts,1)});
test("marcos de semanas consecutivas são exatos",()=>assert.deepEqual(values(ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks),[4,8,12,26,52]));
test("congelamento de dezembro cobre 21 a 31 e retorna em primeiro de janeiro",()=>assert.deepEqual(byId(ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks).ruleConfig.decemberFreeze,{requiredThroughDay:20,freezeFromDay:21,freezeThroughDay:31,resumeMonth:1,resumeDay:1,behavior:"hold"}));
test("templates usam meses completos do Hemisfério Sul",()=>{assert.deepEqual(byId(SEASON_TEMPLATE_IDS.summer).seasonal.months,[12,1,2]);assert.deepEqual(byId(SEASON_TEMPLATE_IDS.autumn).seasonal.months,[3,4,5]);assert.deepEqual(byId(SEASON_TEMPLATE_IDS.winter).seasonal.months,[6,7,8]);assert.deepEqual(byId(SEASON_TEMPLATE_IDS.spring).seasonal.months,[9,10,11])});
test("Verão declara mínimo normal e exceção completa de dezembro",()=>assert.deepEqual(byId(SEASON_TEMPLATE_IDS.summer).seasonal,{months:[12,1,2],yearIdentity:"ending_year",minimumCompletedWorkoutsPerMonth:4,decemberMinimumCompletedWorkouts:2,decemberEligibleThroughDay:20,decemberFreeze:{fromDay:21,throughDay:31}}));
test("Verão recebe o ano em que termina",()=>{const edition=createSeasonEdition(SEASON_TEMPLATE_IDS.summer,2026);assert.equal(edition.id,`${SEASON_TEMPLATE_IDS.summer}:2026`);assert.deepEqual(edition.months,[{year:2025,month:12},{year:2026,month:1},{year:2026,month:2}])});
test("demais estações usam o ano civil",()=>assert.deepEqual(createSeasonEdition(SEASON_TEMPLATE_IDS.autumn,2026).months,[{year:2026,month:3},{year:2026,month:4},{year:2026,month:5}]));
test("Quatro Estações depende das quatro edições do mesmo ano",()=>{const edition=createSeasonEdition(SEASON_TEMPLATE_IDS.fourSeasons,2026);assert.deepEqual(edition.requires,[SEASON_TEMPLATE_IDS.summer,SEASON_TEMPLATE_IDS.autumn,SEASON_TEMPLATE_IDS.winter,SEASON_TEMPLATE_IDS.spring].map(id=>`${id}:2026`));assert.equal(byId(SEASON_TEMPLATE_IDS.fourSeasons).seasonal.preserveIndividualAwards,true)});
test("IDs de edições sazonais são determinísticos",()=>assert.deepEqual(createSeasonEdition(SEASON_TEMPLATE_IDS.winter,2030),createSeasonEdition(SEASON_TEMPLATE_IDS.winter,2030)));
test("seed é idempotente e usa schema explícito sem ativar avaliador",()=>{const first=seedAchievementCatalog(null),second=seedAchievementCatalog(first);assert.deepEqual(second,first);assert.equal(first.schemaVersion,ACHIEVEMENT_CATALOG_SCHEMA_VERSION);assert.equal(first.evaluatorActivationDate,null)});
test("seed preserva edições válidas e ordem futura sem usar nome como identidade",()=>{const changed={...byId(ACHIEVEMENT_DEFINITION_IDS.swing),name:"Nome futuro",description:"Descrição futura",displayOrder:501};const result=seedAchievementCatalog({schemaVersion:1,evaluatorActivationDate:null,definitions:[changed]});assert.equal(result.definitions.find(item=>item.id===changed.id).name,"Nome futuro");assert.equal(result.definitions.find(item=>item.id===changed.id).displayOrder,501)});
test("definição arquivada não é restaurada pela hidratação",()=>{const archived={...byId(ACHIEVEMENT_DEFINITION_IDS.swing),status:"archived"};assert.equal(seedAchievementCatalog({definitions:[archived]}).definitions.find(item=>item.id===archived.id).status,"archived")});
test("estado arquivado sobrevive até a dados parcialmente inválidos",()=>{const archived={...byId(ACHIEVEMENT_DEFINITION_IDS.swing),status:"archived",storageUnit:"meter"};assert.equal(seedAchievementCatalog({definitions:[archived]}).definitions.find(item=>item.id===archived.id).status,"archived")});
test("hidratação tolera JSON inválido e não duplica em nova leitura",()=>{const storage=memoryStorage({[ACHIEVEMENT_CATALOG_STORAGE_KEY]:"{"});const first=ensureAchievementCatalog(storage),second=ensureAchievementCatalog(storage);assert.deepEqual(second,first);assert.equal(new Set(second.definitions.map(item=>item.id)).size,18)});
test("arquivamento e restauração são puros e não excluem definições",()=>{const archived=archiveAchievementDefinition(INITIAL_ACHIEVEMENT_CATALOG,ACHIEVEMENT_DEFINITION_IDS.tea);const restored=restoreAchievementDefinition(archived,ACHIEVEMENT_DEFINITION_IDS.tea);assert.equal(archived.definitions.length,18);assert.equal(archived.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.tea).status,"archived");assert.equal(restored.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.tea).status,"active")});
test("validação rejeita marcos negativos, duplicados e fora de ordem",()=>{const source=byId(ACHIEVEMENT_DEFINITION_IDS.swing);for(const milestones of [[{...source.milestones[0],value:-1}],source.milestones.map((item,index)=>({...item,value:index<2?100:item.value})),[source.milestones[1],source.milestones[0]]])assert.notEqual(validateAchievementDefinition({...source,milestones}).length,0)});
test("validação rejeita unidade incompatível e família inexistente",()=>{const source=byId(ACHIEVEMENT_DEFINITION_IDS.swing);assert.match(validateAchievementDefinition({...source,storageUnit:"meter"}).join(","),/metric-unit/);assert.match(validateAchievementDefinition({...source,familyId:"missing"}).join(","),/family/)});
test("validação rejeita IDs e ordens duplicados no catálogo",()=>{const duplicate={...INITIAL_ACHIEVEMENT_CATALOG,definitions:[...INITIAL_ACHIEVEMENT_DEFINITIONS,INITIAL_ACHIEVEMENT_DEFINITIONS[0]]};assert.match(validateAchievementCatalog(duplicate).join(","),/duplicate/)});
test("alterações estruturais são permitidas antes de concessões",()=>{const source=byId(ACHIEVEMENT_DEFINITION_IDS.swing),next={...source,milestones:source.milestones.map((item,index)=>({...item,value:item.value+index+1}))};assert.equal(validateAchievementDefinitionChange(source,next,false).allowed,true)});
test("alterações estruturais ficam bloqueadas depois de concessões",()=>{const source=byId(ACHIEVEMENT_DEFINITION_IDS.swing),next={...source,metricKey:"family_distance",storageUnit:"meter",presentationUnit:"meter"};assert.equal(validateAchievementDefinitionChange(source,next,true).allowed,false)});
test("textos, chave visual e ordem continuam editáveis depois de concessões",()=>{const source=byId(ACHIEVEMENT_DEFINITION_IDS.swing),next={...source,name:"Novo nome",description:"Nova descrição",symbolKey:"future-symbol",displayOrder:999};assert.equal(validateAchievementDefinitionChange(source,next,true).allowed,true)});
test("catálogo não contém fórmulas livres, código ou progresso",()=>{const keys=[];const visit=value=>{if(!value||typeof value!=="object")return;for(const [key,nested] of Object.entries(value)){keys.push(key);visit(nested)}};visit(INITIAL_ACHIEVEMENT_CATALOG);for(const forbidden of ["formula","expression","eval","function","progress","awards","kudos","xpGranted","trainingLog","workoutHistory"])assert.equal(keys.includes(forbidden),false)});
test("persistência nova permanece isolada da chave e catálogo legados",async()=>{const page=await readFile(new URL("../app/page.tsx",import.meta.url),"utf8");assert.equal(ACHIEVEMENT_CATALOG_STORAGE_KEY,"rpg-terra-achievement-catalog-v1");assert.match(page,/"rpg-terra-achievements"/);assert.match(page,/readAchievementCatalogForLibrary\(window\.localStorage\)/);assert.doesNotMatch(await readFile(new URL("../app/achievement-catalog.mjs",import.meta.url),"utf8"),/rpg-terra-achievements"/)});
test("microetapa não altera CSS, cria tela ou integra o Criador",async()=>{const source=await readFile(new URL("../app/achievement-catalog.mjs",import.meta.url),"utf8");assert.doesNotMatch(source,/globals\.css|workout-creator|<section|<button/)});
