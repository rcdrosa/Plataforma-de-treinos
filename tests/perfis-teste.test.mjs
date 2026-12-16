import assert from "node:assert/strict";
import test from "node:test";
import { TEST_EXERCICIO_IDS } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { mensalAlunoRanking } from "../src/funcionalidades/acompanhamento/frequencia-mensal.mjs";
import {
  INITIAL_TEST_PERFIS,
  INITIAL_TEST_TREINOS,
  TEST_PERFIL_IDS,
  TEST_TREINO_IDS,
  realMetricPerfis,
  seedTestPlanosCiclo,
  seedTestPerfis,
  seedTestTreinos,
} from "../src/funcionalidades/gamificacao/cenarios-teste.mjs";
import { reconcileXpRecompensasFromBaseline } from "../src/funcionalidades/gamificacao/recompensas-xp.mjs";

test("cria exatamente os dois perfis de teste com IDs estáveis",()=>{assert.deepEqual(INITIAL_TEST_PERFIS.map(item=>[item.id,item.name]),[[TEST_PERFIL_IDS.initial,"Teste Inicial"],[TEST_PERFIL_IDS.advanced,"Teste Avançado"]])});
test("A1: perfis de teste não guardam data de nascimento",()=>{for(const item of [...INITIAL_TEST_PERFIS,...seedTestPerfis([])])assert.equal(Object.hasOwn(item,"birthDate"),false,item.id)});
test("perfis possuem marcação interna explícita e fluxo normal ativo",()=>assert.equal(INITIAL_TEST_PERFIS.every(item=>item.isTestData===true&&item.active&&!item.quarantined&&item.pin==="0000"),true));
test("preparação de perfis é idempotente e não duplica na hidratação",()=>{const first=seedTestPerfis([]);const second=seedTestPerfis(first);assert.equal(first.length,2);assert.strictEqual(second,first)});
test("perfil existente preserva dados acrescentados posteriormente",()=>{const changed={...INITIAL_TEST_PERFIS[0],level:8,pin:"1234",custom:"preservado"};const result=seedTestPerfis([changed]);assert.strictEqual(result[0],changed);assert.equal(result[0].custom,"preservado")});
test("perfil deliberadamente em quarentena não é ressuscitado",()=>{const archived={...INITIAL_TEST_PERFIS[0],active:false,quarantined:true};const result=seedTestPerfis([archived]);assert.strictEqual(result[0],archived);assert.equal(result.filter(item=>item.id===archived.id).length,1)});
test("ranking exclui perfis de teste pela marcação e preserva perfis reais",()=>{const perfis=[{id:"real",name:"Real",role:"practitioner",active:true,quarantined:false},{...INITIAL_TEST_PERFIS[0],role:"practitioner"}];const done=date=>({id:`h-${date}`,date,completedAt:`${date}T10:00:00.000Z`,workoutId:"w1",workoutName:"Treino A"});const ranking=mensalAlunoRanking(perfis,{real:[done("2026-08-01")],[TEST_PERFIL_IDS.initial]:[done("2026-08-01"),done("2026-08-02")]},new Date(2026,7,25));assert.deepEqual(ranking.map(item=>item.name),["Real"])});
test("população central de métricas mantém somente dados reais sem alterar a origem",()=>{const real={name:"Real"},testPerfil={name:"Teste",isTestData:true};const source=[real,testPerfil];assert.deepEqual(realMetricPerfis(source),[real]);assert.equal(source.length,2)});
test("cria exatamente os dois treinos controlados com IDs estáveis",()=>assert.deepEqual(INITIAL_TEST_TREINOS.map(item=>[item.id,item.name]),[[TEST_TREINO_IDS.initial,"Teste — Evolução Inicial"],[TEST_TREINO_IDS.advanced,"Teste — Evolução Avançada"]]));
test("treino inicial possui composição exata por IDs oficiais",()=>assert.deepEqual(INITIAL_TEST_TREINOS[0].blocks[0].exercises.map(item=>item.catalogExerciseId),[TEST_EXERCICIO_IDS.squat,TEST_EXERCICIO_IDS.swing,TEST_EXERCICIO_IDS.pullUp,TEST_EXERCICIO_IDS.support,TEST_EXERCICIO_IDS.abdominal]));
test("treino avançado possui composição exata por IDs oficiais",()=>assert.deepEqual(INITIAL_TEST_TREINOS[1].blocks[0].exercises.map(item=>item.catalogExerciseId),[TEST_EXERCICIO_IDS.deadlift,TEST_EXERCICIO_IDS.farmerWalk,TEST_EXERCICIO_IDS.pullUp,TEST_EXERCICIO_IDS.support,TEST_EXERCICIO_IDS.abdominal,TEST_EXERCICIO_IDS.isometricAbdominal]));
test("prescrições são exatas e respeitam repetição, distância e tempo",()=>{const exercicios=INITIAL_TEST_TREINOS.flatMap(workout=>workout.blocks.flatMap(bloco=>bloco.exercises));assert.equal(exercicios.every(item=>item.prescriptionMode==="exact"&&item.exactValue>0),true);assert.equal(exercicios.find(item=>item.catalogExerciseId===TEST_EXERCICIO_IDS.farmerWalk).prescriptionUnit,"m");assert.equal(exercicios.find(item=>item.catalogExerciseId===TEST_EXERCICIO_IDS.isometricAbdominal).prescriptionUnit,"s");assert.equal(exercicios.filter(item=>![TEST_EXERCICIO_IDS.farmerWalk,TEST_EXERCICIO_IDS.isometricAbdominal].includes(item.catalogExerciseId)).every(item=>item.prescriptionUnit==="rep"),true)});
test("treinos não possuem cargas fictícias",()=>assert.equal(/defaultLoad|prescribedLoad|weight|carga|"load"/.test(JSON.stringify(INITIAL_TEST_TREINOS)),false));
test("preparação de treinos é idempotente e respeita quarentena",()=>{const first=seedTestTreinos([]);assert.strictEqual(seedTestTreinos(first),first);const archived=[{workout:INITIAL_TEST_TREINOS[0],archivedAt:"now"}];const active=seedTestTreinos([],archived);assert.equal(active.some(item=>item.id===TEST_TREINO_IDS.initial),false);assert.equal(active.some(item=>item.id===TEST_TREINO_IDS.advanced),true)});
test("treino real e alterações posteriores permanecem intactos",()=>{const real={id:"real",name:"Real",blocks:[],custom:true};const changed={...INITIAL_TEST_TREINOS[0],custom:"preservado"};const result=seedTestTreinos([real,changed]);assert.strictEqual(result[0],real);assert.strictEqual(result[1],changed)});
test("planos vinculam cada perfil ao treino correspondente sem progresso fictício",()=>{const plans=seedTestPlanosCiclo({},INITIAL_TEST_TREINOS);assert.deepEqual(plans[TEST_PERFIL_IDS.initial].workoutIds,[TEST_TREINO_IDS.initial]);assert.deepEqual(plans[TEST_PERFIL_IDS.advanced].workoutIds,[TEST_TREINO_IDS.advanced]);assert.deepEqual(plans[TEST_PERFIL_IDS.initial].completed,[]);assert.equal("xp" in plans[TEST_PERFIL_IDS.initial],false);assert.equal("achievements" in plans[TEST_PERFIL_IDS.initial],false);assert.equal("kudos" in plans[TEST_PERFIL_IDS.initial],false)});
test("hidratação de planos é idempotente e preserva execução posterior",()=>{const existing={totalCycles:2,workoutIds:[TEST_TREINO_IDS.initial],completed:[{workout:"A"}],assignedAt:"later"};const first=seedTestPlanosCiclo({[TEST_PERFIL_IDS.initial]:existing},INITIAL_TEST_TREINOS);const second=seedTestPlanosCiclo(first,INITIAL_TEST_TREINOS);assert.strictEqual(first[TEST_PERFIL_IDS.initial],existing);assert.strictEqual(second,first)});
test("cenário não cria histórico, XP, kudos ou conquistas",()=>{const serialized=JSON.stringify({profiles:INITIAL_TEST_PERFIS,workouts:INITIAL_TEST_TREINOS,plans:seedTestPlanosCiclo({},INITIAL_TEST_TREINOS)});assert.doesNotMatch(serialized,/xpGranted|achievementId|kudos|workoutHistory|trainingLog/)});
test("perfil de teste semeado recebe o XP de uma conquista especial",()=>{
  const values=new Map([["terra-alunos",JSON.stringify(seedTestPerfis([]))]]),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)},profile={...INITIAL_TEST_PERFIS[0],role:"practitioner"};
  const result=reconcileXpRecompensasFromBaseline({storage,profile,baselineSources:{special:[]},sources:{special:[{achievementId:"special-achievement:evento",status:"active",practitionerId:profile.id}]}});
  assert.equal(result.reason,undefined);assert.equal(result.credited,3000);
});

test("perfis de teste semeados já nascem como praticantes",()=>{
  for(const perfil of seedTestPerfis([]))assert.equal(perfil.role,"practitioner",perfil.name);
  for(const perfil of INITIAL_TEST_PERFIS)assert.equal(perfil.role,"practitioner",perfil.name);
});
test("perfil de teste já salvo sem role ganha role sem perder campos, e o semeio continua idempotente",()=>{
  const antigo={id:"practitioner-test-initial",name:"Teste Inicial",level:3,pin:"1234",isTestData:true,extra:"mantido"};
  const [corrigido]=seedTestPerfis([antigo]);
  assert.equal(corrigido.role,"practitioner");assert.equal(corrigido.pin,"1234");assert.equal(corrigido.level,3);assert.equal(corrigido.extra,"mantido");
  const segundo=seedTestPerfis(seedTestPerfis([antigo]));
  assert.deepEqual(seedTestPerfis(segundo),segundo);
  const completo=[{id:"x",name:"Ana",role:"practitioner"}];
  assert.strictEqual(seedTestPerfis(completo.concat(INITIAL_TEST_PERFIS.map(p=>structuredClone(p)))).length,3);
});
