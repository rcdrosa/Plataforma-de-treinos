import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  CATALOGO_CONQUISTAS_STORAGE_KEY,
  CONQUISTA_DEFINITION_IDS,
  INITIAL_CATALOGO_CONQUISTAS,
} from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { INVENTARIO_CONQUISTAS_STORAGE_KEY } from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";
import {
  TEST_ATIVACOES_CONQUISTA_STORAGE_KEY,
  clearTestConquistaPersistence,
  hydrateTestConquistaPersistence,
  isAuthorizedTestPerfilConquista,
  processTestConclusaoConquista,
} from "../src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs";
import { INITIAL_TEST_PERFIS, TEST_PERFIL_IDS } from "../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

function memoryStorage(initial = {}, failKey = "") {
  const values = new Map(Object.entries(initial));
  const writes = [];
  return {
    values,
    writes,
    failKey,
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (key === this.failKey) throw new Error("storage failure");
      writes.push([key, value]);
      values.set(key, value);
    },
    removeItem: key => values.delete(key),
  };
}

const profile = key => structuredClone(INITIAL_TEST_PERFIS.find(item => item.id === TEST_PERFIL_IDS[key]));
const entry = (id, date, practitioner = profile("initial")) => ({
  id,
  studentId: practitioner.name,
  studentName: practitioner.name,
  date,
  completedAt: `${date}T12:00:00-03:00`,
  workoutId: "workout-test",
  workoutName: "Treino controlado",
  letter: "A",
  sequence: "A",
  cycleNumber: 1,
  prescriptionAssignedAt: date,
  xpGranted: 200,
  blocks: [],
});
const history = (practitioner, entries) => ({ [practitioner.name]: entries });
const conclusao = item => ({ applied:true,entry:item });
const catalogoWithMarcosTreino = (values = [1, 2]) => {
  const catalogo = structuredClone(INITIAL_CATALOGO_CONQUISTAS);
  catalogo.definitions = catalogo.definitions.map(definition => definition.id === CONQUISTA_DEFINITION_IDS.completedWorkouts
    ? { ...definition,milestones:definition.milestones.map((marco,index)=>index<values.length?{...marco,value:values[index]}:marco) }
    : definition);
  return catalogo;
};
const runConclusao = ({ storage=memoryStorage(),practitioner=profile("initial"),item=entry("entry-1","2026-09-01",practitioner),entries,catalog: catalogo=catalogoWithMarcosTreino(),completionResult: conclusaoResult }={}) => ({
  storage,
  practitioner,
  item,
  result:processTestConclusaoConquista({
    storage,
    profile:practitioner,
    completionResult:conclusaoResult === undefined ? conclusao(item) : conclusaoResult,
    history:history(practitioner,entries || [item]),
    catalog: catalogo,
    exerciseCatalog:[],
  }),
});

test("catálogo global continua nulo e autorização exige ID controlado com flag real",()=>{
  assert.equal(INITIAL_CATALOGO_CONQUISTAS.evaluatorActivationDate,null);
  assert.equal(isAuthorizedTestPerfilConquista(profile("initial")),true);
  assert.equal(isAuthorizedTestPerfilConquista(profile("advanced")),true);
  assert.equal(isAuthorizedTestPerfilConquista({...profile("initial"),isTestData:false}),false);
  assert.equal(isAuthorizedTestPerfilConquista({id:"fake-test",name:"Teste Inicial",isTestData:true}),false);
  assert.equal(isAuthorizedTestPerfilConquista({id:"real",name:"Teste Avançado",isTestData:false}),false);
});

test("abrir aplicação, perfil ou treino não ativa nem cria documentos",()=>{
  const storage=memoryStorage();
  const result=hydrateTestConquistaPersistence({storage,profiles:[profile("initial")],history:{},catalog:INITIAL_CATALOGO_CONQUISTAS});
  assert.deepEqual(result.processedProfileIds,[]);assert.equal(storage.values.size,0);assert.equal(storage.writes.length,0);
});

