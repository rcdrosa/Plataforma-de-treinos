import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  FREE_TREINO_SELECTION_SCHEMA_VERSION,
  canChooseOwnTreino,
  prepareFreeTreinoSelection,
  projectCicloChronology,
  readFreeTreinoSelection,
  selectedOrRecommendedTreinoId,
  prescricaoTreinoSignature,
} from "../src/funcionalidades/treinos/selecao-treino-livre.mjs";
import { commitConclusaoTreino, createConclusaoTreino } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const profile={id:"practitioner-safe",name:"Perfil Seguro",isTestData:false};
const otherPerfil={id:"practitioner-other",name:"Outro Perfil",isTestData:false};
const access={role:"practitioner",authenticated:true,sessionPractitionerId:profile.id,targetPractitionerId:profile.id};
const treinos=Object.fromEntries(["a","b","c"].map((letra,index)=>[`workout-${letra}`,{id:`workout-${letra}`,name:`Treino ${letra.toUpperCase()}`,tier:"escudeiro",blocks:[{id:`block-${letra}`,name:"Bloco",rounds:1,exercises:[{id:`exercise-${letra}`,name:"Exercício",repetitions:"10",load:`${20+index} kg`}]}]}]));
const freshPlan=(extra={})=>({totalCycles:3,workoutIds:["workout-a","workout-b","workout-c"],completed:[],assignedAt:"2026-08-31",updatedAt:"prescription-abc",...extra});
const emptyState=plan=>({trainingLog:{[profile.name]:[]},workoutHistory:{[profile.name]:[]},cyclePlans:{[profile.name]:plan}});

function finish(plan,treinoId,state=emptyState(plan),executionId=`session-${plan.completed.length+1}`,completedAt=`2026-09-${String(plan.completed.length+1).padStart(2,"0")}T12:00:00-03:00`){
  return createConclusaoTreino({studentName:profile.name,practitionerId:profile.id,workout:structuredClone(treinos[treinoId]),workoutTier:"escudeiro",plan,letter:"D",sequence:"ABC",date:completedAt.slice(0,10),completedAt,blocks:structuredClone(treinos[treinoId].blocks),...state,executionId,prescriptionSignature:prescricaoTreinoSignature(profile.id,plan),expectedCompletedCount:plan.completed.length});
}

function choose(plan,treinoId){return prepareFreeTreinoSelection({access,profile,plan,workoutId: treinoId});}
const letras=projection=>projection.items.map(item=>item.letter);

test("projeção inicial recomenda A, B, C sem alterar a prescrição",()=>{
  const plan=freshPlan(),before=structuredClone(plan),projection=projectCicloChronology({profile,plan});
  assert.deepEqual(letras(projection).slice(0,6),["A","B","C","A","B","C"]);assert.equal(projection.nextWorkoutId,"workout-a");assert.deepEqual(plan,before);
});

test("conclusão normal A, B, C segue a ordem estável dos workoutIds",()=>{
  let plan=freshPlan(),state=emptyState(plan);for(const id of ["workout-a","workout-b","workout-c"]){const result=finish(plan,id,state);assert.equal(result.applied,true);plan=result.cyclePlans[profile.name];state={trainingLog:result.trainingLog,workoutHistory:result.workoutHistory,cyclePlans:result.cyclePlans};}
  assert.deepEqual(plan.completed.map(item=>item.workout),["A","B","C"]);assert.equal(selectedOrRecommendedTreinoId(profile,plan),"workout-a");
});

test("A escolhido depois de A corre para a segunda posição e futuros viram B, C, A, B",()=>{
  const first=finish(freshPlan(),"workout-a"),selected=choose(first.cyclePlans[profile.name],"workout-a");assert.equal(selected.applied,true);
  const second=finish(selected.plan,"workout-a",{trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:{[profile.name]:selected.plan}},"session-2","2026-09-03T12:00:00-03:00");
  const projection=projectCicloChronology({profile,plan:second.cyclePlans[profile.name],history:second.workoutHistory[profile.name]});
  assert.deepEqual(letras(projection).slice(0,6),["A","A","B","C","A","B"]);assert.deepEqual(projection.items.slice(0,2).map(item=>item.kind),["completed","completed"]);assert.equal(projection.items.findIndex(item=>item.kind==="future"),2);
});

