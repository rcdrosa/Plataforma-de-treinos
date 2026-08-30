import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  ACHIEVEMENT_DEFINITION_IDS,
  INITIAL_ACHIEVEMENT_CATALOG,
  SEASON_TEMPLATE_IDS,
} from "../app/achievement-catalog.mjs";
import {
  ACHIEVEMENT_EMBLEM_MAP,
  ACHIEVEMENT_EMBLEM_NUMBERING_MODES,
  ACHIEVEMENT_EMBLEM_YEARS,
  achievementEmblemHasDynamicPlate,
  formatAchievementEmblemValue,
  resolveAchievementEmblems,
  validateAchievementEmblemMap,
} from "../app/achievement-emblems.mjs";
import { buildMasterAchievementLibrary } from "../app/achievement-library.mjs";

const assetRoot=fileURLToPath(new URL("../public/achievements/v1/",import.meta.url));
const definition=id=>INITIAL_ACHIEVEMENT_CATALOG.definitions.find(item=>item.id===id);
const emblems=id=>resolveAchievementEmblems(definition(id));
async function filesBelow(directory) {
  const entries=await readdir(directory,{withFileTypes:true});
  return (await Promise.all(entries.map(entry=>entry.isDirectory()?filesBelow(`${directory}/${entry.name}`):[`${directory}/${entry.name}`]))).flat();
}

test("pacote público contém exatamente os 73 PNGs oficiais 1024 por 1024",async()=>{
  const files=await filesBelow(assetRoot);assert.equal(files.length,73);assert.equal(files.every(path=>path.endsWith(".png")),true);
  for(const path of files){const bytes=await readFile(path);assert.equal(bytes.readUInt32BE(16),1024,path);assert.equal(bytes.readUInt32BE(20),1024,path);}
});

test("mapa técnico possui 73 caminhos únicos e resolve todos no diretório público",async()=>{
  const files=await filesBelow(assetRoot),paths=new Set(files.map(path=>`/achievements/v1/${path.slice(assetRoot.length).replace(/^[/\\\\]/,"").replaceAll("\\","/")}`));
  assert.equal(ACHIEVEMENT_EMBLEM_MAP.length,73);assert.equal(new Set(ACHIEVEMENT_EMBLEM_MAP.map(item=>item.path)).size,73);assert.deepEqual(validateAchievementEmblemMap({assetPaths:paths}),[]);
  const incomplete=new Set(paths);incomplete.delete(ACHIEVEMENT_EMBLEM_MAP[0].path);assert.match(validateAchievementEmblemMap({assetPaths:incomplete}).join("\n"),/asset-path\.missing/);
  assert.match(validateAchievementEmblemMap({seasonYears:[2029]}).join("\n"),/season-year\.missing:2029/);
});

test("contagens por ID estável cobrem níveis, Abdominais, semanas, meses, treinos e estações",()=>{
  for(const id of [ACHIEVEMENT_DEFINITION_IDS.squat,ACHIEVEMENT_DEFINITION_IDS.deadlift,ACHIEVEMENT_DEFINITION_IDS.swing,ACHIEVEMENT_DEFINITION_IDS.farmerWalk,ACHIEVEMENT_DEFINITION_IDS.pullUp,ACHIEVEMENT_DEFINITION_IDS.supports])assert.equal(emblems(id).length,5,id);
  assert.equal(emblems(ACHIEVEMENT_DEFINITION_IDS.abdominalRepetitions).length+emblems(ACHIEVEMENT_DEFINITION_IDS.abdominalIsometry).length,10);
  assert.equal(emblems(ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks).length,5);assert.equal(emblems(ACHIEVEMENT_DEFINITION_IDS.activeMonths).length,6);assert.equal(emblems(ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).length,7);
  assert.equal(ACHIEVEMENT_EMBLEM_MAP.filter(item=>item.year).length,15);
});