test("abandono, conclusão parcial e evento não aplicado não ativam",()=>{
  for(const conclusaoResult of [null,{applied:false},{applied:true,entry:{id:"partial",date:"2026-09-01"}}]){
    const storage=memoryStorage(),result=runConclusao({storage,completionResult: conclusaoResult}).result;
    assert.equal(result.processed,false);assert.equal(storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY),null);
  }
});

test("conclusão precisa existir no histórico aceito antes de ativar",()=>{
  const practitioner=profile("initial"),item=entry("new","2026-09-01",practitioner),storage=memoryStorage();
  const result=runConclusao({storage,practitioner,item,entries:[]}).result;
  assert.equal(result.reason,"completion_not_committed");assert.equal(storage.values.size,0);
});

test("primeiro RegistroTreino válido ativa pela data civil e já conta",()=>{
  const {storage,item,result}=runConclusao();
  assert.equal(result.processed,true);assert.equal(result.activation.activatedAt,item.date);assert.equal(result.activation.sourceHistoryEntryId,item.id);
  const ativacoes=JSON.parse(storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY));
  assert.equal(ativacoes.activations[0].activatedAt,"2026-09-01");
  assert.equal(result.inventory.items.length,1);assert.equal(result.inventory.items[0].earnedAt,"2026-09-01");
  assert.equal(INITIAL_CATALOGO_CONQUISTAS.evaluatorActivationDate,null);
});

test("histórico anterior à ativação não conta e o segundo treino posterior incorpora",()=>{
  const practitioner=profile("initial"),before=entry("before","2026-08-31",practitioner),first=entry("first","2026-09-01",practitioner),second=entry("second","2026-09-02",practitioner),storage=memoryStorage(),catalogo=catalogoWithMarcosTreino([2,3]);
  const initial=runConclusao({storage,practitioner,item:first,entries:[before,first],catalog: catalogo}).result;
  assert.equal(initial.inventory.items.length,0);
  const later=runConclusao({storage,practitioner,item:second,entries:[before,first,second],catalog: catalogo}).result;
  assert.equal(later.inventory.items.length,1);assert.equal(later.inventory.items[0].earnedAt,"2026-09-02");
});

test("ativações dos dois perfis são independentes",()=>{
  const storage=memoryStorage(),initial=profile("initial"),advanced=profile("advanced"),first=entry("initial-1","2026-09-01",initial),second=entry("advanced-1","2026-10-05",advanced);
  runConclusao({storage,practitioner:initial,item:first});
  let ativacoes=JSON.parse(storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY)).activations;
  assert.deepEqual(ativacoes.map(item=>item.practitionerId),[initial.id]);
  runConclusao({storage,practitioner:advanced,item:second});
  ativacoes=JSON.parse(storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY)).activations;
  assert.deepEqual(ativacoes.map(item=>[item.practitionerId,item.activatedAt]),[[advanced.id,"2026-10-05"],[initial.id,"2026-09-01"]]);
  const inventarios=JSON.parse(storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY)).inventories;
  assert.deepEqual(inventarios.map(item=>item.practitionerId),[advanced.id,initial.id]);
});

test("nome semelhante, perfil real, flag genérica e ID controlado sem flag são rejeitados",()=>{
  const variants=[{id:"real",name:"Teste Inicial",isTestData:false},{id:"generic",name:"Genérico",isTestData:true},{...profile("advanced"),isTestData:false}];
  for(const practitioner of variants){const storage=memoryStorage(),item=entry("x","2026-09-01",practitioner),result=runConclusao({storage,practitioner,item}).result;assert.equal(result.reason,"profile_not_authorized");assert.equal(storage.values.size,0)}
});

test("filtro de autorização ocorre antes de acessar o histórico geral",()=>{
  const storage=memoryStorage(),guarded=new Proxy({}, { get(){throw new Error("history accessed") } });
  assert.doesNotThrow(()=>hydrateTestConquistaPersistence({storage,profiles:[{id:"real",name:"Real",isTestData:false}],history:guarded,catalog:INITIAL_CATALOGO_CONQUISTAS}));
  assert.equal(storage.values.size,0);
});

