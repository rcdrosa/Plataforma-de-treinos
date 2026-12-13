import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  CONQUISTA_SHOWCASE_CATEGORIA_ORDER,
  buildConquistaAlunoShowcase,
  projectConquistaShowcaseSources,
} from "../src/funcionalidades/gamificacao/vitrine-conquistas.mjs";
import { buildGaleriaConquistasAlunos } from "../src/funcionalidades/gamificacao/galeria-conquistas.mjs";
import { CONQUISTA_DEFINITION_IDS, INITIAL_CATALOGO_CONQUISTAS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { INVENTARIO_CONQUISTAS_STORAGE_KEY } from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";
import { TEST_ATIVACOES_CONQUISTA_STORAGE_KEY } from "../src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs";
import { INITIAL_TEST_PERFIS } from "../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const emblema=(id,earnedAt,state="earned")=>({
  id,path:`/achievements/v1/test/${id}.png`,label:id,displayValue:null,numberingMode:"embedded_number",
  platePosition:null,visualState:state,earnedAt:state==="earned"?earnedAt:null,earnedAtLabel:state==="earned"?earnedAt.split("-").reverse().join("/"):null,
});
const card=({id="progressive",name="Levantamento terra",emblems: emblemas=[],futureItems=[{id:"5t",label:"5 t"}],currentLabel="1,4 t",nextLabel="5 t",progressPercent=28}={})=>({
  id,definitionId:id,name,emblems: emblemas,futureItems,currentLabel,nextLabel,progressPercent,
});
const activeModel=sections=>({visible:true,state:"active",sections});

test("projeção reserva especiais antes de progressivas e sazonais sem criar item oficial",()=>{
  assert.deepEqual(CONQUISTA_SHOWCASE_CATEGORIA_ORDER,["special","progressive","seasonal"]);
  const sources=[
    {category:"seasonal",stableOrder:2,card:card({id:"summer",name:"Verão 2026",emblems:[emblema("summer","2026-08-30")],futureItems:[]})},
    {category:"progressive",stableOrder:1,card:card({emblems:[emblema("1t","2026-08-29")]})},
    {category:"special",stableOrder:0,card:card({id:"future-special",name:"Especial",emblems:[emblema("special","2026-08-28")],futureItems:[]})},
  ];
  assert.deepEqual(projectConquistaShowcaseSources(sources).map(item=>item.category),["special","progressive","seasonal"]);
  assert.equal(buildConquistaAlunoShowcase(activeModel([])).items.length,0);
});

test("progressiva mostra somente o maior marco adquirido sem alterar níveis anteriores",()=>{
  const acquired=[emblema("1 t","2026-08-01"),emblema("5 t","2026-08-20"),emblema("10 t","2026-08-25")],source=card({emblems:[...acquired,emblema("25 t","2026-08-30","current")]});
  const before=structuredClone(source),model=activeModel([{id:"continuous",cards:[source]}]),result=buildConquistaAlunoShowcase(model);
  assert.deepEqual(result.items.map(item=>item.emblem.id),["10 t"]);
  assert.equal(result.items[0].title,"Levantamento terra — 10 t");
  assert.deepEqual(source,before);assert.equal(source.emblems.filter(item=>item.visualState==="earned").length,3);
});

test("novo marco superior substitui somente a projeção resumida",()=>{
  const lower=activeModel([{id:"continuous",cards:[card({emblems:[emblema("1 t","2026-08-01")]})]}]);
  const higher=activeModel([{id:"continuous",cards:[card({emblems:[emblema("1 t","2026-08-01"),emblema("5 t","2026-08-30")]})]}]);
  assert.equal(buildConquistaAlunoShowcase(lower).items[0].emblem.id,"1 t");
  assert.equal(buildConquistaAlunoShowcase(higher).items[0].emblem.id,"5 t");
  assert.equal(higher.sections[0].cards[0].emblems.length,2);
});

test("Estações e Quatro Estações acumulam todas as edições conquistadas",()=>{
  const model=activeModel([
    {id:"seasons",cards:[card({id:"summer-2026",name:"Verão 2026",emblems:[emblema("summer-2026","2026-03-01")],futureItems:[]}),card({id:"summer-2027",name:"Verão 2027",emblems:[emblema("summer-2027","2027-03-01")],futureItems:[]})]},
    {id:"four-seasons",cards:[card({id:"four-2026",name:"Quatro Estações 2026",emblems:[emblema("four-2026","2026-12-01")],futureItems:[]}),card({id:"four-2027",name:"Quatro Estações 2027",emblems:[emblema("four-2027","2027-12-01")],futureItems:[]})]},
  ]),items=buildConquistaAlunoShowcase(model).items;
  assert.deepEqual(items.map(item=>item.emblem.id),["four-2027","summer-2027","four-2026","summer-2026"]);
  assert.equal(items.every(item=>item.completedEdition&&item.category==="seasonal"),true);
});

test("ordenação usa data decrescente e desempate técnico estável",()=>{
  const model=activeModel([{id:"continuous",cards:[
    card({id:"first",name:"Primeira",emblems:[emblema("first","2026-08-30")]}),
    card({id:"second",name:"Segunda",emblems:[emblema("second","2026-08-30")]}),
    card({id:"older",name:"Antiga",emblems:[emblema("older","2026-08-29")]})]}]);
  const first=buildConquistaAlunoShowcase(model),second=buildConquistaAlunoShowcase(model);
  assert.deepEqual(first.items.map(item=>item.emblem.id),["first","second","older"]);assert.deepEqual(second,first);
});

