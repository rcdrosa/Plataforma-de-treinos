import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  CATALOGO_CONQUISTAS_STORAGE_KEY,
  CONQUISTA_DEFINITION_IDS,
  INITIAL_CATALOGO_CONQUISTAS,
  MODELO_TEMPORADA_IDS,
} from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { buildGaleriaConquistasAlunos, formatConquistaGaleriaAmount, formatGaleriaCivilDate, formatGaleriaCivilMonth, formatGaleriaCivilPeriod } from "../src/funcionalidades/gamificacao/galeria-conquistas.mjs";
import { INVENTARIO_CONQUISTAS_STORAGE_KEY } from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";
import { TEST_ATIVACOES_CONQUISTA_STORAGE_KEY } from "../src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs";
import { INITIAL_TEST_PERFIS, TEST_PERFIL_IDS } from "../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const profile = key => structuredClone(INITIAL_TEST_PERFIS.find(item => item.id === TEST_PERFIL_IDS[key]));
const entry = (id, date, practitioner = profile("initial"), extra = {}) => ({
  id, studentId:practitioner.name, studentName:practitioner.name, date,
  completedAt:`${date}T12:00:00-03:00`, workoutId:"workout-test", workoutName:"Treino controlado",
  letter:"A", sequence:"A", cycleNumber:1, prescriptionAssignedAt:date, xpGranted:200, blocks:[], ...extra,
});
const history = (practitioner, entries) => ({ [practitioner.name]:entries });
const ativacaoDocument = practitionerId => ({ schemaVersion:1,activations:[{ practitionerId,activatedAt:"2026-01-01",sourceHistoryEntryId:"activation-entry" }] });
const emptyInventarioDocument = practitionerId => ({ schemaVersion:1,inventories:[{ schemaVersion:1,practitionerId,items:[],firstEarnedAt:null }] });
const earnedItem = (definitionId, targetId, earnedAt="2026-01-10") => ({
  id:`earned:${definitionId}:${targetId}`, definitionId, targetId, targetType:"milestone", evaluator:"continuous",
  unit:"workout_count", requiredValue:10, earnedAt, source:{ type:"threshold" }, structuralVersion:1, state:"earned",
});
function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial)), reads = [], writes = [];
  return {
    reads, writes,
    getItem(key) { reads.push(key); return values.get(key) ?? null; },
    setItem(key, value) { writes.push([key,value]); values.set(key,value); },
  };
}
function activeStorage(practitioner, inventarioDocument = emptyInventarioDocument(practitioner.id), catalogo) {
  return memoryStorage({
    [TEST_ATIVACOES_CONQUISTA_STORAGE_KEY]:JSON.stringify(ativacaoDocument(practitioner.id)),
    [INVENTARIO_CONQUISTAS_STORAGE_KEY]:JSON.stringify(inventarioDocument),
    ...(catalogo ? { [CATALOGO_CONQUISTAS_STORAGE_KEY]:JSON.stringify(catalogo) } : {}),
  });
}
const build = ({ practitioner=profile("initial"),storage=activeStorage(practitioner),entries=[],date="2026-08-01",exerciseCatalog: catalogoExercicios=[] }={}) => ({
  storage,
  model:buildGaleriaConquistasAlunos({ profile:practitioner,storage,history:history(practitioner,entries),exerciseCatalog: catalogoExercicios,getEvaluationDate:()=>date }),
});
const section = (model, id) => model.sections.find(item => item.id === id);
const card = (model, definitionId) => model.sections.flatMap(item => item.cards).find(item => item.definitionId === definitionId);

test("Galeria autoriza exclusivamente os dois IDs controlados quando isTestData é true",()=>{
  for(const key of ["initial","advanced"])assert.equal(build({practitioner:profile(key)}).model.visible,true);
  for(const practitioner of [
    {...profile("initial"),id:"real-profile"},
    {...profile("initial"),isTestData:false},
    {...profile("initial"),id:"practitioner-test-control"},
    {id:"practitioner-test-initial",name:"Teste Inicial",isTestData:undefined},
  ])assert.equal(buildGaleriaConquistasAlunos({profile:practitioner,storage:memoryStorage(),history:{},getEvaluationDate:()=>"2026-08-01"}).visible,false);
});

