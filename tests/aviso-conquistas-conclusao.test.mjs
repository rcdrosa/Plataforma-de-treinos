// M-20261230-01, item 2: quando a sessão que ativou as conquistas some do histórico, a conclusão
// não concede nada (falha fechada, decisão antiga e testada) — mas também não pode ficar muda.
import assert from "node:assert/strict";
import test from "node:test";
import { CONQUISTA_DEFINITION_IDS,INITIAL_CATALOGO_CONQUISTAS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { INVENTARIO_CONQUISTAS_STORAGE_KEY } from "../src/funcionalidades/gamificacao/inventario-conquistas.mjs";
import { REAL_ATIVACOES_CONQUISTA_STORAGE_KEY,processRealConclusaoConquista } from "../src/funcionalidades/gamificacao/persistencia-conquistas-reais.mjs";
import { buildGaleriaConquistasAlunos } from "../src/funcionalidades/gamificacao/galeria-conquistas.mjs";
import { avisoConquistasConclusao,MENSAGEM_ANCORA_CONQUISTAS_AUSENTE } from "../src/funcionalidades/gamificacao/aviso-conquistas-conclusao.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const real=()=>({id:"practitioner-real-new",name:"Perfil Real Novo",role:"practitioner",active:true,quarantined:false,isTestData:false,className:"Forjador",pin:"0000"});
const catalogoAtOne=()=>{const catalogo=structuredClone(INITIAL_CATALOGO_CONQUISTAS),definition=catalogo.definitions.find(item=>item.id===CONQUISTA_DEFINITION_IDS.completedWorkouts);definition.milestones[0].value=1;definition.milestones[0].label="1";definition.milestones[0].presentationValue=1;return catalogo;};
const entry=(id,date="2026-09-01")=>({id,studentId:"practitioner-real-new",studentName:"Perfil Real Novo",date,completedAt:`${date}T12:00:00-03:00`,workoutId:"workout-real-a",workoutName:"Treino A",workoutTier:"escudeiro",letter:"A",sequence:"A",cycleNumber:1,cyclePosition:0,prescriptionAssignedAt:date,xpGranted:200,blocks:[]});
const conclusao=registro=>({applied:true,id:registro.id,entry:registro,trainingLog:{"Perfil Real Novo":[registro.date]},workoutHistory:{"Perfil Real Novo":[registro]},cyclePlans:{}});
function memoryStorage(initial={}){const values=new Map(Object.entries(initial));return{values,writes:[],getItem(key){return values.get(key)??null;},setItem(key,value){this.writes.push([key,value]);values.set(key,value);},removeItem(key){values.delete(key);},value:key=>values.get(key)??null};}
const ownAccess=profile=>({role:"practitioner",authenticated:true,sessionPractitionerId:profile.id,targetPractitionerId:profile.id});
const concluir=(storage,profile,registros)=>processRealConclusaoConquista({storage,profile,access:ownAccess(profile),completionResult:conclusao(registros.at(-1)),history:{[profile.id]:registros},catalog:catalogoAtOne(),exerciseCatalog:[],now:()=>"2026-09-02T15:00:00.000Z"});

test("âncora ausente: a conclusão não concede nada, não mexe na ativação e devolve o aviso já usado na Galeria",()=>{
  const profile=real(),ativacao={schemaVersion:1,practitionerId:profile.id,activationCivilDate:"2026-09-01",activationWorkoutEntryId:"sumiu",createdAt:"2026-09-01T12:00:00.000Z"};
  const ativacaoRaw=JSON.stringify({schemaVersion:1,activations:[ativacao]}),storage=memoryStorage({[REAL_ATIVACOES_CONQUISTA_STORAGE_KEY]:ativacaoRaw});
  const resultado=concluir(storage,profile,[entry("nova","2026-09-02")]);
  assert.equal(resultado.processed,false);assert.equal(resultado.reason,"activation_anchor_missing");
  assert.equal(storage.value(INVENTARIO_CONQUISTAS_STORAGE_KEY),null,"nada concedido");
  assert.equal(storage.value(REAL_ATIVACOES_CONQUISTA_STORAGE_KEY),ativacaoRaw,"ativação gravada intacta (sem reancorar)");
  assert.equal(avisoConquistasConclusao(resultado),MENSAGEM_ANCORA_CONQUISTAS_AUSENTE,"a tela de conclusão não pode ficar muda");
  const galeria=buildGaleriaConquistasAlunos({profile,storage,history:{[profile.id]:[entry("nova","2026-09-02")]},getEvaluationDate:()=>"2026-09-02"});
  assert.equal(galeria.message,MENSAGEM_ANCORA_CONQUISTAS_AUSENTE,"o mesmo texto da Galeria, nada de texto novo");
});

test("caso saudável: âncora presente concede a conquista e não há aviso",()=>{
  const profile=real(),storage=memoryStorage(),anchor=entry("ancora");
  const resultado=concluir(storage,profile,[anchor]);
  assert.equal(resultado.processed,true);
  assert.equal(resultado.inventory.items.some(item=>item.definitionId===CONQUISTA_DEFINITION_IDS.completedWorkouts),true);
  assert.equal(avisoConquistasConclusao(resultado),null);
  assert.equal(avisoConquistasConclusao(concluir(storage,profile,[anchor,entry("seguinte","2026-09-02")])),null);
});

test("aviso é regra pura: outros motivos, nulo e lixo não geram aviso, e não toca no navegador",()=>{
  const armadilha=armarNavegador();
  try{
    for(const valor of [null,undefined,{},{processed:false,reason:"session_not_authorized"},{processed:false,reason:"not_applied"},"activation_anchor_missing",42,{reason:{}}])assert.equal(avisoConquistasConclusao(valor),null);
    assert.equal(avisoConquistasConclusao({processed:false,reason:"activation_anchor_missing"}),MENSAGEM_ANCORA_CONQUISTAS_AUSENTE);
  }finally{armadilha.desarmar();}
  assert.deepEqual(armadilha.acessos,[]);
});
