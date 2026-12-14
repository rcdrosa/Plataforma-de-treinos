import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  CONQUISTA_DEFINITION_IDS,
  INITIAL_CATALOGO_CONQUISTAS,
  MODELO_TEMPORADA_IDS,
} from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import {
  EMBLEMA_CONQUISTA_MAP,
  EMBLEMA_CONQUISTA_NUMBERING_MODES,
  EMBLEMA_CONQUISTA_YEARS,
  emblemaConquistaHasDynamicPlate,
  formatEmblemaConquistaValue,
  resolveEmblemasConquista,
  validateEmblemaConquistaMap,
} from "../src/funcionalidades/gamificacao/emblemas-conquista.mjs";
import { buildBibliotecaConquistasAdministrador } from "../src/funcionalidades/gamificacao/biblioteca-conquistas.mjs";

const assetRoot=fileURLToPath(new URL("../public/achievements/v1/",import.meta.url));
const definition=id=>INITIAL_CATALOGO_CONQUISTAS.definitions.find(item=>item.id===id);
const emblemas=id=>resolveEmblemasConquista(definition(id));
async function filesBelow(directory) {
  const entries=await readdir(directory,{withFileTypes:true});
  return (await Promise.all(entries.map(entry=>entry.isDirectory()?filesBelow(`${directory}/${entry.name}`):[`${directory}/${entry.name}`]))).flat();
}

test("pacote público contém exatamente os 83 PNGs oficiais 1024 por 1024",async()=>{
  const files=await filesBelow(assetRoot);assert.equal(files.length,83);assert.equal(files.every(path=>path.endsWith(".png")),true);
  for(const path of files){const bytes=await readFile(path);assert.equal(bytes.readUInt32BE(16),1024,path);assert.equal(bytes.readUInt32BE(20),1024,path);}
});

test("mapa técnico possui 83 caminhos únicos e resolve todos no diretório público",async()=>{
  const files=await filesBelow(assetRoot),paths=new Set(files.map(path=>`/achievements/v1/${path.slice(assetRoot.length).replace(/^[/\\\\]/,"").replaceAll("\\","/")}`));
  assert.equal(EMBLEMA_CONQUISTA_MAP.length,83);assert.equal(new Set(EMBLEMA_CONQUISTA_MAP.map(item=>item.path)).size,83);assert.deepEqual(validateEmblemaConquistaMap({assetPaths:paths}),[]);
  const incomplete=new Set(paths);incomplete.delete(EMBLEMA_CONQUISTA_MAP[0].path);assert.match(validateEmblemaConquistaMap({assetPaths:incomplete}).join("\n"),/asset-path\.missing/);
  assert.match(validateEmblemaConquistaMap({seasonYears:[2029]}).join("\n"),/season-year\.missing:2029/);
});

test("contagens por ID estável cobrem níveis, Abdominais, semanas, meses, treinos e estações",()=>{
  for(const id of [CONQUISTA_DEFINITION_IDS.squat,CONQUISTA_DEFINITION_IDS.deadlift,CONQUISTA_DEFINITION_IDS.swing,CONQUISTA_DEFINITION_IDS.farmerWalk,CONQUISTA_DEFINITION_IDS.pullUp,CONQUISTA_DEFINITION_IDS.supports])assert.equal(emblemas(id).length,5,id);
  assert.equal(emblemas(CONQUISTA_DEFINITION_IDS.abdominalRepetitions).length+emblemas(CONQUISTA_DEFINITION_IDS.abdominalIsometry).length,10);
  assert.equal(emblemas(CONQUISTA_DEFINITION_IDS.consecutiveWeeks).length,5);assert.equal(emblemas(CONQUISTA_DEFINITION_IDS.activeMonths).length,6);assert.equal(emblemas(CONQUISTA_DEFINITION_IDS.completedWorkouts).length,7);
  assert.equal(EMBLEMA_CONQUISTA_MAP.filter(item=>item.year).length,15);
});