test("perfil real, nome parecido e perfil genérico de teste não consultam nem expõem dados",()=>{
  for(const practitioner of [
    {id:"real-1",name:"Teste Inicial",isTestData:false},
    {id:"real-2",name:"Teste Inicial parecido",isTestData:true},
    {id:"test-generic",name:"Teste genérico",isTestData:true},
  ]){
    const storage=memoryStorage(),result=buildGaleriaConquistasAlunos({profile:practitioner,storage,history:new Proxy({}, {get(){throw new Error("history touched")}}),getEvaluationDate:()=>{throw new Error("clock touched")}});
    assert.deepEqual(result,{visible:false,state:"hidden"});assert.deepEqual(storage.reads,[]);assert.deepEqual(storage.writes,[]);
  }
});

test("perfil controlado inativo vê mensagem simples sem relógio, histórico, catálogo ou inventário",()=>{
  const practitioner=profile("initial"),storage=memoryStorage(),historicoGuard=new Proxy({}, {get(){throw new Error("history touched")}}),before=structuredClone(INITIAL_CATALOGO_CONQUISTAS);
  const result=buildGaleriaConquistasAlunos({profile:practitioner,storage,history:historicoGuard,getEvaluationDate:()=>{throw new Error("clock touched")}});
  assert.equal(result.state,"inactive");assert.match(result.message,/primeiro treino concluído/i);assert.deepEqual(storage.reads,[TEST_ATIVACOES_CONQUISTA_STORAGE_KEY]);assert.deepEqual(storage.writes,[]);assert.deepEqual(INITIAL_CATALOGO_CONQUISTAS,before);
});

test("abertura ativa é somente leitura e não altera catálogo, histórico ou inventário",()=>{
  const practitioner=profile("initial"),entries=[entry("one","2026-01-05",practitioner)],storage=activeStorage(practitioner),historicoInput=history(practitioner,entries),beforeHistorico=structuredClone(historicoInput),beforeCatalogo=structuredClone(INITIAL_CATALOGO_CONQUISTAS);
  const first=buildGaleriaConquistasAlunos({profile:practitioner,storage,history:historicoInput,getEvaluationDate:()=>"2026-01-05"});
  const second=buildGaleriaConquistasAlunos({profile:practitioner,storage,history:historicoInput,getEvaluationDate:()=>"2026-01-05"});
  assert.equal(first.state,"active");assert.deepEqual(second,first);assert.deepEqual(storage.writes,[]);assert.deepEqual(historicoInput,beforeHistorico);assert.deepEqual(INITIAL_CATALOGO_CONQUISTAS,beforeCatalogo);assert.equal(INITIAL_CATALOGO_CONQUISTAS.evaluatorActivationDate,null);
});

test("inventário persistido é a autoridade para adquirido, data civil e primeiro marco",()=>{
  const practitioner=profile("initial"),definition=INITIAL_CATALOGO_CONQUISTAS.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts),item=earnedItem(definition.id,definition.milestones[0].id,"2026-02-03");
  const inventario={schemaVersion:1,inventories:[{schemaVersion:1,practitionerId:practitioner.id,items:[item],firstEarnedAt:"2026-02-03"}]};
  const model=build({practitioner,storage:activeStorage(practitioner,inventario)}).model,treinos=card(model,definition.id);
  assert.equal(model.earnedCount,1);assert.equal(model.firstEarnedAt,"2026-02-03");assert.equal(treinos.status,"earned");assert.deepEqual(treinos.earnedItems.map(mark=>mark.earnedAt),["2026-02-03"]);assert.equal(treinos.earnedItems[0].label,"10 treinos");assert.equal(treinos.emblems[0].visualState,"earned");assert.equal(treinos.emblems[0].earnedAtLabel,"03/02/2026");assert.equal(treinos.emblems[1].visualState,"current");
});

test("candidatos apenas calculados não aparecem como conquistas adquiridas",()=>{
  const practitioner=profile("initial"),entries=Array.from({length:10},(_,index)=>entry(`w-${index}`,`2026-01-${String(index+1).padStart(2,"0")}`,practitioner)),{model,storage}=build({practitioner,entries,date:"2026-01-10"});
  const treinos=card(model,CONQUISTA_DEFINITION_IDS.completedWorkouts);
  assert.equal(treinos.currentLabel,"10 treinos");assert.equal(treinos.status,"progress");assert.equal(treinos.earnedItems.length,0);assert.equal(model.earnedCount,0);assert.equal(treinos.emblems[0].visualState,"locked");assert.equal(treinos.emblems[1].visualState,"current");assert.deepEqual(storage.writes,[]);
});