test("hidratação preserva ativação e restaura inventário sem duplicar",()=>{
  const first=runConclusao(),rawAtivacao=first.storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY),rawInventario=first.storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY);
  first.storage.writes.length=0;
  const hydrated=hydrateTestConquistaPersistence({storage:first.storage,profiles:[first.practitioner],history:history(first.practitioner,[first.item]),catalog:catalogoWithMarcosTreino()});
  assert.deepEqual(hydrated.processedProfileIds,[first.practitioner.id]);assert.equal(hydrated.inventoryWritten,false);assert.equal(first.storage.writes.length,0);
  assert.equal(first.storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY),rawAtivacao);assert.equal(first.storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY),rawInventario);
});

test("mesma conclusão é idempotente, não reescreve e preserva primeira data",()=>{
  const first=runConclusao();first.storage.writes.length=0;
  const repeated=runConclusao({storage:first.storage,practitioner:first.practitioner,item:first.item}).result;
  assert.equal(repeated.activationWritten,false);assert.equal(repeated.inventoryWritten,false);assert.equal(first.storage.writes.length,0);assert.equal(repeated.inventory.firstEarnedAt,"2026-09-01");
});

test("segunda conquista é incorporada e progresso recalculável não é persistido",()=>{
  const storage=memoryStorage(),practitioner=profile("initial"),first=entry("one","2026-09-01",practitioner),second=entry("two","2026-09-02",practitioner),catalogo=catalogoWithMarcosTreino([1,2]);
  runConclusao({storage,practitioner,item:first,catalog: catalogo});const later=runConclusao({storage,practitioner,item:second,entries:[first,second],catalog: catalogo}).result;
  assert.equal(later.inventory.items.length,2);const serialized=storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY);assert.doesNotMatch(serialized,/progress|candidates|currentStreak|bestStreak/);
});

test("catálogo, histórico, XP e ranking não são escritos pelo adaptador",()=>{
  const initial={[CATALOGO_CONQUISTAS_STORAGE_KEY]:"catalog","terra-historico-treinos":"history","terra-registro-frequencia":"log","terra-alunos":"profiles"},storage=memoryStorage(initial);
  runConclusao({storage});
  for(const [key,value] of Object.entries(initial))assert.equal(storage.getItem(key),value);
  assert.deepEqual(new Set(storage.writes.map(([key])=>key)),new Set([TEST_ATIVACOES_CONQUISTA_STORAGE_KEY,INVENTARIO_CONQUISTAS_STORAGE_KEY]));
});

test("JSON inválido e schema inválido são tolerados sem apagamento silencioso",()=>{
  for(const [key,raw] of [[TEST_ATIVACOES_CONQUISTA_STORAGE_KEY,"{"],[INVENTARIO_CONQUISTAS_STORAGE_KEY,JSON.stringify({schemaVersion:"1",inventories:[]})]]){
    const storage=memoryStorage({[key]:raw}),result=hydrateTestConquistaPersistence({storage,profiles:[profile("initial")],history:{},catalog:INITIAL_CATALOGO_CONQUISTAS});
    assert.equal(result.processedProfileIds.length,0);assert.equal(storage.getItem(key),raw);assert.equal(storage.writes.length,0);
  }
});

test("versões futuras de ativação e inventário são preservadas",()=>{
  for(const key of [TEST_ATIVACOES_CONQUISTA_STORAGE_KEY,INVENTARIO_CONQUISTAS_STORAGE_KEY]){
    const raw=JSON.stringify({schemaVersion:99,future:true}),storage=memoryStorage({[key]:raw});
    hydrateTestConquistaPersistence({storage,profiles:[profile("initial")],history:{},catalog:INITIAL_CATALOGO_CONQUISTAS});
    assert.equal(storage.getItem(key),raw);assert.equal(storage.writes.length,0);
  }
});