test("edições sazonais 2026, 2027 e 2028 são distintas e incluem o Inverno 2028 revisado",async()=>{
  assert.deepEqual(EMBLEMA_CONQUISTA_YEARS,[2026,2027,2028]);
  for(const id of Object.values(MODELO_TEMPORADA_IDS)){const items=emblemas(id);assert.deepEqual(items.map(item=>item.year),[2026,2027,2028]);assert.equal(new Set(items.map(item=>item.path)).size,3);}
  const winter=emblemas(MODELO_TEMPORADA_IDS.winter).find(item=>item.year===2028),hash=createHash("sha256").update(await readFile(`${assetRoot}/estacoes/2028/inverno-2028.png`)).digest("hex");
  assert.equal(winter.path,"/achievements/v1/estacoes/2028/inverno-2028.png");assert.equal(hash,"dfdd4db5573290f848d9b2cab4c89a29a736cbd41ff8576d7552355cd7609693");
});

test("Café e Chá permanecem separados e sem qualquer asset provisório",()=>{
  for(const id of [CONQUISTA_DEFINITION_IDS.coffee,CONQUISTA_DEFINITION_IDS.tea])assert.deepEqual(emblemas(id).map(item=>item.milestone),[1,10,25,50,100]);
});

test("as 46 placas dinâmicas recebem posição e valores curtos ou longos do catálogo",()=>{
  const items=EMBLEMA_CONQUISTA_MAP.filter(item=>item.numberingMode===EMBLEMA_CONQUISTA_NUMBERING_MODES.dynamicPlate);assert.equal(items.length,46);assert.equal(items.every(item=>item.platePosition?.x&&item.platePosition?.maxWidth),true);
  for(const id of [CONQUISTA_DEFINITION_IDS.squat,CONQUISTA_DEFINITION_IDS.farmerWalk,CONQUISTA_DEFINITION_IDS.swing,CONQUISTA_DEFINITION_IDS.abdominalIsometry,CONQUISTA_DEFINITION_IDS.activeMonths])assert.equal(emblemas(id).every(emblemaConquistaHasDynamicPlate),true);
  assert.equal(emblemas(CONQUISTA_DEFINITION_IDS.swing).at(-1).displayValue,"5.000");
  const squat=emblemas(CONQUISTA_DEFINITION_IDS.squat),deadlift=emblemas(CONQUISTA_DEFINITION_IDS.deadlift);assert.deepEqual(squat.map(item=>item.platePosition),Array(5).fill({x:512,y:870,maxWidth:245,fontSize:78}));assert.deepEqual(deadlift.map(item=>item.platePosition),Array(5).fill({x:512,y:916,maxWidth:290,fontSize:80}));assert.notDeepEqual(squat[0].platePosition,deadlift[0].platePosition);
});

test("formatador converte tonelagem, distância, repetições, tempo e meses sem alterar o critério armazenado",()=>{
  assert.deepEqual(emblemas(CONQUISTA_DEFINITION_IDS.squat).map(item=>item.displayValue),["1 t","5 t","10 t","25 t","50 t"]);
  assert.deepEqual(emblemas(CONQUISTA_DEFINITION_IDS.farmerWalk).map(item=>item.displayValue),["100 m","500 m","1 km","5 km","10 km"]);
  assert.deepEqual(emblemas(CONQUISTA_DEFINITION_IDS.abdominalIsometry).map(item=>item.displayValue),["5 min","15 min","30 min","60 min","120 min"]);
  assert.deepEqual(emblemas(CONQUISTA_DEFINITION_IDS.activeMonths).map(item=>item.displayValue),["1","3","6","12","24","36"]);
  assert.equal(formatEmblemaConquistaValue(definition(CONQUISTA_DEFINITION_IDS.swing),2500),"2.500");
});

test("alteração administrativa válida muda a placa em memória sem modificar o PNG",()=>{
  const changed=structuredClone(definition(CONQUISTA_DEFINITION_IDS.squat));changed.milestones[0].value=2000;changed.milestones[0].presentationValue=2;changed.milestones[0].label="2 t";
  const before=emblemas(changed.id)[0],after=resolveEmblemasConquista(changed)[0];assert.equal(before.path,after.path);assert.equal(before.displayValue,"1 t");assert.equal(after.displayValue,"2 t");
});

