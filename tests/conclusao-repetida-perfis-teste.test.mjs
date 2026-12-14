import assert from "node:assert/strict";
import test from "node:test";
import { CATALOGO_CONQUISTAS_STORAGE_KEY, CONQUISTA_DEFINITION_IDS, INITIAL_CATALOGO_CONQUISTAS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { buildGaleriaConquistasAlunos } from "../src/funcionalidades/gamificacao/galeria-conquistas.mjs";
import { initializeNotificacaoConquistaBaseline, readAutomaticInventarioConquistas, reconcileNotificacoesConquista } from "../src/funcionalidades/gamificacao/notificacoes-conquista.mjs";
import { INVENTARIO_CONQUISTAS_STORAGE_KEY } from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";
import { INITIAL_TEST_EXERCICIOS, TEST_EXERCICIO_IDS } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { processTestConclusaoConquista } from "../src/funcionalidades/gamificacao/persistencia-conquistas-teste.mjs";
import { INITIAL_TEST_PERFIS, INITIAL_TEST_TREINOS, TEST_PERFIL_IDS, TEST_TREINO_IDS, seedTestPlanosCiclo } from "../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import { CARGAS_EXERCICIO_KEY, commitConclusaoTreino, createConclusaoTreino } from "../src/funcionalidades/treinos/operacoes-treino.mjs";

function memoryStorage(initial = {}) {
  const values=new Map(Object.entries(initial));
  return {values,failKey:"",getItem:key=>values.get(key)??null,setItem(key,value){if(key===this.failKey)throw new Error("storage failure");values.set(key,value)},removeItem:key=>values.delete(key)};
}

const catalogoWithFirstTreinoAtOne = () => {
  const catalogo=structuredClone(INITIAL_CATALOGO_CONQUISTAS),definition=catalogo.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts);
  definition.milestones[0].value=1;definition.milestones[0].label="1";definition.milestones[0].presentationValue=1;
  return catalogo;
};

function conclusaoInput({ profile,workout,plan,trainingLog: registroFrequencia,workoutHistory: historicoTreinos,cyclePlans: planosCiclo,executionId,completedAt }) {
  return {
    studentName:profile.name,workout,workoutTier:workout.tier,plan,letter:"A",sequence:"A",date:"2026-08-29",completedAt,
    blocks:structuredClone(workout.blocks),trainingLog: registroFrequencia,workoutHistory: historicoTreinos,cyclePlans: planosCiclo,executionId,practitionerId:profile.id,allowCompletedCycleRepeat:profile.isTestData===true&&Object.values(TEST_PERFIL_IDS).includes(profile.id),
  };
}

function runPerfil(key) {
  const profile=structuredClone(INITIAL_TEST_PERFIS.find(item=>item.id===TEST_PERFIL_IDS[key])),treinoId=TEST_TREINO_IDS[key],workout=structuredClone(INITIAL_TEST_TREINOS.find(item=>item.id===treinoId)),catalogo=catalogoWithFirstTreinoAtOne(),initialPlans=seedTestPlanosCiclo({},INITIAL_TEST_TREINOS),storage=memoryStorage({[CATALOGO_CONQUISTAS_STORAGE_KEY]:JSON.stringify(catalogo)});
  const initial={trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:initialPlans},first=createConclusaoTreino(conclusaoInput({profile,workout,plan:initialPlans[profile.name],...initial,executionId:`${profile.id}-session-1`,completedAt:"2026-08-29T12:00:00-03:00"}));
  assert.equal(first.applied,true);commitConclusaoTreino(storage,first,{[profile.id]:{[workout.id]:{supino:"20"}}});const firstConquistas=processTestConclusaoConquista({storage,profile,completionResult:first,history:first.workoutHistory,catalog: catalogo,exerciseCatalog:INITIAL_TEST_EXERCICIOS});
  const repeated=createConclusaoTreino(conclusaoInput({profile,workout,plan:first.cyclePlans[profile.name],trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:first.cyclePlans,executionId:`${profile.id}-session-1`,completedAt:"2026-08-29T12:00:01-03:00"}));
  const second=createConclusaoTreino(conclusaoInput({profile,workout,plan:first.cyclePlans[profile.name],trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:first.cyclePlans,executionId:`${profile.id}-session-2`,completedAt:"2026-08-29T13:00:00-03:00"}));
  assert.equal(second.applied,true);commitConclusaoTreino(storage,second,{[profile.id]:{[workout.id]:{supino:"22"}}});const secondConquistas=processTestConclusaoConquista({storage,profile,completionResult:second,history:second.workoutHistory,catalog: catalogo,exerciseCatalog:INITIAL_TEST_EXERCICIOS});
  const galeria=buildGaleriaConquistasAlunos({profile,storage,history:second.workoutHistory,exerciseCatalog:INITIAL_TEST_EXERCICIOS,getEvaluationDate:()=>"2026-08-29"});
  const third=createConclusaoTreino(conclusaoInput({profile,workout,plan:second.cyclePlans[profile.name],trainingLog:second.trainingLog,workoutHistory:second.workoutHistory,cyclePlans:second.cyclePlans,executionId:`${profile.id}-session-3`,completedAt:"2026-08-29T14:00:00-03:00"}));
  return {profile,workout,storage,first,repeated,second,third,firstAchievements: firstConquistas,secondAchievements: secondConquistas,gallery: galeria};
}