test("progresso contínuo reflete imediatamente o histórico recém-concluído sem duplicar escrita",()=>{
  const practitioner=profile("initial"),storage=activeStorage(practitioner),before=build({practitioner,storage,entries:[],date:"2026-01-05"}).model,after=build({practitioner,storage,entries:[entry("new","2026-01-05",practitioner)],date:"2026-01-05"}).model;
  assert.equal(card(before,CONQUISTA_DEFINITION_IDS.completedWorkouts).currentLabel,"0 treinos");assert.equal(card(after,CONQUISTA_DEFINITION_IDS.completedWorkouts).currentLabel,"1 treino");assert.equal(card(after,CONQUISTA_DEFINITION_IDS.completedWorkouts).emblems[0].visualState,"current");assert.deepEqual(storage.writes,[]);
});

test("ordem, nomes, descrições, marcos e unidade visual vêm do catálogo vigente",()=>{
  const practitioner=profile("initial"),catalogo=structuredClone(INITIAL_CATALOGO_CONQUISTAS),definition=catalogo.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.squat);
  definition.name="Agachamento catalogado";definition.description="Descrição declarativa";definition.displayOrder=1;definition.milestones[0].label="Marco do catálogo";
  const model=build({practitioner,storage:activeStorage(practitioner,emptyInventarioDocument(practitioner.id),catalogo)}).model,first=section(model,"continuous").cards[0];
  assert.equal(first.name,"Agachamento catalogado");assert.equal(first.description,"Descrição declarativa");assert.equal(first.futureItems[0].label,"1 t");assert.equal(first.currentLabel,"0 t");
});

test("Caf\u00e9 e Ch\u00e1 aparecem na Galeria como conquistas cont\u00ednuas",()=>{
  const model=build().model,continuous=section(model,"continuous").cards,waiting=section(model,"awaiting").cards;
  assert.deepEqual(waiting,[]);
  for(const id of [CONQUISTA_DEFINITION_IDS.coffee,CONQUISTA_DEFINITION_IDS.tea]){const item=continuous.find(card=>card.definitionId===id);assert.ok(item);assert.equal(item.emblems.length,5);}
});

test("semana atual, melhor sequência, quebra e marcos permanentes ficam distintos",()=>{
  const practitioner=profile("initial"),entries=[entry("a","2026-01-05",practitioner),entry("b","2026-01-12",practitioner)],model=build({practitioner,entries,date:"2026-01-26"}).model,weeks=card(model,CONQUISTA_DEFINITION_IDS.consecutiveWeeks);
  assert.equal(weeks.currentLabel,"Sequência atual: 0 semanas");assert.equal(weeks.detailLabel,"Melhor sequência: 2 semanas");assert.match(weeks.breakLabel,/19\/01\/2026/);assert.doesNotMatch(weeks.breakLabel,/2026-01-19/);assert.match(weeks.restartLabel,/reinicia automaticamente.*permanecem/i);assert.deepEqual(weeks.futureItems.map(item=>item.label),["4 semanas","8 semanas","12 semanas","26 semanas","52 semanas"]);
});

test("edições sazonais exibidas são as derivadas pelo motor, com meses e período corretos",()=>{
  const practitioner=profile("initial"),month=(year,number,count)=>Array.from({length:count},(_,i)=>entry(`${year}-${number}-${i}`,`${year}-${String(number).padStart(2,"0")}-${String(i+1).padStart(2,"0")}`,practitioner)),ativacao={schemaVersion:1,activations:[{practitionerId:practitioner.id,activatedAt:"2025-12-01",sourceHistoryEntryId:"activation-entry"}]},storage=memoryStorage({[TEST_ATIVACOES_CONQUISTA_STORAGE_KEY]:JSON.stringify(ativacao),[INVENTARIO_CONQUISTAS_STORAGE_KEY]:JSON.stringify(emptyInventarioDocument(practitioner.id))});
  const entries=[...month(2025,12,2),...month(2026,1,4),...month(2026,2,4)],model=build({practitioner,storage,entries,date:"2026-03-01"}).model,summer=section(model,"seasons").cards.find(item=>item.definitionId===MODELO_TEMPORADA_IDS.summer&&item.id.endsWith(":2026"));
  assert.ok(summer);assert.equal(summer.name,"Verão 2026");assert.equal(summer.periodLabel,"01/12/2025 a 28/02/2026");assert.deepEqual(summer.months.map(item=>[item.id,item.label,item.count,item.required,item.completed]),[["2025-12","dezembro de 2025",2,2,true],["2026-01","janeiro de 2026",4,4,true],["2026-02","fevereiro de 2026",4,4,true]]);assert.equal(summer.status,"progress");
});

