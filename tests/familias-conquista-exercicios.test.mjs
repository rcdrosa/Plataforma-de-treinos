import assert from "node:assert/strict";
import test from "node:test";
import { familiaConquistaSelectionSummary, exercicioListBadges } from "../src/funcionalidades/exercicios/selos-lista-exercicios.mjs";
import {
  FAMILIA_CONQUISTA_IDS,
  CATALOGO_EXERCICIOS_KEY,
  QUARENTENA_EXERCICIOS_KEY,
  INITIAL_TEST_EXERCICIOS,
  commitCatalogoExerciciosTransfer,
  duplicateExercicioCatalogo,
  filterExerciciosCatalogo,
  hydrateAndSeedCatalogoExercicios,
  initialExercicioFilterOptions,
  mutateFilterOption,
  normalizeExercicioCatalogo,
  normalizeExercicioFilterOptions,
  persistCatalogoExercicios,
  exercicioQuarentena,
  restoreExercicio,
  seedInitialTestExercicios,
} from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";

const exercicio = overrides => normalizeExercicioCatalogo({ id:"exercise-real", name:"Exercício real", laterality:"bilateral", measureType:"repetitions", ...overrides });
const memoryStorage = entries => { const data=new Map(entries); return { getItem:key=>data.has(key)?data.get(key):null, setItem:(key,value)=>data.set(key,String(value)), removeItem:key=>data.delete(key) }; };