const galeriaCard=(galeria,definitionId)=>galeria.sections.flatMap(section=>section.cards).find(item=>item.definitionId===definitionId);
function runTonnageFlow({key,exerciseId: exercicioId,definitionId,firstLoad: firstCarga,secondLoad: secondCarga}) {
  const profile=structuredClone(INITIAL_TEST_PERFIS.find(item=>item.id===TEST_PERFIL_IDS[key])),treinoId=TEST_TREINO_IDS[key],baseTreino=structuredClone(INITIAL_TEST_TREINOS.find(item=>item.id===treinoId)),plans=seedTestPlanosCiclo({},INITIAL_TEST_TREINOS),storage=memoryStorage();
  const withCarga=load=>{const workout=structuredClone(baseTreino),exercicio=workout.blocks.flatMap(bloco=>bloco.exercises).find(item=>item.catalogExerciseId===exercicioId);exercicio.load=load;return workout};
  const firstTreino=withCarga(firstCarga),initial={trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:plans},first=createConclusaoTreino(conclusaoInput({profile,workout:firstTreino,plan:plans[profile.name],...initial,executionId:`${profile.id}-tonnage-1`,completedAt:"2026-08-29T10:00:00-03:00"}));
  commitConclusaoTreino(storage,first);const firstConquistas=processTestConclusaoConquista({storage,profile,completionResult:first,history:first.workoutHistory,catalog:INITIAL_CATALOGO_CONQUISTAS,exerciseCatalog:INITIAL_TEST_EXERCICIOS});
  const immediate=buildGaleriaConquistasAlunos({profile,storage,history:first.workoutHistory,exerciseCatalog:INITIAL_TEST_EXERCICIOS,getEvaluationDate:()=>"2026-08-29"}),reloadedHistorico=JSON.parse(storage.getItem("terra-historico-treinos")),reloaded=buildGaleriaConquistasAlunos({profile,storage,history:reloadedHistorico,exerciseCatalog:INITIAL_TEST_EXERCICIOS,getEvaluationDate:()=>"2026-08-29"});
  const secondTreino=withCarga(secondCarga),second=createConclusaoTreino(conclusaoInput({profile,workout:secondTreino,plan:first.cyclePlans[profile.name],trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:first.cyclePlans,executionId:`${profile.id}-tonnage-2`,completedAt:"2026-08-29T11:00:00-03:00"}));
  commitConclusaoTreino(storage,second);const secondConquistas=processTestConclusaoConquista({storage,profile,completionResult:second,history:second.workoutHistory,catalog:INITIAL_CATALOGO_CONQUISTAS,exerciseCatalog:INITIAL_TEST_EXERCICIOS}),afterSecond=buildGaleriaConquistasAlunos({profile,storage,history:second.workoutHistory,exerciseCatalog:INITIAL_TEST_EXERCICIOS,getEvaluationDate:()=>"2026-08-29"});
  const thirdTreino=withCarga(secondCarga),third=createConclusaoTreino(conclusaoInput({profile,workout:thirdTreino,plan:second.cyclePlans[profile.name],trainingLog:second.trainingLog,workoutHistory:second.workoutHistory,cyclePlans:second.cyclePlans,executionId:`${profile.id}-tonnage-3`,completedAt:"2026-08-29T12:00:00-03:00"}));
  commitConclusaoTreino(storage,third);const thirdConquistas=processTestConclusaoConquista({storage,profile,completionResult:third,history:third.workoutHistory,catalog:INITIAL_CATALOGO_CONQUISTAS,exerciseCatalog:INITIAL_TEST_EXERCICIOS}),afterThird=buildGaleriaConquistasAlunos({profile,storage,history:third.workoutHistory,exerciseCatalog:INITIAL_TEST_EXERCICIOS,getEvaluationDate:()=>"2026-08-29"});
  return{profile,storage,first,second,third,firstAchievements: firstConquistas,secondAchievements: secondConquistas,thirdAchievements: thirdConquistas,immediate:galeriaCard(immediate,definitionId),reloaded:galeriaCard(reloaded,definitionId),afterSecond:galeriaCard(afterSecond,definitionId),afterThird:galeriaCard(afterThird,definitionId)};
}