test("painel progressivo recebe data civil, progresso, próximo nível e estado máximo",()=>{
  const standard=buildConquistaAlunoShowcase(activeModel([{id:"continuous",cards:[card({emblems:[emblema("1 t","2026-08-30")]})]}])).items[0];
  assert.equal(standard.earnedAtLabel,"30/08/2026");assert.equal(standard.currentLabel,"1,4 t");assert.equal(standard.nextLabel,"5 t");assert.equal(standard.progressPercent,28);assert.equal(standard.maximum,false);
  const maximum=buildConquistaAlunoShowcase(activeModel([{id:"weeks",cards:[card({name:"Semanas consecutivas",emblems:[emblema("52","2026-08-30")],futureItems:[],currentLabel:"Sequência atual: 54 semana(s)",nextLabel:"Todos os marcos alcançados",progressPercent:100})]}])).items[0];
  assert.equal(maximum.maximum,true);assert.equal(maximum.currentLabel,"Sequência atual: 54 semana(s)");
});

test("itens não conquistados nunca entram na projeção nem fornecem caminho de imagem",()=>{
  const result=buildConquistaAlunoShowcase(activeModel([{id:"continuous",cards:[card({emblems:[emblema("earned","2026-08-30"),emblema("current","2026-08-30","current"),emblema("locked","2026-08-30","locked")]})]}]));
  assert.deepEqual(result.items.map(item=>item.emblem.id),["earned"]);assert.doesNotMatch(JSON.stringify(result),/current\.png|locked\.png/);
});

test("modelo oculto de perfil real não consulta storage e não exibe seção",()=>{
  const reads=[],storage={getItem(key){reads.push(key);throw new Error("inventory touched");}},real={id:"real",name:"Teste Inicial",isTestData:false};
  const galeria=buildGaleriaConquistasAlunos({profile:real,storage,history:new Proxy({}, {get(){throw new Error("history touched");}}),getEvaluationDate:()=>{throw new Error("clock touched");}}),showcase=buildConquistaAlunoShowcase(galeria);
  assert.deepEqual(showcase,{visible:false,items:[]});assert.deepEqual(reads,[]);
});

test("os dois perfis controlados com isTestData recebem a seção e recarga preserva o inventário como autoridade",()=>{
  const definition=INITIAL_CATALOGO_CONQUISTAS.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts),target=definition.milestones[0];
  for(const profile of INITIAL_TEST_PERFIS) {
    const ativacao={schemaVersion:1,activations:[{practitionerId:profile.id,activatedAt:"2026-08-01",sourceHistoryEntryId:"source"}]};
    const inventario={schemaVersion:1,inventories:[{schemaVersion:1,practitionerId:profile.id,firstEarnedAt:"2026-08-30",items:[{id:`earned:${profile.id}`,definitionId:definition.id,targetId:target.id,targetType:"milestone",evaluator:"continuous",unit:target.unit,requiredValue:target.value,earnedAt:"2026-08-30",source:{type:"threshold"},structuralVersion:1,state:"earned"}]}]};
    const raw={[TEST_ATIVACOES_CONQUISTA_STORAGE_KEY]:JSON.stringify(ativacao),[INVENTARIO_CONQUISTAS_STORAGE_KEY]:JSON.stringify(inventario)};
    const buildFrom=values=>{const storage={getItem:key=>values[key]??null},galeria=buildGaleriaConquistasAlunos({profile,storage,history:{[profile.name]:[]},exerciseCatalog:[],getEvaluationDate:()=>"2026-08-30"});return buildConquistaAlunoShowcase(galeria);};
    const immediate=buildFrom(raw),reloaded=buildFrom(structuredClone(raw));
    assert.equal(immediate.visible,true);assert.equal(immediate.items.length,1);assert.equal(immediate.items[0].emblem.visualState,"earned");assert.deepEqual(reloaded,immediate);
  }
  const denied={...INITIAL_TEST_PERFIS[0],isTestData:false},reads=[],storage={getItem(key){reads.push(key);return null;}};
  assert.deepEqual(buildConquistaAlunoShowcase(buildGaleriaConquistasAlunos({profile:denied,storage,history:{}})),{visible:false,items:[]});assert.deepEqual(reads,[]);
});

test("componente é somente leitura, acessível e fecha por X, fora e Escape",async()=>{
  const source=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas.tsx",import.meta.url),"utf8");
  assert.match(source,/aria-haspopup="dialog"/);assert.match(source,/role="dialog"/);assert.match(source,/aria-expanded/);assert.match(source,/aria-controls/);assert.match(source,/event\.key==="Escape"/);assert.match(source,/pointerdown/);assert.match(source,/Fechar detalhes do emblema/);assert.match(source,/requestAnimationFrame\(\(\)=>trigger\?\.focus\(\)\)/);
  assert.doesNotMatch(source,/localStorage|sessionStorage|setItem|removeItem|fetch\(|grant|award|incorporate|notification|toast/i);
});

test("seção fica abaixo do contador, preserva duas colunas e painel móvel seguro",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  assert.match(page,/className="avatar-evolution"[\s\S]*AlunoEarnedEmblemas/);assert.match(css,/\.practitioner-earned-emblems-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);assert.match(css,/width:min\(108px,100%\)/);assert.match(css,/@media\(max-width:620px\)[^{]*\{[\s\S]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);assert.match(css,/position:fixed;z-index:100/);assert.match(css,/:focus-visible/);
});

test("estado vazio é discreto e Café ou Chá não são materializados pelo componente",async()=>{
  const source=await readFile(new URL("../src/funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas.tsx",import.meta.url),"utf8");
  assert.match(source,/Nenhum emblema conquistado ainda\./);assert.doesNotMatch(source,/Café|Chá|special\.png|upload|concessão manual/i);
});