test("Quatro Estações mantém edição anual separada e não mistura anos",()=>{
  const practitioner=profile("initial"),entries=[entry("seed","2026-01-05",practitioner)],model=build({practitioner,entries,date:"2026-12-01"}).model,anual=section(model,"four-seasons").cards;
  assert.ok(anual.length>0);assert.equal(anual.every(item=>item.definitionId===MODELO_TEMPORADA_IDS.fourSeasons),true);assert.equal(new Set(anual.map(item=>item.id)).size,anual.length);assert.equal(anual.every(item=>item.currentLabel?.endsWith("estações")),true);
});

test("perfil avançado usa somente seu próprio histórico e inventário",()=>{
  const initial=profile("initial"),advanced=profile("advanced"),document={schemaVersion:1,activations:[{practitionerId:initial.id,activatedAt:"2026-01-01",sourceHistoryEntryId:"i"},{practitionerId:advanced.id,activatedAt:"2026-01-01",sourceHistoryEntryId:"a"}]},storage=memoryStorage({[TEST_ATIVACOES_CONQUISTA_STORAGE_KEY]:JSON.stringify(document),[INVENTARIO_CONQUISTAS_STORAGE_KEY]:JSON.stringify({schemaVersion:1,inventories:[emptyInventarioDocument(initial.id).inventories[0],emptyInventarioDocument(advanced.id).inventories[0]]})});
  const combined={...history(initial,[entry("i1","2026-01-05",initial)]),...history(advanced,[entry("a1","2026-01-05",advanced),entry("a2","2026-01-06",advanced)])},model=buildGaleriaConquistasAlunos({profile:advanced,storage,history:combined,getEvaluationDate:()=>"2026-01-06"});
  assert.equal(model.practitionerId,advanced.id);assert.equal(card(model,CONQUISTA_DEFINITION_IDS.completedWorkouts).currentLabel,"2 treinos");
});