for(const key of ["initial","advanced"])test(`${key === "initial" ? "Teste Inicial" : "Teste Avançado"} conclui duas sessões do mesmo treino no mesmo dia`,()=>{
  const result=runPerfil(key),entries=result.second.workoutHistory[result.profile.name],xp=entries.reduce((total,item)=>total+(item.xpGranted||0),0),treinoCard=result.gallery.sections.flatMap(item=>item.cards).find(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts);
  assert.equal(entries.length,2);assert.notEqual(entries[0].id,entries[1].id);assert.notEqual(entries[0].executionId,entries[1].executionId);assert.equal(xp,1800);assert.equal(result.second.trainingLog[result.profile.name].length,2);assert.equal(result.second.cyclePlans[result.profile.name].completed.length,2);assert.deepEqual(JSON.parse(result.storage.getItem(CARGAS_EXERCICIO_KEY))[result.profile.id][result.workout.id],{supino:"22"});assert.equal(treinoCard.currentLabel,"2 treinos");assert.equal(result.third.applied,true);assert.equal(result.third.workoutHistory[result.profile.name].length,3);assert.equal(result.third.trainingLog[result.profile.name].length,3);assert.equal(result.third.cyclePlans[result.profile.name].completed.length,3);
});

test("mesma sessão continua idempotente apesar do plano já avançado",()=>{
  const {first,repeated,second}=runPerfil("initial");
  assert.equal(repeated.applied,false);assert.equal(repeated.id,first.id);assert.equal(repeated.workoutHistory["Teste Inicial"].length,1);assert.equal(repeated.trainingLog["Teste Inicial"].length,1);assert.equal(second.workoutHistory["Teste Inicial"].length,2);
});

test("Teste Avançado soma levantamento terra imediatamente, após recarga e em segunda execução legítima",()=>{
  const result=runTonnageFlow({key:"advanced",exerciseId:TEST_EXERCICIO_IDS.deadlift,definitionId:CONQUISTA_DEFINITION_IDS.deadlift,firstLoad:"60 kg",secondLoad:"70 kg"});
  assert.equal(result.first.entry.blocks[0].exercises[0].catalogExerciseId,TEST_EXERCICIO_IDS.deadlift);assert.equal(result.first.entry.blocks[0].exercises[0].load,"60 kg");assert.equal(result.immediate.currentLabel,"0,3 t");assert.equal(result.immediate.progressPercent,30);assert.equal(result.reloaded.currentLabel,"0,3 t");assert.equal(result.afterSecond.currentLabel,"0,65 t");assert.equal(result.afterSecond.progressPercent,65);assert.equal(result.second.workoutHistory[result.profile.name].length,2);assert.equal(result.second.trainingLog[result.profile.name].length,2);assert.equal(result.second.workoutHistory[result.profile.name].reduce((sum,item)=>sum+item.xpGranted,0),1800);assert.equal(result.firstAchievements.activation.sourceHistoryEntryId,result.first.entry.id);assert.equal(result.firstAchievements.diagnostics.some(item=>item.code==="load_invalid"),false);assert.equal(result.secondAchievements.diagnostics.some(item=>item.code==="load_invalid"),false);
});

test("Teste Avançado registra 1.000 kg por 5 repetições como 5.000 kg além do ciclo",()=>{
  const result=runTonnageFlow({key:"advanced",exerciseId:TEST_EXERCICIO_IDS.deadlift,definitionId:CONQUISTA_DEFINITION_IDS.deadlift,firstLoad:"1.000 kg",secondLoad:"1.000 kg"});
  assert.equal(result.immediate.currentLabel,"5 t");assert.equal(result.reloaded.currentLabel,"5 t");assert.equal(result.afterSecond.currentLabel,"10 t");assert.equal(result.afterThird.currentLabel,"15 t");assert.equal(result.third.applied,true);assert.equal(result.third.entry.blocks[0].exercises[0].load,"1.000 kg");
});

