import assert from "node:assert/strict";
import test from "node:test";
import { CATALOGO_CONQUISTAS_STORAGE_KEY,CONQUISTA_DEFINITION_IDS,INITIAL_CATALOGO_CONQUISTAS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { buildGaleriaConquistasAlunos } from "../src/funcionalidades/gamificacao/galeria-conquistas.mjs";
import { INVENTARIO_CONQUISTAS_STORAGE_KEY } from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";
import { initializeNotificacaoConquistaBaseline,readAutomaticInventarioConquistas,reconcileNotificacoesConquista } from "../src/funcionalidades/gamificacao/notificacoes-conquista.mjs";
import { isAuthorizedControlledPerfilConquista,isAuthorizedRealConquistaSession,isEligiblePerfilConquista,isEligibleRealPerfilConquista } from "../src/funcionalidades/gamificacao/acesso-perfil-conquistas.mjs";
import { prepareFreeTreinoSelection } from "../src/funcionalidades/treinos/selecao-treino-livre.mjs";
import { REAL_ATIVACOES_CONQUISTA_STORAGE_KEY,hydrateRealConquistaPersistence,processRealConclusaoConquista,readRealAtivacaoConquista,realRegistrosConquistaFromAnchor } from "../src/funcionalidades/gamificacao/persistencia-conquistas-reais.mjs";
import { authorizedPerfisConcessaoEspeciais,prepareConcessaoConquistaEspecialBatch,projectConquistasEspeciaisForPerfil } from "../src/funcionalidades/gamificacao/concessoes-conquistas-especiais.mjs";
import { INITIAL_TEST_PERFIS } from "../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import { FAMILIA_CONQUISTA_IDS } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { commitConclusaoTreino,createConclusaoTreino,HISTORICO_TREINOS_KEY } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { hydrateConquistaHistoricoTreinoSnapshots } from "../src/funcionalidades/gamificacao/compatibilidade-historico-conquistas.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const real=(extra={})=>({id:"practitioner-real-new",name:"Perfil Real Novo",role:"practitioner",active:true,quarantined:false,isTestData:false,className:"Forjador",pin:"0000",...extra});
const catalogoAtOne=()=>{const catalogo=structuredClone(INITIAL_CATALOGO_CONQUISTAS),definition=catalogo.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts);definition.milestones[0].value=1;definition.milestones[0].label="1";definition.milestones[0].presentationValue=1;return catalogo;};
const entry=(id,date="2026-09-01",completedAt=`${date}T12:00:00-03:00`)=>({id,studentId:"practitioner-real-new",studentName:"Perfil Real Novo",date,completedAt,workoutId:"workout-real-a",workoutName:"Treino A",workoutTier:"escudeiro",letter:"A",sequence:"A",cycleNumber:1,cyclePosition:0,prescriptionAssignedAt:date,xpGranted:200,blocks:[]});
const conclusao=registro=>({applied:true,id:registro.id,entry:registro,trainingLog:{"Perfil Real Novo":[registro.date]},workoutHistory:{"Perfil Real Novo":[registro]},cyclePlans:{}});
function memoryStorage(initial={}){const values=new Map(Object.entries(initial));return{values,reads:[],writes:[],getItem(key){this.reads.push(key);return values.get(key)??null;},setItem(key,value){this.writes.push([key,value]);values.set(key,value);},removeItem(key){values.delete(key);},value:key=>values.get(key)??null};}
const ownAccess=profile=>({role:"practitioner",authenticated:true,sessionPractitionerId:profile.id,targetPractitionerId:profile.id});
const process=(storage,profile,registros,result=conclusao(registros.at(-1)))=>processRealConclusaoConquista({storage,profile,access:ownAccess(profile),completionResult:result,history:{[profile.name]:registros},catalog:catalogoAtOne(),exerciseCatalog:[],now:()=>"2026-09-01T15:00:00.000Z"});
const definition=()=>{const imageBlob=new Blob([new Uint8Array([1,2,3])],{type:"image/png"});return{schemaVersion:1,id:"special-achievement:8848",category:"special",name:"8848",edition:"Oficial",description:"Topo do mundo.",status:"active",imageBlob,imageFileName:"8848.png",imageMime:"image/png",imageSize:imageBlob.size,imageWidth:1024,imageHeight:1024,imageSha256:"a".repeat(64),createdAt:"2026-09-01T10:00:00.000Z",updatedAt:"2026-09-01T10:00:00.000Z",everGranted:false};};
const management={role:"guild-master",hasManagementPermission:true,authenticated:true,panelAuthorized:true};