test("B ou C podem ser escolhidos fora da ordem e substituem a escolha sem confirmação",()=>{
  const b=choose(freshPlan(),"workout-b"),c=choose(b.plan,"workout-c");assert.equal(b.applied,true);assert.equal(c.applied,true);assert.equal(readFreeTreinoSelection(profile,c.plan).selection.workoutId,"workout-c");assert.equal(projectCicloChronology({profile,plan:c.plan}).items[0].letter,"C");
});

test("qualquer combinação é aceita até o total, inclusive somente A, sem cota por workoutId",()=>{
  let plan=freshPlan(),state=emptyState(plan);for(let index=0;index<9;index++){if(selectedOrRecommendedTreinoId(profile,plan)!=="workout-a")plan=choose(plan,"workout-a").plan;const result=finish(plan,"workout-a",state,`only-a-${index}`);assert.equal(result.applied,true);plan=result.cyclePlans[profile.name];state={trainingLog:result.trainingLog,workoutHistory:result.workoutHistory,cyclePlans:result.cyclePlans};}
  const blocked=finish(plan,"workout-a",state,"only-a-overflow");assert.equal(plan.completed.length,9);assert.equal(blocked.applied,false);assert.equal(blocked.reason,"cycle-complete");
});

test("escolha persiste na serialização, troca de aba e abandono não criam progresso",()=>{
  const selected=choose(freshPlan(),"workout-c"),reloaded=JSON.parse(JSON.stringify(selected.plan));assert.equal(readFreeTreinoSelection(profile,reloaded).selection.workoutId,"workout-c");assert.deepEqual(reloaded.completed,[]);assert.equal("xpGranted" in reloaded,false);
});

test("seleção é limpa no resultado somente após conclusão válida",()=>{
  const selected=choose(freshPlan(),"workout-b"),result=finish(selected.plan,"workout-b");assert.equal(result.applied,true);assert.equal(result.cyclePlans[profile.name].nextWorkoutSelection,undefined);assert.equal(readFreeTreinoSelection(profile,selected.plan).state,"active");
});

test("falha do commit restaura dados e preserva a seleção anterior",()=>{
  const selected=choose(freshPlan(),"workout-b"),initial={"terra-registro-frequencia":JSON.stringify({[profile.name]:[]}),"terra-historico-treinos":JSON.stringify({[profile.name]:[]}),"terra-planos-ciclo":JSON.stringify({[profile.name]:selected.plan})},values=new Map(Object.entries(initial));
  const storage={getItem:key=>values.get(key)??null,setItem(key,value){if(key==="terra-historico-treinos")throw new Error("failure");values.set(key,value)},removeItem:key=>values.delete(key)};const result=finish(selected.plan,"workout-b");assert.throws(()=>commitConclusaoTreino(storage,result));assert.deepEqual(JSON.parse(storage.getItem("terra-registro-frequencia")),{[profile.name]:[]});assert.equal(JSON.parse(storage.getItem("terra-planos-ciclo"))[profile.name].nextWorkoutSelection.workoutId,"workout-b");assert.equal(storage.getItem("terra-pendente-conclusao-treino-v1"),null);
});

test("sessões repetidas usam IDs, históricos, cargas e XP independentes; reentrada é idempotente",()=>{
  const first=finish(freshPlan(),"workout-a",undefined,"unique-1"),selected=choose(first.cyclePlans[profile.name],"workout-a"),state={trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:{[profile.name]:selected.plan}},second=finish(selected.plan,"workout-a",state,"unique-2","2026-09-03T12:00:00-03:00"),duplicate=finish(freshPlan(),"workout-a",{trainingLog:first.trainingLog,workoutHistory:first.workoutHistory,cyclePlans:first.cyclePlans},"unique-1");
  const entries=second.workoutHistory[profile.name];assert.equal(entries.length,2);assert.notEqual(entries[0].id,entries[1].id);assert.equal(entries.reduce((sum,item)=>sum+item.xpGranted,0),1800);assert.notEqual(entries[0].blocks[0].exercises[0].load,undefined);assert.equal(duplicate.applied,false);
});

test("cartões concluídos mantêm cada historyEntryId e ordenam por conclusão real com desempate estável",()=>{
  const plan=freshPlan({completed:[{workout:"A",workoutId:"workout-a",date:"2026-09-03",historyEntryId:"history-late"},{workout:"A",workoutId:"workout-a",date:"2026-09-01",historyEntryId:"history-early"}]}),history=[{id:"history-late",workoutId:"workout-a",date:"2026-09-03",completedAt:"2026-09-03T10:00:00-03:00"},{id:"history-early",workoutId:"workout-a",date:"2026-09-01",completedAt:"2026-09-01T10:00:00-03:00"}],projection=projectCicloChronology({profile,plan,history});assert.deepEqual(projection.items.slice(0,2).map(item=>item.historyEntryId),["history-early","history-late"]);
});