test("edições sazonais 2026, 2027 e 2028 são distintas e incluem o Inverno 2028 revisado",async()=>{
  assert.deepEqual(ACHIEVEMENT_EMBLEM_YEARS,[2026,2027,2028]);
  for(const id of Object.values(SEASON_TEMPLATE_IDS)){const items=emblems(id);assert.deepEqual(items.map(item=>item.year),[2026,2027,2028]);assert.equal(new Set(items.map(item=>item.path)).size,3);}
  const winter=emblems(SEASON_TEMPLATE_IDS.winter).find(item=>item.year===2028),hash=createHash("sha256").update(await readFile(`${assetRoot}/estacoes/2028/inverno-2028.png`)).digest("hex");
  assert.equal(winter.path,"/achievements/v1/estacoes/2028/inverno-2028.png");assert.equal(hash,"dfdd4db5573290f848d9b2cab4c89a29a736cbd41ff8576d7552355cd7609693");
});

test("Café e Chá permanecem separados e sem qualquer asset provisório",()=>{
  assert.deepEqual(emblems(ACHIEVEMENT_DEFINITION_IDS.coffee),[]);assert.deepEqual(emblems(ACHIEVEMENT_DEFINITION_IDS.tea),[]);
  assert.equal(ACHIEVEMENT_EMBLEM_MAP.some(item=>[ACHIEVEMENT_DEFINITION_IDS.coffee,ACHIEVEMENT_DEFINITION_IDS.tea].includes(item.definitionId)),false);
});

test("as 46 placas dinâmicas recebem posição e valores curtos ou longos do catálogo",()=>{
  const items=ACHIEVEMENT_EMBLEM_MAP.filter(item=>item.numberingMode===ACHIEVEMENT_EMBLEM_NUMBERING_MODES.dynamicPlate);assert.equal(items.length,46);assert.equal(items.every(item=>item.platePosition?.x&&item.platePosition?.maxWidth),true);
  for(const id of [ACHIEVEMENT_DEFINITION_IDS.squat,ACHIEVEMENT_DEFINITION_IDS.farmerWalk,ACHIEVEMENT_DEFINITION_IDS.swing,ACHIEVEMENT_DEFINITION_IDS.abdominalIsometry,ACHIEVEMENT_DEFINITION_IDS.activeMonths])assert.equal(emblems(id).every(achievementEmblemHasDynamicPlate),true);
  assert.equal(emblems(ACHIEVEMENT_DEFINITION_IDS.swing).at(-1).displayValue,"5.000");
  const squat=emblems(ACHIEVEMENT_DEFINITION_IDS.squat),deadlift=emblems(ACHIEVEMENT_DEFINITION_IDS.deadlift);assert.deepEqual(squat.map(item=>item.platePosition),Array(5).fill({x:512,y:870,maxWidth:245,fontSize:78}));assert.deepEqual(deadlift.map(item=>item.platePosition),Array(5).fill({x:512,y:916,maxWidth:290,fontSize:80}));assert.notDeepEqual(squat[0].platePosition,deadlift[0].platePosition);
});

test("formatador converte tonelagem, distância, repetições, tempo e meses sem alterar o critério armazenado",()=>{
  assert.deepEqual(emblems(ACHIEVEMENT_DEFINITION_IDS.squat).map(item=>item.displayValue),["1 t","5 t","10 t","25 t","50 t"]);
  assert.deepEqual(emblems(ACHIEVEMENT_DEFINITION_IDS.farmerWalk).map(item=>item.displayValue),["100 m","500 m","1 km","5 km","10 km"]);
  assert.deepEqual(emblems(ACHIEVEMENT_DEFINITION_IDS.abdominalIsometry).map(item=>item.displayValue),["5 min","15 min","30 min","60 min","120 min"]);
  assert.deepEqual(emblems(ACHIEVEMENT_DEFINITION_IDS.activeMonths).map(item=>item.displayValue),["1","3","6","12","24","36"]);
  assert.equal(formatAchievementEmblemValue(definition(ACHIEVEMENT_DEFINITION_IDS.swing),2500),"2.500");
});

test("alteração administrativa válida muda a placa em memória sem modificar o PNG",()=>{
  const changed=structuredClone(definition(ACHIEVEMENT_DEFINITION_IDS.squat));changed.milestones[0].value=2000;changed.milestones[0].presentationValue=2;changed.milestones[0].label="2 t";
  const before=emblems(changed.id)[0],after=resolveAchievementEmblems(changed)[0];assert.equal(before.path,after.path);assert.equal(before.displayValue,"1 t");assert.equal(after.displayValue,"2 t");
});