test("elegibilidade real exige praticante ativo, ID estável e ausência de quarentena",()=>{
  assert.equal(isEligibleRealPerfilConquista(real()),true);
  for(const denied of [real({id:"x"}),real({role:"guild-master"}),real({role:"counselor"}),real({active:false}),real({quarantined:true}),real({isTestData:true}),{...real(),id:"practitioner-test-initial",isTestData:false}])assert.equal(isEligibleRealPerfilConquista(denied),false);
  assert.equal(isAuthorizedRealConquistaSession(ownAccess(real()),real()),true);assert.equal(isAuthorizedRealConquistaSession({...ownAccess(real()),role:"guild-master"},real()),false);assert.equal(isAuthorizedRealConquistaSession({...ownAccess(real()),sessionPractitionerId:"practitioner-other"},real()),false);
  assert.equal(isEligiblePerfilConquista(INITIAL_TEST_PERFIS[0]),true);assert.equal(isAuthorizedControlledPerfilConquista(INITIAL_TEST_PERFIS[0]),true);
});

test("nome semelhante não autoriza perfil sem identidade e estado elegíveis",()=>{
  assert.equal(isEligibleRealPerfilConquista({id:"x",name:"Teste Inicial",role:"practitioner",active:true,quarantined:false}),false);
  assert.equal(isEligibleRealPerfilConquista({id:"practitioner-similar",name:"Teste Inicial",role:"counselor",active:true,quarantined:false}),false);
});

test("abrir, hidratar, selecionar treino e abandonar não ativam perfil real",()=>{
  const profile=real(),storage=memoryStorage(),plan={totalCycles:1,workoutIds:["a","b"],completed:[],assignedAt:"2026-09-01",updatedAt:"2026-09-01"};
  assert.equal(buildGaleriaConquistasAlunos({profile,storage,history:{[profile.name]:[]},getEvaluationDate:()=>"2026-09-01"}).state,"inactive");
  assert.equal(hydrateRealConquistaPersistence({storage,profiles:[profile],history:{[profile.name]:[]},catalog:catalogoAtOne(),exerciseCatalog:[]}).processedProfileIds.length,0);
  assert.equal(prepareFreeTreinoSelection({access:{role:"practitioner",authenticated:true,sessionPractitionerId:profile.id,targetPractitionerId:profile.id},profile,plan,workoutId:"b"}).applied,true);
  assert.equal(process(storage,profile,[],{applied:false}).processed,false);assert.equal(processRealConclusaoConquista({storage,profile,completionResult:conclusao(entry("forged")),history:{[profile.name]:[entry("forged")]}}).reason,"session_not_authorized");assert.equal(storage.value(REAL_ATIVACOES_CONQUISTA_STORAGE_KEY),null);
});

test("primeiro commit válido cria ativação versionada e inclui a própria sessão",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("history-anchor"),result=process(storage,profile,[anchor]);
  assert.equal(result.processed,true);assert.equal(result.activationWritten,true);assert.equal(result.activation.schemaVersion,1);assert.equal(result.activation.practitionerId,profile.id);assert.equal(result.activation.activationCivilDate,"2026-09-01");assert.equal(result.activation.activationWorkoutEntryId,anchor.id);assert.equal(result.activation.createdAt,"2026-09-01T15:00:00.000Z");
  assert.equal(result.inventory.items.some(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts),true);
});

test("fronteira pela sessão âncora exclui anteriores inclusive no mesmo dia",()=>{
  const profile=real(),storage=memoryStorage(),oldDay=entry("old-day","2026-08-31"),oldSameDay=entry("old-same-day","2026-09-01","2026-09-01T08:00:00-03:00"),anchor=entry("anchor","2026-09-01","2026-09-01T12:00:00-03:00"),later=entry("later","2026-09-02");
  const result=process(storage,profile,[oldDay,oldSameDay,anchor]);assert.equal(result.processed,true);
  const ativacao=readRealAtivacaoConquista(storage,profile.id).activation,anchored=realRegistrosConquistaFromAnchor({profile,history:{[profile.name]:[oldDay,oldSameDay,anchor,later]},activation: ativacao});
  assert.deepEqual(anchored.records.map(item=>item.id),["anchor","later"]);assert.equal(result.inventory.items.find(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts).source.recordId,"anchor");
  assert.equal([oldDay,oldSameDay,anchor].reduce((sum,item)=>sum+item.xpGranted,0),600);
});