test("conclusão além do ciclo persiste histórico, XP, inventário e notificação automática",()=>{
  const profile=structuredClone(INITIAL_TEST_PERFIS.find(item=>item.id===TEST_PERFIL_IDS.advanced)),workout=structuredClone(INITIAL_TEST_TREINOS.find(item=>item.id===TEST_TREINO_IDS.advanced)),catalogo=catalogoWithFirstTreinoAtOne(),definition=catalogo.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts),plans=seedTestPlanosCiclo({},INITIAL_TEST_TREINOS),storage=memoryStorage();
  definition.milestones[0].value=3;definition.milestones[0].label="3";definition.milestones[0].presentationValue=3;
  let state={trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:plans};
  for(const [index,completedAt] of ["2026-08-29T10:00:00-03:00","2026-08-29T11:00:00-03:00"].entries()){
    const result=createConclusaoTreino(conclusaoInput({profile,workout,plan:state.cyclePlans[profile.name],...state,executionId:`${profile.id}-notification-${index+1}`,completedAt}));
    assert.equal(result.applied,true);commitConclusaoTreino(storage,result);processTestConclusaoConquista({storage,profile,completionResult:result,history:result.workoutHistory,catalog: catalogo,exerciseCatalog:INITIAL_TEST_EXERCICIOS});state=result;
  }
  const before=readAutomaticInventarioConquistas(storage,profile);initializeNotificacaoConquistaBaseline({storage,profile,inventory:before.inventory,specialDefinitions:[],specialGrants:[]});
  const third=createConclusaoTreino(conclusaoInput({profile,workout,plan:state.cyclePlans[profile.name],...state,executionId:`${profile.id}-notification-3`,completedAt:"2026-08-29T12:00:00-03:00"}));
  assert.equal(third.applied,true);commitConclusaoTreino(storage,third);processTestConclusaoConquista({storage,profile,completionResult:third,history:third.workoutHistory,catalog: catalogo,exerciseCatalog:INITIAL_TEST_EXERCICIOS});
  const after=readAutomaticInventarioConquistas(storage,profile),notificacoes=reconcileNotificacoesConquista({storage,profile,inventory:after.inventory,specialDefinitions:[],specialGrants:[]});
  assert.equal(third.workoutHistory[profile.name].length,3);assert.equal(third.trainingLog[profile.name].length,3);assert.equal(third.cyclePlans[profile.name].completed.length,3);assert.equal(third.workoutHistory[profile.name].reduce((total,item)=>total+item.xpGranted,0),2700);assert.equal(after.inventory.items.some(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts),true);assert.equal(notificacoes.pending.length,1);assert.equal(notificacoes.pending[0].source,"automatic");
});

test("Teste Inicial mantém o mesmo progresso por ID estável no Agachamento",()=>{
  const result=runTonnageFlow({key:"initial",exerciseId:TEST_EXERCICIO_IDS.squat,definitionId:CONQUISTA_DEFINITION_IDS.squat,firstLoad:"40 kg",secondLoad:"50 kg"});
  assert.equal(result.immediate.currentLabel,"0,2 t");assert.equal(result.immediate.progressPercent,20);assert.equal(result.reloaded.currentLabel,"0,2 t");assert.equal(result.afterSecond.currentLabel,"0,45 t");assert.equal(result.afterSecond.progressPercent,45);assert.equal(result.second.workoutHistory[result.profile.name].length,2);assert.equal(result.second.workoutHistory[result.profile.name].reduce((sum,item)=>sum+item.xpGranted,0),1800);
});

test("reavaliação não duplica inventário nem altera primeira data",()=>{
  const {storage,firstAchievements: firstConquistas,secondAchievements: secondConquistas}=runPerfil("advanced"),document=JSON.parse(storage.getItem(INVENTARIO_CONQUISTAS_STORAGE_KEY)),inventario=document.inventories.find(item=>item.practitionerId===TEST_PERFIL_IDS.advanced),treinoItems=inventario.items.filter(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts);
  assert.equal(firstConquistas.inventory.firstEarnedAt,"2026-08-29");assert.equal(secondConquistas.inventory.firstEarnedAt,"2026-08-29");assert.equal(treinoItems.length,1);assert.equal(new Set(inventario.items.map(item=>item.id)).size,inventario.items.length);
});