test("números e anos incorporados nunca produzem sobreposição dinâmica",()=>{
  const weeks=emblemas(CONQUISTA_DEFINITION_IDS.consecutiveWeeks),treinos=emblemas(CONQUISTA_DEFINITION_IDS.completedWorkouts),temporadas=emblemas(MODELO_TEMPORADA_IDS.summer);
  assert.equal([...weeks,...treinos,...temporadas].every(item=>item.displayValue===null&&!emblemaConquistaHasDynamicPlate(item)),true);
  assert.equal(weeks.length+treinos.length,12);assert.equal(temporadas.every(item=>item.numberingMode===EMBLEMA_CONQUISTA_NUMBERING_MODES.embeddedYear),true);
});

test("mapa detecta configuração visual incompatível de número incorporado",()=>{
  const catalogo=structuredClone(INITIAL_CATALOGO_CONQUISTAS),treinos=catalogo.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts);treinos.milestones[0].value=11;
  assert.match(validateEmblemaConquistaMap({catalog: catalogo}).join("\n"),/embedded-number\.incompatible/);
});

test("Biblioteca expõe todos os níveis, anos e o estado arquivado sem escrita",()=>{
  const catalogo=structuredClone(INITIAL_CATALOGO_CONQUISTAS);catalogo.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.swing).status="archived";
  const model=buildBibliotecaConquistasAdministrador({role:"guild-master",catalog: catalogo}),swing=model.cards.find(item=>item.id===CONQUISTA_DEFINITION_IDS.swing),summer=model.cards.find(item=>item.id===MODELO_TEMPORADA_IDS.summer);
  assert.equal(swing.emblems.length,5);assert.equal(swing.emblems.every(item=>item.visualState==="archived"),true);assert.deepEqual(summer.emblems.map(item=>item.year),[2026,2027,2028]);assert.equal(model.cards.find(item=>item.id===CONQUISTA_DEFINITION_IDS.coffee).emblems.length,5);
});

test("componente usa SVG responsivo, Next Image lazy e só monta coleções abertas",async()=>{
  const source=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/EmblemaConquista.tsx",import.meta.url),"utf8"),css=await readFile(new URL("../src/app/globals.css",import.meta.url),"utf8");
  assert.match(source,/from "next\/image"/);assert.match(source,/loading=\{priority\?"eager":"lazy"\}/);assert.match(source,/decoding="async"/);assert.match(source,/viewBox="0 0 1024 1024"/);assert.match(source,/numberingMode==="dynamic_plate"/);assert.match(source,/\{open&&<div/);assert.doesNotMatch(source,/<img/);
  assert.doesNotMatch(source,/<strong>\{emblem\.label\}<\/strong>/);assert.match(source,/emblema\.earnedAt&&<figcaption><time/);
  assert.match(css,/aspect-ratio:1/);assert.match(css,/overflow:visible/);assert.match(css,/\.achievement-emblem\.is-locked/);assert.match(css,/\.achievement-emblem\.is-archived/);assert.match(css,/@media\(max-width:680px\)/);
});

test("Galeria só monta arte conquistada e Biblioteca mantém todos os níveis",async()=>{
  const galeria=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx",import.meta.url),"utf8"),biblioteca=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/BibliotecaConquistasAdministrador.tsx",import.meta.url),"utf8");
  assert.match(galeria,/earnedEmblemas=card\.emblems\.filter\(item=>item\.visualState==="earned"\)/);assert.match(galeria,/<EarnedEmblemas emblemas=\{earnedEmblemas\}/);assert.match(galeria,/achievement-gallery-source-pending/);assert.doesNotMatch(galeria,/find\(item=>item\.visualState==="current"\)/);
  assert.match(biblioteca,/selected\.emblems\.map/);assert.match(biblioteca,/item\.emblems\[0\]/);
});

test("catálogo conserva ativação nula e Treinos Concluídos 250/500 sem duplicação",()=>{
  const values=definition(CONQUISTA_DEFINITION_IDS.completedWorkouts).milestones.map(item=>item.value);assert.deepEqual(values,[10,20,50,75,100,250,500]);assert.equal(new Set(values).size,7);assert.equal(INITIAL_CATALOGO_CONQUISTAS.evaluatorActivationDate,null);
});