test("normalização retrocompatível assume exercício real sem família",()=>{const result=normalizeExercicioCatalogo({id:"legacy",name:"Legado"});assert.deepEqual(result.achievementFamilyIds,[]);assert.equal(result.isTestData,false)});
test("normalização compatibiliza achievementFamilyId singular legado por ID técnico",()=>{const result=normalizeExercicioCatalogo({id:"real-deadlift",name:"Nome editável",achievementFamilyId:FAMILIA_CONQUISTA_IDS.deadlift});assert.deepEqual(result.achievementFamilyIds,[FAMILIA_CONQUISTA_IDS.deadlift])});
test("exercício pode ficar sem família",()=>assert.deepEqual(exercicio({}).achievementFamilyIds,[]));
test("exercício aceita uma família por ID",()=>assert.deepEqual(exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat]}).achievementFamilyIds,[FAMILIA_CONQUISTA_IDS.squat]));
test("exercício aceita várias famílias e elimina IDs repetidos",()=>assert.deepEqual(exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat,FAMILIA_CONQUISTA_IDS.abdominals,FAMILIA_CONQUISTA_IDS.squat]}).achievementFamilyIds,[FAMILIA_CONQUISTA_IDS.squat,FAMILIA_CONQUISTA_IDS.abdominals]));
test("famílias iniciais possuem IDs estáveis",()=>assert.equal(FAMILIA_CONQUISTA_IDS.farmerWalk,"achievementFamily-caminhada-do-fazendeiro"));
test("opções de família sobrevivem à normalização persistida",()=>{const options=normalizeExercicioFilterOptions(initialExercicioFilterOptions());assert.equal(options.achievementFamily.length,7);assert.equal(options.achievementFamily.find(item=>item.id===FAMILIA_CONQUISTA_IDS.deadlift).label,"Levantamento terra")});
test("renomear família preserva seu ID e vínculo",()=>{const linked=exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.swing]});const result=mutateFilterOption(initialExercicioFilterOptions(),"achievementFamily","rename",{id:FAMILIA_CONQUISTA_IDS.swing,label:"Balanço"},[linked],[]);assert.equal(result.options.achievementFamily.find(item=>item.id===FAMILIA_CONQUISTA_IDS.swing).label,"Balanço");assert.deepEqual(linked.achievementFamilyIds,[FAMILIA_CONQUISTA_IDS.swing])});
test("criação e edição preservam famílias e marcação de teste",()=>{const created=normalizeExercicioCatalogo({id:"created",name:"Criado",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.supports],isTestData:true});const edited=normalizeExercicioCatalogo({...created,name:"Editado",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.supports,FAMILIA_CONQUISTA_IDS.abdominals]});assert.equal(edited.name,"Editado");assert.equal(edited.isTestData,true);assert.equal(edited.achievementFamilyIds.length,2)});
test("duplicação preserva famílias e marcação de teste",()=>{const source=exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.pullUp],isTestData:true});const copy=duplicateExercicioCatalogo([source],source,()=>"copy");assert.deepEqual(copy.achievementFamilyIds,source.achievementFamilyIds);assert.equal(copy.isTestData,true)});
test("quarentena e restauração preservam famílias e marcação",()=>{const source=exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.deadlift],isTestData:true});const archived=exercicioQuarentena([source],[],source.id,"now");const restored=restoreExercicio([],archived.quarantine,source.id).active[0];assert.deepEqual(restored.achievementFamilyIds,source.achievementFamilyIds);assert.equal(restored.isTestData,true)});
test("arquivar família em uso mantém opção reconhecida",()=>{const result=mutateFilterOption(initialExercicioFilterOptions(),"achievementFamily","archive",{id:FAMILIA_CONQUISTA_IDS.squat});assert.equal(result.options.achievementFamily.find(item=>item.id===FAMILIA_CONQUISTA_IDS.squat).archived,true)});
test("exclusão definitiva de família em uso é bloqueada",()=>{const linked=exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat]});assert.equal(mutateFilterOption(initialExercicioFilterOptions(),"achievementFamily","delete",{id:FAMILIA_CONQUISTA_IDS.squat},[linked],[]).reason,"in-use")});
test("família usada em exercício na quarentena também bloqueia exclusão",()=>{const linked=exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat]});assert.equal(mutateFilterOption(initialExercicioFilterOptions(),"achievementFamily","delete",{id:FAMILIA_CONQUISTA_IDS.squat},[],[{exercise:linked}]).reason,"in-use")});
test("filtro por família encontra qualquer vínculo selecionado",()=>{const squat=exercicio({id:"squat",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat]});const mixed=exercicio({id:"mixed",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat,FAMILIA_CONQUISTA_IDS.abdominals]});assert.deepEqual(filterExerciciosCatalogo([squat,mixed,exercicio({id:"none"})],{achievementFamily:[FAMILIA_CONQUISTA_IDS.abdominals]}).map(item=>item.id),["mixed"])});
test("marcação de dado de teste exige booleano true explícito",()=>{assert.equal(normalizeExercicioCatalogo({name:"A",isTestData:true}).isTestData,true);assert.equal(normalizeExercicioCatalogo({name:"B",isTestData:"true"}).isTestData,false)});
test("seed contém exatamente os oito exercícios solicitados",()=>assert.deepEqual(INITIAL_TEST_EXERCICIOS.map(item=>item.name),["Teste de agachamento","Teste de levantamento terra","Teste de swing","Teste de caminhada do fazendeiro","Teste de barra fixa","Teste de apoio","Teste de abdominal","Teste de abdominal isométrico"]));
test("todos os exercícios iniciais têm ID único, família e marcação de teste",()=>{assert.equal(new Set(INITIAL_TEST_EXERCICIOS.map(item=>item.id)).size,8);assert.equal(INITIAL_TEST_EXERCICIOS.every(item=>item.isTestData&&item.achievementFamilyIds.length===1),true)});
test("medidas especiais do seed são distância e tempo",()=>{assert.equal(INITIAL_TEST_EXERCICIOS.find(item=>item.id.endsWith("farmer-walk")).measureType,"distance");assert.equal(INITIAL_TEST_EXERCICIOS.find(item=>item.id.endsWith("isometric-abdominal")).measureType,"time")});
test("seed é idempotente e não duplica em recargas",()=>{const first=seedInitialTestExercicios([]);const second=seedInitialTestExercicios(first);assert.equal(first.length,8);assert.strictEqual(second,first)});
test("seed não recria exercício que está na quarentena",()=>{const archived=INITIAL_TEST_EXERCICIOS[0];const seeded=seedInitialTestExercicios([], [archived]);assert.equal(seeded.length,7);assert.equal(seeded.some(item=>item.id===archived.id),false)});
test("seed respeita nome único preexistente sem alterar exercício real",()=>{const existing=exercicio({id:"custom",name:"Teste de swing",isTestData:false});const seeded=seedInitialTestExercicios([existing]);assert.equal(seeded.filter(item=>item.name==="Teste de swing").length,1);assert.strictEqual(seeded[0],existing)});
test("criar, persistir e hidratar mantém exercício ativo com família e dado de teste",()=>{const storage=memoryStorage();const created=exercicio({id:"created",name:"Criado manualmente",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.squat],isTestData:true});persistCatalogoExercicios(storage,[created]);const reloaded=hydrateAndSeedCatalogoExercicios(storage,[]).active.find(item=>item.id===created.id);assert.deepEqual(reloaded.achievementFamilyIds,[FAMILIA_CONQUISTA_IDS.squat]);assert.equal(reloaded.isTestData,true)});
test("hidratação semeia sem sobrescrever exercícios criados",()=>{const storage=memoryStorage();const created=exercicio({id:"created",name:"Criado manualmente"});persistCatalogoExercicios(storage,[created]);const result=hydrateAndSeedCatalogoExercicios(storage,[]);assert.equal(result.active.some(item=>item.id===created.id),true);assert.equal(result.active.length,9)});
test("quarentenar, recarregar e restaurar preserva as duas coleções",()=>{const storage=memoryStorage();const created=exercicio({id:"created",name:"Criado manualmente",achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.deadlift],isTestData:true});const archived=exercicioQuarentena([created],[],created.id,"now");commitCatalogoExerciciosTransfer(storage,archived.active,archived.quarantine);let reloaded=hydrateAndSeedCatalogoExercicios(storage,[]);assert.equal(reloaded.quarantine.some(entry=>entry.exercise.id===created.id),true);assert.equal(reloaded.active.some(item=>item.id===created.id),false);const restored=restoreExercicio(reloaded.active,reloaded.quarantine,created.id);commitCatalogoExerciciosTransfer(storage,restored.active,restored.quarantine);reloaded=hydrateAndSeedCatalogoExercicios(storage,[]);const active=reloaded.active.find(item=>item.id===created.id);assert.ok(active);assert.deepEqual(active.achievementFamilyIds,[FAMILIA_CONQUISTA_IDS.deadlift]);assert.equal(active.isTestData,true);assert.equal(reloaded.quarantine.some(entry=>entry.exercise.id===created.id),false)});
test("restauração remove definitivamente o item da chave de quarentena",()=>{const storage=memoryStorage();const created=exercicio({id:"created",name:"Criado manualmente"});commitCatalogoExerciciosTransfer(storage,[],[{exercise:created,archivedAt:"now"}]);const restored=restoreExercicio([],hydrateAndSeedCatalogoExercicios(storage,[]).quarantine,created.id);commitCatalogoExerciciosTransfer(storage,restored.active,restored.quarantine);assert.equal(JSON.parse(storage.getItem(QUARENTENA_EXERCICIOS_KEY)).length,0);assert.equal(JSON.parse(storage.getItem(CATALOGO_EXERCICIOS_KEY)).some(item=>item.id===created.id),true)});
test("seed não sobrescreve catálogo após restauração",()=>{const storage=memoryStorage();const restored=exercicio({id:"restored",name:"Restaurado"});commitCatalogoExerciciosTransfer(storage,[restored],[]);const first=hydrateAndSeedCatalogoExercicios(storage,[]);const second=hydrateAndSeedCatalogoExercicios(storage,[]);assert.equal(second.active.some(item=>item.id===restored.id),true);assert.equal(second.active.length,first.active.length)});