test("perfis controlados mantêm IDs, históricos e inventários isolados",()=>{
  const initial=runPerfil("initial"),advanced=runPerfil("advanced");
  assert.match(initial.first.id,/practitioner-test-initial-session-1/);assert.match(advanced.first.id,/practitioner-test-advanced-session-1/);assert.notEqual(initial.first.id,advanced.first.id);assert.equal(initial.second.workoutHistory["Teste Avançado"],undefined);assert.equal(advanced.second.workoutHistory["Teste Inicial"],undefined);
});

test("falha do adaptador de conquistas não desfaz histórico, XP ou ciclo",()=>{
  const profile=structuredClone(INITIAL_TEST_PERFIS[0]),workout=structuredClone(INITIAL_TEST_TREINOS[0]),plans=seedTestPlanosCiclo({},INITIAL_TEST_TREINOS),catalogo=catalogoWithFirstTreinoAtOne(),storage=memoryStorage(),result=createConclusaoTreino(conclusaoInput({profile,workout,plan:plans[profile.name],trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:plans,executionId:"failure-session",completedAt:"2026-08-29T15:00:00-03:00"}));
  commitConclusaoTreino(storage,result);storage.failKey=INVENTARIO_CONQUISTAS_STORAGE_KEY;const conquistas=processTestConclusaoConquista({storage,profile,completionResult:result,history:result.workoutHistory,catalog: catalogo,exerciseCatalog:INITIAL_TEST_EXERCICIOS});
  assert.equal(conquistas.processed,false);assert.equal(JSON.parse(storage.getItem("terra-historico-treinos"))[profile.name].length,1);assert.equal(JSON.parse(storage.getItem("terra-registro-frequencia"))[profile.name].length,1);assert.equal(JSON.parse(storage.getItem("terra-planos-ciclo"))[profile.name].completed.length,1);
});

test("perfil real continua impedido de ultrapassar o total canônico do ciclo",()=>{
  const profile={id:"real",name:"Real",isTestData:false},workout=structuredClone(INITIAL_TEST_TREINOS[0]),plan={...seedTestPlanosCiclo({},INITIAL_TEST_TREINOS)["Teste Inicial"],totalCycles:1,completed:[{workout:"A",workoutId:workout.id,date:"2026-08-29"}]},result=createConclusaoTreino(conclusaoInput({profile,workout,plan,trainingLog:{Real:[]},workoutHistory:{Real:[]},cyclePlans:{Real:plan},executionId:"real-session",completedAt:"2026-08-29T16:00:00-03:00"}));
  const guarded=createConclusaoTreino({...conclusaoInput({profile,workout,plan,trainingLog:{Real:[]},workoutHistory:{Real:[]},cyclePlans:{Real:plan},executionId:"real-session",completedAt:"2026-08-29T16:00:00-03:00"}),allowCompletedCycleRepeat:false});
  assert.equal(result.applied,false);assert.equal(result.reason,"cycle-complete");assert.equal(guarded.applied,false);assert.equal(guarded.reason,"cycle-complete");
});
test("conclusão com contagem esperada divergente do ciclo é recusada como treino desatualizado",()=>{
  const profile=structuredClone(INITIAL_TEST_PERFIS[0]),workout=structuredClone(INITIAL_TEST_TREINOS[0]),plans=seedTestPlanosCiclo({},INITIAL_TEST_TREINOS),state={trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:plans};
  const first=createConclusaoTreino(conclusaoInput({profile,workout,plan:plans[profile.name],...state,executionId:"stale-1",completedAt:"2026-08-29T10:00:00-03:00"}));assert.equal(first.applied,true);
  const next=(expectedCompletedCount,executionId)=>createConclusaoTreino({...conclusaoInput({profile,workout,plan:first.cyclePlans[profile.name],trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:first.cyclePlans,executionId,completedAt:"2026-08-29T11:00:00-03:00"}),expectedCompletedCount});
  for(const stale of [0,2]){const result=next(stale,`stale-${stale}`);assert.equal(result.applied,false);assert.equal(result.reason,"stale-workout");assert.strictEqual(result.workoutHistory,first.workoutHistory);assert.strictEqual(result.trainingLog,first.trainingLog);assert.strictEqual(result.cyclePlans,first.cyclePlans);}
  for(const accepted of [1,undefined,"1"])assert.equal(next(accepted,`ok-${String(accepted)}`).applied,true);
});