test("âncora ausente falha fechada sem ampliar histórico ou inventário",()=>{
  const profile=real(),ativacao={schemaVersion:1,practitionerId:profile.id,activationCivilDate:"2026-09-01",activationWorkoutEntryId:"missing",createdAt:"2026-09-01T12:00:00.000Z"},storage=memoryStorage({[REAL_ATIVACOES_CONQUISTA_STORAGE_KEY]:JSON.stringify({schemaVersion:1,activations:[ativacao]})});
  const result=hydrateRealConquistaPersistence({storage,profiles:[profile],history:{[profile.name]:[entry("old")]},catalog:catalogoAtOne(),exerciseCatalog:[]});
  assert.deepEqual(result.processedProfileIds,[]);assert.equal(result.diagnostics.some(item=>item.code==="activation_anchor_missing"),true);assert.equal(storage.value(INVENTARIO_CONQUISTAS_STORAGE_KEY),null);
  assert.equal(buildGaleriaConquistasAlunos({profile,storage,history:{[profile.name]:[entry("old")]},getEvaluationDate:()=>"2026-09-01"}).state,"error");
});

test("ativação e inventário sobrevivem à recarga com hidratação idempotente",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("anchor");process(storage,profile,[anchor]);const ativacaoRaw=storage.value(REAL_ATIVACOES_CONQUISTA_STORAGE_KEY),inventarioRaw=storage.value(INVENTARIO_CONQUISTAS_STORAGE_KEY);storage.writes.length=0;
  const result=hydrateRealConquistaPersistence({storage,profiles:[profile],history:{[profile.name]:[anchor]},catalog:catalogoAtOne(),exerciseCatalog:[]});
  assert.deepEqual(result.processedProfileIds,[profile.id]);assert.equal(result.inventoryWritten,false);assert.equal(storage.writes.length,0);assert.equal(storage.value(REAL_ATIVACOES_CONQUISTA_STORAGE_KEY),ativacaoRaw);assert.equal(storage.value(INVENTARIO_CONQUISTAS_STORAGE_KEY),inventarioRaw);
});

test("ativações reais são individuais e não usam a chave controlada",()=>{
  const first=real(),second=real({id:"practitioner-real-second",name:"Segundo Real"}),storage=memoryStorage(),firstEntry=entry("first");process(storage,first,[firstEntry]);
  assert.equal(readRealAtivacaoConquista(storage,first.id).activation.practitionerId,first.id);assert.equal(readRealAtivacaoConquista(storage,second.id).activation,null);assert.equal(storage.value("terra-conquistas-ativacoes-teste-v1"),null);
});

test("catálogo global permanece com ativação nula",()=>{
  const profile=real(),catalogo=catalogoAtOne(),storage=memoryStorage({[CATALOGO_CONQUISTAS_STORAGE_KEY]:JSON.stringify(catalogo)});processRealConclusaoConquista({storage,profile,access:ownAccess(profile),completionResult:conclusao(entry("anchor")),history:{[profile.name]:[entry("anchor")]},catalog: catalogo,exerciseCatalog:[],now:()=>"2026-09-01T15:00:00.000Z"});
  assert.equal(catalogo.evaluatorActivationDate,null);assert.equal(JSON.parse(storage.value(CATALOGO_CONQUISTAS_STORAGE_KEY)).evaluatorActivationDate,null);
});

test("Galeria real mostra estado inativo, depois progresso iniciado em um",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("anchor");let galeria=buildGaleriaConquistasAlunos({profile,storage,history:{[profile.name]:[]},getEvaluationDate:()=>"2026-09-01"});assert.equal(galeria.visible,true);assert.equal(galeria.state,"inactive");assert.match(galeria.message,/primeiro treino/i);
  process(storage,profile,[anchor]);galeria=buildGaleriaConquistasAlunos({profile,storage,history:{[profile.name]:[anchor]},getEvaluationDate:()=>"2026-09-01"});const card=galeria.sections.flatMap(section=>section.cards).find(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts);assert.equal(galeria.state,"active");assert.equal(card.currentLabel,"1 treino");assert.equal(galeria.earnedCount,1);
});