test("falha ao escrever inventário não desfaz conclusão e hidratação posterior recupera",()=>{
  const practitioner=profile("initial"),item=entry("recover","2026-09-01",practitioner),storedHistorico=history(practitioner,[item]),storage=memoryStorage({"terra-historico-treinos":JSON.stringify(storedHistorico)},INVENTARIO_CONQUISTAS_STORAGE_KEY);
  const failed=runConclusao({storage,practitioner,item,entries:[item]}).result;
  assert.equal(failed.reason,"persistence_failed");assert.equal(storage.getItem("terra-historico-treinos"),JSON.stringify(storedHistorico));assert.ok(storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY));
  storage.failKey="";storage.writes.length=0;
  const recovered=hydrateTestConquistaPersistence({storage,profiles:[practitioner],history:storedHistorico,catalog:catalogoWithMarcosTreino()});
  assert.equal(recovered.inventoryWritten,true);assert.equal(JSON.parse(storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY)).inventories[0].items.length,1);
});

test("limpeza técnica remove somente o perfil escolhido",()=>{
  const storage=memoryStorage(),initial=profile("initial"),advanced=profile("advanced"),first=entry("i","2026-09-01",initial),second=entry("a","2026-09-02",advanced);
  runConclusao({storage,practitioner:initial,item:first});runConclusao({storage,practitioner:advanced,item:second});
  storage.values.set("terra-historico-treinos","history");storage.values.set(CATALOGO_CONQUISTAS_STORAGE_KEY,"catalog");storage.writes.length=0;
  const cleared=clearTestConquistaPersistence(storage,initial.id);assert.equal(cleared.applied,true);
  assert.deepEqual(JSON.parse(storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY)).activations.map(item=>item.practitionerId),[advanced.id]);
  assert.deepEqual(JSON.parse(storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY)).inventories.map(item=>item.practitionerId),[advanced.id]);
  assert.equal(storage.getItem("terra-historico-treinos"),"history");assert.equal(storage.getItem(CATALOGO_CONQUISTAS_STORAGE_KEY),"catalog");
});

test("limpeza do segundo perfil é independente e perfil real não pode ser limpo",()=>{
  const storage=memoryStorage(),advanced=profile("advanced"),item=entry("a","2026-09-02",advanced);runConclusao({storage,practitioner:advanced,item});
  assert.equal(clearTestConquistaPersistence(storage,"real-profile").applied,false);assert.equal(clearTestConquistaPersistence(storage,advanced.id).applied,true);
  assert.deepEqual(JSON.parse(storage.getItem(TEST_ATIVACOES_CONQUISTA_STORAGE_KEY)).activations,[]);assert.deepEqual(JSON.parse(storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY)).inventories,[]);
});

test("limpeza ausente é no-op e nunca executa automaticamente",()=>{
  const storage=memoryStorage(),result=clearTestConquistaPersistence(storage,TEST_PERFIL_IDS.initial);assert.equal(result.applied,false);assert.equal(storage.writes.length,0);
});

test("persistência integra após o commit e a Galeria separada não cria notificação",async()=>{
  const [page,runtime,css]=await Promise.all([readAppSource(),readFile(new URL("../src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs",import.meta.url),"utf8"),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  const commitIndex=page.indexOf("commitConclusaoTreino(appStorage, result, nextHistoricoCargas)");const conquistaIndex=page.indexOf("processTestConclusaoConquista({");
  assert.ok(commitIndex>=0&&conquistaIndex>commitIndex);assert.match(page,/if \(conclusaoBloco\.kind === "empty"\) return/);assert.match(page,/completionResult: result/);
  assert.doesNotMatch(runtime,/supabase|fetch\(|<section|<button|toast|notification/i);assert.doesNotMatch(css,/test-achievement|achievement-inventory/);assert.match(page,/Galeria de conquistas/);assert.match(page,/>Conquistas <b>\{catalogoConquistasAdministrador\.definitions\.length\}<\/b>/);
});

test("Café e Chá seguem sem itens e documentos ficam limitados aos IDs controlados",()=>{
  const {storage,result}=runConclusao();const serialized=storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY);
  assert.doesNotMatch(serialized,new RegExp(`${CONQUISTA_DEFINITION_IDS.coffee}|${CONQUISTA_DEFINITION_IDS.tea}`));assert.equal(result.inventory.practitionerId,TEST_PERFIL_IDS.initial);
  assert.equal(JSON.parse(serialized).inventories.every(item=>Object.values(TEST_PERFIL_IDS).includes(item.practitionerId)),true);
});