test("workoutId fora da prescrição, nome parecido e letra forjada são bloqueados",()=>{
  const outside=choose(freshPlan(),"Treino A"),forged=finish(freshPlan(),"workout-b");assert.equal(outside.reason,"workout-not-prescribed");assert.equal(forged.applied,false);assert.equal(forged.reason,"stale-workout");
});

test("nova prescrição e perfil diferente invalidam seleção antiga sem escrever",()=>{
  const selected=choose(freshPlan(),"workout-c"),replacement={...selected.plan,workoutIds:["workout-a","workout-b"],updatedAt:"replacement"};assert.equal(readFreeTreinoSelection(profile,replacement).state,"invalid");assert.equal(readFreeTreinoSelection(otherPerfil,selected.plan).state,"invalid");assert.equal(selected.plan.nextWorkoutSelection.workoutId,"workout-c");
});

test("versão futura é preservada e não pode ser sobrescrita",()=>{
  const future={schemaVersion:FREE_TREINO_SELECTION_SCHEMA_VERSION+1,practitionerId:profile.id,prescriptionSignature:"future",workoutId:"workout-a",extra:"preserve"},plan=freshPlan({nextWorkoutSelection:future}),result=choose(plan,"workout-b");assert.equal(readFreeTreinoSelection(profile,plan).state,"future");assert.equal(result.reason,"future-version");assert.deepEqual(plan.nextWorkoutSelection,future);
});

test("somente o próprio praticante autenticado pode escolher",()=>{
  assert.equal(canChooseOwnTreino(access),true);for(const denied of [{...access,role:"guild-master"},{...access,role:"counselor"},{...access,authenticated:false},{...access,sessionPractitionerId:otherPerfil.id},{...access,targetPractitionerId:otherPerfil.id}])assert.equal(canChooseOwnTreino(denied),false);assert.equal(prepareFreeTreinoSelection({access:{...access,role:"guild-master"},profile,plan:freshPlan(),workoutId:"workout-a"}).reason,"access-denied");
});

test("prescrição permanece imutável e abertura da projeção não produz escrita",()=>{
  const plan=freshPlan(),before=JSON.stringify(plan);projectCicloChronology({profile,plan,history:[]});assert.equal(JSON.stringify(plan),before);assert.deepEqual(plan.workoutIds,["workout-a","workout-b","workout-c"]);assert.equal(plan.totalCycles,3);
});

test("integração visual é acessível, responsiva, sem modal e isolada das conquistas",async()=>{
  const page=await readAppSource(),css=await readFile(new URL("../src/app/globals.css",import.meta.url),"utf8"),domain=await readFile(new URL("../src/funcionalidades/treinos/selecao-treino-livre.mjs",import.meta.url),"utf8");assert.match(page,/chooseProjectedTreino\(item\.workoutId\)/);assert.match(page,/aria-current=\{item\.selected\?"step":undefined\}/);assert.match(page,/setAbaPerfil\("training"\)/);assert.doesNotMatch(page,/Confirmar escolha|pendingWorkoutSelection/);assert.match(css,/cycle-future:focus-visible|cycle-row button:focus-visible/);assert.match(css,/@media\(max-width:650px\)/);assert.doesNotMatch(domain,/achievement|notification\b|toast|Supabase|indexedDB|\bXP\b|ranking/i);
});

test("integração conclui antes de avaliar conquistas e seleção livre permanece isolada",async()=>{
  const page=await readAppSource(),commit=page.indexOf("commitConclusaoTreino(appStorage, result, nextHistoricoCargas)"),controlled=page.indexOf("processTestConclusaoConquista({",commit),real=page.indexOf("processRealConclusaoConquista({",commit);assert.ok(commit>=0&&controlled>commit&&real>commit);assert.match(page,/isEligiblePerfilConquista\(perfilGaleriaConquista\)/);assert.doesNotMatch(await readFile(new URL("../src/funcionalidades/treinos/selecao-treino-livre.mjs",import.meta.url),"utf8"),/special-achievement|achievement-inventory|evaluatorActivationDate/);
});