test("pipeline real preserva e reidrata quatro sessões C como 6,64 t",()=>{const profile=real(),storage=memoryStorage(),exercicioCatalogo={id:"catalog-exercise-0",name:"Nome renomeável",measureType:"repetitions",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.deadlift]},stableTreino={id:"workout-sabio",name:"Conhecimento em Movimento",tier:"aventureiro",blocks:[{id:"sabio-forca",name:"Força consciente",rounds:4,exercises:[{id:"sabio-terra",catalogExerciseId:exercicioCatalogo.id,name:"Nome histórico",repetitions:"5 rep",prescriptionMode:"exact",prescriptionUnit:"rep",exactValue:5}]}]},legacyTreino=structuredClone(stableTreino);delete legacyTreino.blocks[0].exercises[0].catalogExerciseId;let plan={totalCycles:4,workoutIds:[legacyTreino.id],completed:[],assignedAt:"2026-09-01",updatedAt:"2026-09-01"},history={[profile.name]:[]},last;for(let index=0;index<4;index++){const date=`2026-09-0${index+1}`,blocos=structuredClone(legacyTreino.blocks);blocos[0].exercises[0].load="83 kg";last=createConclusaoTreino({studentName:profile.name,practitionerId:profile.id,workout:legacyTreino,workoutTier:"aventureiro",plan,letter:"A",sequence:"A",date,completedAt:`${date}T12:00:00-03:00`,blocks: blocos,trainingLog:{[profile.name]:[]},workoutHistory:history,cyclePlans:{[profile.name]:plan},executionId:`session-${index+1}`});assert.equal(last.applied,true);commitConclusaoTreino(storage,last);history=last.workoutHistory;plan=last.cyclePlans[profile.name];}const persisted=JSON.parse(storage.value(HISTORICO_TREINOS_KEY));assert.equal(persisted[profile.name].length,4);assert.equal(persisted[profile.name][0].blocks[0].exercises[0].load,"83 kg");const hydrated=hydrateConquistaHistoricoTreinoSnapshots(JSON.parse(JSON.stringify(persisted)),{library:[legacyTreino],stableLibrary:[stableTreino]});assert.equal(hydrated[profile.name][0].blocks[0].exercises[0].catalogExerciseId,exercicioCatalogo.id);const firstConclusao={...last,entry:hydrated[profile.name][0],workoutHistory:{[profile.name]:[hydrated[profile.name][0]]}},activated=processRealConclusaoConquista({storage,profile,access:ownAccess(profile),completionResult:firstConclusao,history:hydrated,catalog:INITIAL_CATALOGO_CONQUISTAS,exerciseCatalog:[exercicioCatalogo],now:()=>"2026-09-01T15:00:00.000Z"});assert.equal(activated.processed,true);const rehydrated=hydrateConquistaHistoricoTreinoSnapshots(JSON.parse(JSON.stringify(hydrated)),{library:[legacyTreino],stableLibrary:[stableTreino]});hydrateRealConquistaPersistence({storage,profiles:[profile],history:rehydrated,catalog:INITIAL_CATALOGO_CONQUISTAS,exerciseCatalog:[exercicioCatalogo]});const galeria=buildGaleriaConquistasAlunos({profile,storage,history:rehydrated,exerciseCatalog:[exercicioCatalogo],getEvaluationDate:()=>"2026-09-04"}),card=galeria.sections.flatMap(section=>section.cards).find(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.deadlift);assert.equal(card.currentLabel,"6,64 t");assert.equal(card.nextLabel,"10 t");assert.equal(galeria.sections.flatMap(section=>section.cards).find(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts).currentLabel,"4 treinos");const inventario=readAutomaticInventarioConquistas(storage,profile).inventory;assert.deepEqual(inventario.items.filter(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.deadlift).map(item=>item.earnedAt),["2026-09-01","2026-09-04"]);const secondGaleria=buildGaleriaConquistasAlunos({profile,storage,history:rehydrated,exerciseCatalog:[exercicioCatalogo],getEvaluationDate:()=>"2026-09-04"}),secondCard=secondGaleria.sections.flatMap(section=>section.cards).find(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.deadlift);assert.equal(secondCard.currentLabel,"6,64 t")});