test("etiquetas omitem família ausente e preservam TESTE independente",()=>{
  const options=initialExercicioFilterOptions().achievementFamily;
  assert.deepEqual(exercicioListBadges(exercicio({achievementFamilyIds:[],isTestData:false}),options),{showTest:false,families:[]});
  assert.deepEqual(exercicioListBadges(exercicio({achievementFamilyIds:[],isTestData:true}),options),{showTest:true,families:[]});
});
test("etiquetas mostram nomes oficiais completos na ordem associada",()=>{
  const options=initialExercicioFilterOptions().achievementFamily;
  const single=exercicioListBadges(exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.deadlift]}),options);
  assert.deepEqual(single.families,[{id:FAMILIA_CONQUISTA_IDS.deadlift,label:"Levantamento terra"}]);
  const multiple=exercicioListBadges(exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.abdominals,FAMILIA_CONQUISTA_IDS.deadlift,FAMILIA_CONQUISTA_IDS.abdominals]}),options);
  assert.deepEqual(multiple.families.map(item=>item.label),["Abdominais","Levantamento terra"]);
  assert.equal(multiple.showTest,false);
});
test("TESTE e famílias coexistem sem acoplamento e sem mutar dados",()=>{
  const options=initialExercicioFilterOptions().achievementFamily;
  const original=exercicio({achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.abdominals],isTestData:true});
  const before=structuredClone(original);
  assert.deepEqual(exercicioListBadges(original,options),{showTest:true,families:[{id:FAMILIA_CONQUISTA_IDS.abdominals,label:"Abdominais"}]});
  assert.deepEqual(exercicioListBadges({...original,isTestData:false},options).families,exercicioListBadges(original,options).families);
  assert.equal(exercicioListBadges({...original,achievementFamilyIds:[]},options).showTest,true);
  assert.equal(exercicioListBadges({...original,isTestData:false,achievementFamilyIds:[FAMILIA_CONQUISTA_IDS.abdominals]},options).showTest,false);
  assert.deepEqual(original,before);
});
test("etiquetas respeitam opção arquivada e ignoram ID sem nome oficial",()=>{
  const options=initialExercicioFilterOptions().achievementFamily.map(option=>option.id===FAMILIA_CONQUISTA_IDS.deadlift?{...option,archived:true}:option);
  const badges=exercicioListBadges(exercicio({achievementFamilyIds:["missing",FAMILIA_CONQUISTA_IDS.deadlift]}),options);
  assert.deepEqual(badges.families,[{id:FAMILIA_CONQUISTA_IDS.deadlift,label:"Levantamento terra"}]);
});

test("resumo de Família de conquista cobre zero, uma e várias seleções",()=>{
  assert.equal(familiaConquistaSelectionSummary([]),"Família de conquista");
  assert.equal(familiaConquistaSelectionSummary([FAMILIA_CONQUISTA_IDS.squat]),"Família de conquista — 1 selecionada");
  assert.equal(familiaConquistaSelectionSummary([FAMILIA_CONQUISTA_IDS.squat,FAMILIA_CONQUISTA_IDS.abdominals]),"Família de conquista — 2 selecionadas");
});