test("números e anos incorporados nunca produzem sobreposição dinâmica",()=>{
  const weeks=emblems(ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks),workouts=emblems(ACHIEVEMENT_DEFINITION_IDS.completedWorkouts),seasons=emblems(SEASON_TEMPLATE_IDS.summer);
  assert.equal([...weeks,...workouts,...seasons].every(item=>item.displayValue===null&&!achievementEmblemHasDynamicPlate(item)),true);
  assert.equal(weeks.length+workouts.length,12);assert.equal(seasons.every(item=>item.numberingMode===ACHIEVEMENT_EMBLEM_NUMBERING_MODES.embeddedYear),true);
});

test("mapa detecta configuração visual incompatível de número incorporado",()=>{
  const catalog=structuredClone(INITIAL_ACHIEVEMENT_CATALOG),workouts=catalog.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.completedWorkouts);workouts.milestones[0].value=11;
  assert.match(validateAchievementEmblemMap({catalog}).join("\n"),/embedded-number\.incompatible/);
});

test("Biblioteca expõe todos os níveis, anos e o estado arquivado sem escrita",()=>{
  const catalog=structuredClone(INITIAL_ACHIEVEMENT_CATALOG);catalog.definitions.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.swing).status="archived";
  const model=buildMasterAchievementLibrary({role:"guild-master",catalog}),swing=model.cards.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.swing),summer=model.cards.find(item=>item.id===SEASON_TEMPLATE_IDS.summer);
  assert.equal(swing.emblems.length,5);assert.equal(swing.emblems.every(item=>item.visualState==="archived"),true);assert.deepEqual(summer.emblems.map(item=>item.year),[2026,2027,2028]);assert.equal(model.cards.find(item=>item.id===ACHIEVEMENT_DEFINITION_IDS.coffee).emblems.length,0);
});

test("componente usa SVG responsivo, Next Image lazy e só monta coleções abertas",async()=>{
  const source=await readFile(new URL("../components/achievements/AchievementEmblem.tsx",import.meta.url),"utf8"),css=await readFile(new URL("../app/globals.css",import.meta.url),"utf8");
  assert.match(source,/from "next\/image"/);assert.match(source,/loading=\{priority\?"eager":"lazy"\}/);assert.match(source,/decoding="async"/);assert.match(source,/viewBox="0 0 1024 1024"/);assert.match(source,/numberingMode==="dynamic_plate"/);assert.match(source,/\{open&&<div/);assert.doesNotMatch(source,/<img/);
  assert.doesNotMatch(source,/<strong>\{emblem\.label\}<\/strong>/);assert.match(source,/emblem\.earnedAt&&<figcaption><time/);
  assert.match(css,/aspect-ratio:1/);assert.match(css,/overflow:visible/);assert.match(css,/\.achievement-emblem\.is-locked/);assert.match(css,/\.achievement-emblem\.is-archived/);assert.match(css,/@media\(max-width:680px\)/);
});

test("Galeria só monta arte conquistada e Biblioteca mantém todos os níveis",async()=>{
  const gallery=await readFile(new URL("../components/achievements/PractitionerAchievementGallery.tsx",import.meta.url),"utf8"),library=await readFile(new URL("../components/achievements/MasterAchievementLibrary.tsx",import.meta.url),"utf8");
  assert.match(gallery,/earnedEmblems=card\.emblems\.filter\(item=>item\.visualState==="earned"\)/);assert.match(gallery,/AchievementEmblemCollection emblems=\{earnedEmblems\}/);assert.match(gallery,/Ainda não conquistada/);assert.doesNotMatch(gallery,/find\(item=>item\.visualState==="current"\)/);
  assert.match(library,/selected\.emblems\.map/);assert.match(library,/item\.emblems\[0\]/);
});

test("catálogo conserva ativação nula e Treinos Concluídos 250/500 sem duplicação",()=>{
  const values=definition(ACHIEVEMENT_DEFINITION_IDS.completedWorkouts).milestones.map(item=>item.value);assert.deepEqual(values,[10,20,50,75,100,250,500]);assert.equal(new Set(values).size,7);assert.equal(INITIAL_ACHIEVEMENT_CATALOG.evaluatorActivationDate,null);
});