test("as oito famílias atravessam conclusão, commit, JSON, adaptador e Galeria reais",()=>{const profile=real({id:"practitioner-real-families",name:"Famílias Reais"}),storage=memoryStorage(),specs=[
  ["sq",FAMILIA_CONQUISTA_IDS.squat,"repetitions","rep",5,"10 kg",CONQUISTA_DEFINITION_IDS.squat,"0,1 t"],
  ["dl",FAMILIA_CONQUISTA_IDS.deadlift,"repetitions","rep",5,"10 kg",CONQUISTA_DEFINITION_IDS.deadlift,"0,1 t"],
  ["sw",FAMILIA_CONQUISTA_IDS.swing,"repetitions","rep",5,"—",CONQUISTA_DEFINITION_IDS.swing,"10 repetições"],
  ["pu",FAMILIA_CONQUISTA_IDS.pullUp,"repetitions","rep",5,"—",CONQUISTA_DEFINITION_IDS.pullUp,"10 repetições"],
  ["sp",FAMILIA_CONQUISTA_IDS.supports,"repetitions","rep",5,"—",CONQUISTA_DEFINITION_IDS.supports,"10 repetições"],
  ["ab",FAMILIA_CONQUISTA_IDS.abdominals,"repetitions","rep",5,"—",CONQUISTA_DEFINITION_IDS.abdominalRepetitions,"10 repetições"],
  ["is",FAMILIA_CONQUISTA_IDS.abdominals,"time","s",10,"—",CONQUISTA_DEFINITION_IDS.abdominalIsometry,"20 segundos"],
  ["fw",FAMILIA_CONQUISTA_IDS.farmerWalk,"distance","m",20,"—",CONQUISTA_DEFINITION_IDS.farmerWalk,"40 metros"],
],exerciciosCatalogo=specs.map(([id,familia,measure])=>({id:`real-${id}`,name:`Renamed ${id}`,measureType:measure,achievementFamilyIds:[familia]})),stableTreino={id:"real-all-families",name:"Technical",tier:"aventureiro",blocks:[{id:"technical-block",name:"Technical",rounds:2,exercises:specs.map(([id,,,unit,value,load],index)=>({id:`slot-${id}`,catalogExerciseId:exerciciosCatalogo[index].id,name:`Slot ${id}`,repetitions:String(value),prescriptionMode:"exact",prescriptionUnit:unit,exactValue:value,load}))}]},legacyTreino=structuredClone(stableTreino);for(const exercicio of legacyTreino.blocks[0].exercises)delete exercicio.catalogExerciseId;const plan={totalCycles:1,workoutIds:[legacyTreino.id],completed:[],assignedAt:"2026-09-01",updatedAt:"2026-09-01"},result=createConclusaoTreino({studentName:profile.name,practitionerId:profile.id,workout:legacyTreino,workoutTier:"aventureiro",plan,letter:"A",sequence:"A",date:"2026-09-01",completedAt:"2026-09-01T12:00:00-03:00",blocks:legacyTreino.blocks,trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:{[profile.name]:plan},executionId:"families"});commitConclusaoTreino(storage,result);const hydrated=hydrateConquistaHistoricoTreinoSnapshots(JSON.parse(storage.value(HISTORICO_TREINOS_KEY)),{library:[legacyTreino],stableLibrary:[stableTreino]});processRealConclusaoConquista({storage,profile,access:ownAccess(profile),completionResult:{...result,entry:hydrated[profile.name][0]},history:hydrated,catalog:INITIAL_CATALOGO_CONQUISTAS,exerciseCatalog:exerciciosCatalogo,now:()=>"2026-09-01T15:00:00.000Z"});const galeria=buildGaleriaConquistasAlunos({profile,storage,history:hydrated,exerciseCatalog:exerciciosCatalogo,getEvaluationDate:()=>"2026-09-01"}),cards=galeria.sections.flatMap(section=>section.cards);for(const spec of specs)assert.equal(cards.find(item=>item.definitionId===spec[6]).currentLabel,spec[7])});

test("linha de base real é silenciosa e aquisição posterior gera notificação automática",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("anchor");initializeNotificacaoConquistaBaseline({storage,profile,inventory:null,specialDefinitions:[],specialGrants:[],now:()=>"2026-09-01T11:00:00.000Z"});process(storage,profile,[anchor]);const inventario=readAutomaticInventarioConquistas(storage,profile).inventory,result=reconcileNotificacoesConquista({storage,profile,inventory: inventario,specialDefinitions:[],specialGrants:[],now:()=>"2026-09-01T16:00:00.000Z"});assert.equal(result.pending.length,1);assert.equal(result.pending[0].source,"automatic");assert.equal(reconcileNotificacoesConquista({storage,profile,inventory: inventario,specialDefinitions:[],specialGrants:[],now:()=>"2026-09-01T16:00:00.000Z"}).written,false);
});