test("integração da aba é restrita por modelo técnico e continua disponível ao treinador que abre o perfil controlado",async()=>{
  const page=await readAppSource(),component=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx",import.meta.url),"utf8");
  assert.match(page,/galeriaConquistasVisible && <button/);assert.match(page,/Galeria de conquistas/);assert.doesNotMatch(page,/currentRole\s*===\s*["']practitioner["'].*galeriaConquistasVisible/);assert.match(component,/Galeria de conquistas/);assert.match(component,/marcos conquistados/);
});

test("UI usa emblemas oficiais de forma responsiva e continua sem ações de escrita",async()=>{
  const component=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx",import.meta.url),"utf8"),css=await readFile(new URL("../src/app/globals.css",import.meta.url),"utf8"),adapter=await readFile(new URL("../src/funcionalidades/gamificacao/galeria-conquistas.mjs",import.meta.url),"utf8");
  assert.match(component,/EmblemaConquista/);assert.doesNotMatch(component,/<img|localStorage|setItem|removeItem|incorporateConquistaCandidates/);assert.doesNotMatch(adapter,/setItem|removeItem|clearTestConquistaPersistence|processTestConclusaoConquista/);assert.match(css,/\.achievement-gallery-view/);assert.match(css,/@media\(max-width:620px\)/);assert.match(css,/var\(--panel\)/);assert.match(css,/var\(--rust\)/);
});

test("microetapa não cria Biblioteca Mestra, notificação, ativação real ou concessão visual",async()=>{
  const sources=(await Promise.all(["../src/funcionalidades/gamificacao/galeria-conquistas.mjs","../src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx"].map(path=>readFile(new URL(path,import.meta.url),"utf8")))).join("\n");
  assert.doesNotMatch(sources,/Biblioteca Mestra|toast|notification|grantAchievement|awardAchievement|Supabase|migration|fetch\(/i);assert.doesNotMatch(sources,/evaluatorActivationDate\s*:\s*["']\d{4}/);
});

test("formatador civil apresenta os doze meses em português sem alterar códigos internos",()=>{
  const expected=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  assert.deepEqual(expected.map((name,index)=>formatGaleriaCivilMonth(`2026-${String(index+1).padStart(2,"0")}`)),expected.map(name=>`${name} de 2026`));
  assert.equal(formatGaleriaCivilMonth("2026-08"),"agosto de 2026");assert.equal(formatGaleriaCivilMonth("2025-12"),"dezembro de 2025");assert.equal(formatGaleriaCivilMonth("2026-13"),null);
});

test("datas e intervalos civis usam dd/mm/aaaa sem conversão de fuso",()=>{
  assert.equal(formatGaleriaCivilDate("2025-12-01"),"01/12/2025");assert.equal(formatGaleriaCivilDate("2026-02-28"),"28/02/2026");assert.equal(formatGaleriaCivilDate("2026-08-29"),"29/08/2026");assert.equal(formatGaleriaCivilPeriod("2025-12-01","2026-02-28"),"01/12/2025 a 28/02/2026");assert.equal(formatGaleriaCivilPeriod("2026-03-01","2026-05-31"),"01/03/2026 a 31/05/2026");assert.equal(formatGaleriaCivilPeriod("2026-06-01","2026-08-31"),"01/06/2026 a 31/08/2026");assert.equal(formatGaleriaCivilPeriod("2026-09-01","2026-11-30"),"01/09/2026 a 30/11/2026");assert.equal(formatGaleriaCivilDate("2026-02-30"),null);
});

test("cartões preservam datas e IDs técnicos internamente, mas não os deixam visíveis",()=>{
  const practitioner=profile("initial"),entries=[entry("x","2026-01-05",practitioner)],model=build({practitioner,entries,date:"2026-12-01"}).model,temporadaCards=section(model,"seasons").cards;
  assert.equal(model.activationDate,"2026-01-01");assert.equal(model.evaluationDate,"2026-12-01");assert.equal(temporadaCards.every(item=>/^achievement-season-.+-v1:\d{4}$/.test(item.id)),true);
  const visible=JSON.stringify(temporadaCards.map(item=>({periodLabel:item.periodLabel,months:item.months?.map(month=>month.label)})));
  assert.doesNotMatch(visible,/\b\d{4}-\d{2}(?:-\d{2})?\b/);assert.match(visible,/janeiro de 2026/);
});

test("descrições e marcos futuros recebem regras maiores e continuam responsivos",async()=>{
  const css=await readFile(new URL("../src/app/globals.css",import.meta.url),"utf8");
  assert.match(css,/\.achievement-gallery-description\{[^}]*font-size:var\(--fs2\);[^}]*overflow-wrap:anywhere/);
  assert.match(css,/\.achievement-gallery-earned li,[^}]*font-size:var\(--fs1\)/);
  assert.match(css,/\.achievement-gallery-grid\{grid-template-columns:minmax\(0,1fr\)\}/);assert.match(css,/\.achievement-gallery-months\{grid-template-columns:1fr\}/);
});

test("formatador canônico preserva valores internos e cobre unidades, conversões e plurais",()=>{
  const cases=[
    [{presentationUnit:"tonne"},1000,"1 t"],[{presentationUnit:"tonne"},5030,"5,03 t"],[{presentationUnit:"tonne"},10000,"10 t"],
    [{storageUnit:"repetition"},1,"1 repetição"],[{storageUnit:"repetition"},2000,"2.000 repetições"],
    [{storageUnit:"meter"},999,"999 metros"],[{storageUnit:"meter"},1000,"1 quilômetro"],
    [{storageUnit:"second"},60,"1 minuto"],[{storageUnit:"second"},120,"2 minutos"],
    [{storageUnit:"workout_count"},1,"1 treino"],[{storageUnit:"month_count"},2,"2 meses"],[{storageUnit:"week_count"},1,"1 semana"],
    [{storageUnit:"coffee_count"},1,"1 Café"],[{storageUnit:"tea_count"},2,"2 Chás"],
  ];
  for(const [definition,value,expected] of cases){assert.equal(formatConquistaGaleriaAmount(definition,value),expected);assert.equal(value,Number(value));}
  assert.equal(formatConquistaGaleriaAmount({storageUnit:"workout_count"},-7),"0 treinos");
});

test("resumo conta famílias iniciadas sem duplicar edições e objetivos disponíveis",()=>{
  const practitioner=profile("initial"),entries=[entry("one","2026-01-05",practitioner)],model=build({practitioner,entries,date:"2026-09-24"}).model;
  const independentlyStarted=new Set(model.sections.flatMap(item=>item.cards).filter(item=>item.started).map(item=>item.definitionId));
  assert.equal(model.startedFamilyCount,independentlyStarted.size);
  assert.equal(model.nextObjectiveCount,model.sections.flatMap(item=>item.cards).filter(item=>item.hasNext).length);
  assert.ok(model.startedFamilyCount>=1);assert.ok(model.nextObjectiveCount>=1);
});

test("Primavera 2026 ativada em 02/09 fica em andamento com 3 de 4 e falta um treino",()=>{
  const practitioner=profile("initial"),ativacao={schemaVersion:1,activations:[{practitionerId:practitioner.id,activatedAt:"2026-09-02",sourceHistoryEntryId:"activation-entry"}]},storage=memoryStorage({[TEST_ATIVACOES_CONQUISTA_STORAGE_KEY]:JSON.stringify(ativacao),[INVENTARIO_CONQUISTAS_STORAGE_KEY]:JSON.stringify(emptyInventarioDocument(practitioner.id))}),entries=["02","10","20"].map(day=>entry(`sep-${day}`,`2026-09-${day}`,practitioner)),model=build({practitioner,storage,entries,date:"2026-09-24"}).model,spring=section(model,"seasons").cards.find(item=>item.definitionId===MODELO_TEMPORADA_IDS.spring&&item.id.endsWith(":2026")),september=spring.months.find(item=>item.id==="2026-09");
  assert.equal(spring.statusLabel,"Em andamento");assert.equal(spring.currentLabel,"0 de 3 meses");assert.equal(september.count,3);assert.equal(september.required,4);assert.equal(september.stateLabel,"Em andamento");assert.equal(september.remainingLabel,"Falta 1 treino neste mês");assert.deepEqual(storage.writes,[]);
});

test("estados sazonais e dependências de Quatro Estações usam texto específico",()=>{
  const model=build({entries:[entry("seed","2026-01-05")],date:"2026-12-01"}).model,temporadas=section(model,"seasons").cards,anual=section(model,"four-seasons").cards.find(item=>item.id.endsWith(":2026"));
  assert.ok(anual.seasons.length===4);assert.deepEqual(new Set(anual.seasons.map(item=>item.label)),new Set(["Verão","Outono","Inverno","Primavera"]));
  assert.match(temporadas.map(item=>item.statusLabel).join(" "),/Em andamento|Encerrada|Edição iniciada após o prazo/);
});

test("interface fornece busca sem acentos, filtros inclusivos, cartões e detalhe acessíveis sem escrita",async()=>{
  const component=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx",import.meta.url),"utf8");
  assert.match(component,/normalize\("NFD"\)/);assert.match(component,/\\u0300-\\u036f/);assert.match(component,/Todas/);assert.match(component,/Em progresso/);assert.match(component,/Conquistadas/);assert.match(component,/Limpar filtros/);assert.match(component,/Nenhuma família corresponde/);
  assert.match(component,/aria-expanded/);assert.match(component,/aria-controls/);assert.match(component,/role="progressbar"/);assert.match(component,/aria-valuenow/);
  assert.match(component,/event\.key==="Escape"/);assert.match(component,/event\.target===event\.currentTarget/);assert.match(component,/originRef\.current\?\.focus/);
  assert.doesNotMatch(component,/localStorage|setItem|removeItem|fetch\(/);
});

test("layout móvel mantém tipografia legível, reflow e rolagem normal da página",async()=>{
  const css=await readFile(new URL("../src/app/globals.css",import.meta.url),"utf8");
  assert.match(css,/\.achievement-gallery-description\{[^}]*font-size:var\(--fs2\)/);assert.match(css,/\.achievement-gallery-objective\{[^}]*font-size:var\(--fs2\)/);
  assert.match(css,/@media\(max-width:620px\).*\.achievement-gallery-months,\.achievement-gallery-seasons\{grid-template-columns:1fr\}/s);
  assert.doesNotMatch(css,/achievement-gallery-(?:card|months|seasons)[^}]*overflow-y:(?:auto|scroll)/);
});

test("auditoria catálogo versus Galeria preserva todos os marcos das famílias aplicáveis",()=>{
  const model=build().model,cards=model.sections.flatMap(item=>item.cards);
  for(const definition of INITIAL_CATALOGO_CONQUISTAS.definitions.filter(item=>item.status==="active"&&item.milestones?.length)){
    const item=cards.find(card=>card.definitionId===definition.id);
    assert.ok(item,definition.name);
    assert.equal(item.earnedItems.length+item.futureItems.length,definition.milestones.length,definition.name);
    assert.equal(item.futureItems.length,definition.milestones.length,definition.name);
    assert.deepEqual(item.futureItems.map(mark=>mark.id),definition.milestones.map(mark=>mark.id),definition.name);
    assert.equal(item.futureItems.every(mark=>mark.name===`${definition.name} — ${mark.label}`),true,definition.name);
  }
});

test("progresso calculado mantém todos os objetivos não concedidos e destaca o próximo sem duplicá-lo",()=>{
  const practitioner=profile("initial"),entries=[entry("one","2026-01-05",practitioner),entry("two","2026-01-06",practitioner),entry("three","2026-01-07",practitioner)],model=build({practitioner,entries,date:"2026-01-07"}).model,definition=INITIAL_CATALOGO_CONQUISTAS.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts),item=card(model,definition.id);
  assert.equal(item.currentLabel,"3 treinos");assert.equal(item.nextLabel,"10 treinos");assert.equal(item.futureItems.length,7);
  assert.equal(item.futureItems.filter(mark=>mark.label===item.nextLabel).length,1);
  assert.deepEqual(item.futureItems.map(mark=>mark.label),["10 treinos","20 treinos","50 treinos","75 treinos","100 treinos","250 treinos","500 treinos"]);
});

test("um, vários e todos os marcos concedidos particionam o catálogo sem perda ou duplicação",()=>{
  const practitioner=profile("initial"),definition=INITIAL_CATALOGO_CONQUISTAS.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.coffee);
  for(const count of [1,3,definition.milestones.length]){
    const items=definition.milestones.slice(0,count).map((marco,index)=>earnedItem(definition.id,marco.id,`2026-01-${String(index+1).padStart(2,"0")}`)),inventario={schemaVersion:1,inventories:[{schemaVersion:1,practitionerId:practitioner.id,items,firstEarnedAt:"2026-01-01"}]},model=build({practitioner,storage:activeStorage(practitioner,inventario)}).model,item=card(model,definition.id);
    assert.equal(item.earnedItems.length,count);assert.equal(item.futureItems.length,definition.milestones.length-count);
    assert.equal(new Set([...item.earnedItems,...item.futureItems].map(mark=>mark.id)).size,definition.milestones.length);
    assert.equal(item.maximum,count===definition.milestones.length);
    assert.equal(item.earnedItems.every(mark=>mark.earnedAtLabel),true);
  }
});

test("Café, Chá, tonelagem, repetições, distância e sequência exibem nomes e unidades completos",()=>{
  const model=build().model;
  for(const id of [CONQUISTA_DEFINITION_IDS.coffee,CONQUISTA_DEFINITION_IDS.tea,CONQUISTA_DEFINITION_IDS.deadlift,CONQUISTA_DEFINITION_IDS.swing,CONQUISTA_DEFINITION_IDS.farmerWalk,CONQUISTA_DEFINITION_IDS.consecutiveWeeks]){
    const item=card(model,id);assert.ok(item.futureItems.length);assert.equal(item.futureItems.every(mark=>mark.name&&mark.label&&mark.stateLabel==="Objetivo futuro"),true,id);
  }
  assert.equal(card(model,CONQUISTA_DEFINITION_IDS.deadlift).futureItems.at(-1).label,"50 t");
  assert.equal(card(model,CONQUISTA_DEFINITION_IDS.farmerWalk).futureItems.at(-1).label,"10 quilômetros");
});

test("Estações, Quatro Estações e especiais preservam suas estruturas legítimas sem falsos marcos",()=>{
  const model=build({entries:[entry("seed","2026-01-05")],date:"2026-12-01"}).model;
  assert.equal(section(model,"seasons").cards.every(item=>item.futureItems.length===0&&item.months.length===3),true);
  assert.equal(section(model,"four-seasons").cards.every(item=>item.futureItems.length===0&&item.seasons.length===4),true);
  assert.match(JSON.stringify(model.sections),/Verão|Outono|Inverno|Primavera/);
});

test("cartão aberto renderiza listas verticais completas e não limita coleções",async()=>{
  const [component,css]=await Promise.all([readFile(new URL("../src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx",import.meta.url),"utf8"),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  assert.match(component,/card\.futureItems\.map\(item=><li/);assert.match(component,/item\.name\|\|card\.name/);assert.match(component,/item\.stateLabel/);assert.doesNotMatch(component,/futureItems\.slice|earnedItems\.slice/);
  assert.match(css,/\.achievement-gallery-future ul\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/\.achievement-gallery-emblems \.achievement-emblem-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);overflow:visible/);
  assert.match(css,/@media\(max-width:620px\).*\.achievement-gallery-emblems \.achievement-emblem-grid\{grid-template-columns:minmax\(0,1fr\)/s);
  assert.match(css,/\.achievement-gallery-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);assert.match(css,/@media\(max-width:880px\)\{\.achievement-gallery-grid\{grid-template-columns:minmax\(0,1fr\)/);
  assert.doesNotMatch(css,/achievement-gallery-(?:future|earned|emblems)[^}]*overflow-x:(?:auto|scroll)/);
});

test("todos os cartões nascem recolhidos e busca ou filtros não abrem o primeiro resultado",async()=>{
  const component=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx",import.meta.url),"utf8");
  assert.match(component,/function GaleriaCardView\(\{card\}:\{card:GaleriaCard\}\) \{ const \[open,setOpen\]=useState\(false\)/);
  assert.doesNotMatch(component,/initiallyOpen|sectionIndex|cardIndex|===0&&/);
  assert.match(component,/aria-expanded=\{open\}/);assert.match(component,/onClick=\{\(\)=>setOpen\(value=>!value\)\}/);
  assert.match(component,/type="button" className="achievement-gallery-card-toggle"/);
  assert.match(component,/key=\{`\$\{viewKey\}:\$\{card\.id\}`\}/);
  assert.match(component,/setQuery\(""\);setFilter\("all"\)/);
  assert.doesNotMatch(component,/localStorage|setItem|removeItem/);
});

test("minicartão conquistado mostra somente imagem e data, mantendo nome acessível e diálogo completo",async()=>{
  const [component,emblema,css]=await Promise.all([readFile(new URL("../src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx",import.meta.url),"utf8"),readFile(new URL("../src/funcionalidades/gamificacao/componentes/EmblemaConquista.tsx",import.meta.url),"utf8"),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  const collection=component.match(/function EarnedEmblemas[\s\S]*?function GaleriaCardView/)?.[0]||"";
  assert.match(collection,/aria-label=\{\`Abrir detalhe de \$\{emblema\.label\}\`\}/);assert.match(collection,/<EmblemaConquista emblema=\{emblema\}\/>/);
  assert.doesNotMatch(collection,/<strong>\{emblem\.label\}<\/strong>|emblem\.displayValue&&<span>/);
  assert.match(emblema,/emblema\.earnedAt&&<figcaption><time/);
  assert.match(component,/id="achievement-emblem-detail-title">\{emblema\.label\}/);assert.match(component,/Marco: \{emblema\.displayValue\}/);assert.match(component,/event\.key==="Escape"/);assert.match(component,/originRef\.current\?\.focus/);
  assert.match(css,/\.achievement-gallery-emblems button\{display:block;text-align:center\}/);assert.match(css,/figcaption time\{font-size:var\(--fs2\)/);
  assert.match(css,/@media\(max-width:620px\).*\.achievement-gallery-emblems button\{display:block\}/s);
  assert.doesNotMatch(css,/\.achievement-gallery-emblems[^}]*overflow-x:(?:auto|scroll)/);
});