test("conquista especial pode existir e notificar antes da ativação automática",()=>{
  const profile=real(),storage=memoryStorage(),especial=definition();initializeNotificacaoConquistaBaseline({storage,profile,inventory:null,specialDefinitions:[especial],specialGrants:[],now:()=>"2026-09-01T10:00:00.000Z"});const prepared=prepareConcessaoConquistaEspecialBatch({access:management,definitions:[especial],grants:[],profiles:[profile],achievementId:especial.id,practitionerIds:[profile.id],grantedCivilDate:"2026-09-01",today:"2026-09-01",confirmed:true,now:()=>"2026-09-01T11:00:00.000Z"});assert.equal(prepared.applied,true);const concessoes=prepared.grantPuts,items=projectConquistasEspeciaisForPerfil({profile,definitions:[especial],grants: concessoes}),notice=reconcileNotificacoesConquista({storage,profile,inventory:null,specialDefinitions:[especial],specialGrants:concessoes,now:()=>"2026-09-01T12:00:00.000Z"});assert.equal(items.length,1);assert.equal(notice.pending.length,1);assert.equal(notice.pending[0].source,"special");assert.equal(storage.value(REAL_ATIVACOES_CONQUISTA_STORAGE_KEY),null);
  const galeria=buildGaleriaConquistasAlunos({profile,storage,history:{[profile.name]:[]},specialAchievements:items,getEvaluationDate:()=>"2026-09-01"});assert.equal(galeria.state,"inactive");assert.equal(galeria.specialAchievements.length,1);
});

test("lote especial aceita reais e controlados, exclui quarentena e bloqueia duplicação",()=>{
  const profile=real(),controlled=structuredClone(INITIAL_TEST_PERFIS[0]),quarentenado=real({id:"practitioner-quarantine",name:"Quarentena",quarantined:true}),perfis=[profile,controlled,quarentenado],eligible=authorizedPerfisConcessaoEspeciais(perfis);assert.deepEqual(new Set(eligible.map(item=>item.id)),new Set([profile.id,controlled.id]));
  const especial=definition(),first=prepareConcessaoConquistaEspecialBatch({access:management,definitions:[especial],grants:[],profiles:eligible,achievementId:especial.id,practitionerIds:[profile.id,controlled.id],grantedCivilDate:"2026-09-01",today:"2026-09-01",confirmed:true,now:()=>"2026-09-01T11:00:00.000Z"});assert.equal(first.applied,true);assert.equal(first.grantPuts.length,2);const repeated=prepareConcessaoConquistaEspecialBatch({access:management,definitions:[especial],grants:first.grantPuts,profiles:eligible,achievementId:especial.id,practitionerIds:[profile.id],grantedCivilDate:"2026-09-01",today:"2026-09-01",confirmed:true,now:()=>"2026-09-01T12:00:00.000Z"});assert.equal(repeated.applied,false);assert.equal(repeated.reason,"unchanged");
});
test("adaptador real grava só ativação e inventário, sem tocar navegador, rede, XP, ranking ou histórico",()=>{
  const profile=real(),anchor=entry("anchor"),other={"terra-historico-treinos":"history","terra-alunos":"profiles","terra-registro-frequencia":"log","terra-planos-ciclo":"plans","terra-conquistas-notificacoes-v1":"notifications",[CATALOGO_CONQUISTAS_STORAGE_KEY]:"catalog"},storage=memoryStorage(other),armadilha=armarNavegador();let first,repeated,hydrated;
  try{first=process(storage,profile,[anchor]);repeated=process(storage,profile,[anchor]);hydrated=hydrateRealConquistaPersistence({storage,profiles:[profile],history:{[profile.name]:[anchor]},catalog:catalogoAtOne(),exerciseCatalog:[]});}finally{armadilha.desarmar();}
  assert.deepEqual(armadilha.acessos,[]);assert.equal(first.processed,true);assert.equal(repeated.activationWritten,false);assert.equal(repeated.inventoryWritten,false);assert.equal(hydrated.inventoryWritten,false);
  assert.deepEqual([...new Set(storage.writes.map(([key])=>key))].sort(),[REAL_ATIVACOES_CONQUISTA_STORAGE_KEY,INVENTARIO_CONQUISTAS_STORAGE_KEY].sort());assert.equal(storage.writes.length,2,"repetição e hidratação não regravam");
  for(const [key,value] of Object.entries(other))assert.equal(storage.value(key),value);
  assert.doesNotMatch(storage.value(INVENTARIO_CONQUISTAS_STORAGE_KEY),/kudos|ranking|xpGranted/);
});
