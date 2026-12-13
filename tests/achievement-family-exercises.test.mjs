import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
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
import {readAppSource} from "./helpers/app-source.mjs";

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
test("Biblioteca expõe famílias, filtro múltiplo e identificação TESTE",async()=>{const page=await readAppSource();assert.match(page,/Família de conquista/);assert.match(page,/exercicioFilters\[type\]\.includes/);assert.match(page,/test-data-badge">TESTE/);assert.match(page,/Dado de teste/)});
test("classificação de conquista não foi integrada às operações do Criador",async()=>{const operations=await readFile(new URL("../src/funcionalidades/treinos/operacoes-treino.mjs",import.meta.url),"utf8");assert.doesNotMatch(operations,/achievementFamilyIds|isTestData/)});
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
test("Biblioteca, filtros e Quarentena usam o mesmo cabeçalho informativo",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  const heading=page.split("function ExercicioListHeading(")[1].split("\n}")[0];
  assert.match(heading,/badges\.showTest&&<em className="test-data-badge">TESTE<\/em>/);
  assert.match(heading,/badges\.families\.map\(familia=><em/);
  assert.match(heading,/aria-label=\{"Família de conquista: "\+familia\.label\}/);
  assert.doesNotMatch(heading,/<button|<a\s/);
  assert.match(page,/bibliotecaExerciciosView==="active"[\s\S]*?<ExercicioListHeading exercicio=\{item\} familias=\{exercicioFilterOptions\.achievementFamily\} showLateralidade/);
  assert.match(page,/bibliotecaExerciciosView==="quarantine"[\s\S]*?<ExercicioListHeading exercicio=\{entry\.exercise\} familias=\{exercicioFilterOptions\.achievementFamily\}/);
  assert.match(page,/shownExercicios=onlyTest\?visibleAdminExercicios\.filter\(item=>item\.isTestData===true\):visibleAdminExercicios;/);assert.match(page,/shownExercicios\.map/);
  assert.match(css,/\.exercise-quarantine-list \.exercise-list-heading\{[^}]*flex-wrap:wrap/);
  assert.match(css,/\.achievement-family-badge\{[^}]*background:var\(--panel-hl\)/);
  assert.match(css,/\.test-data-badge\{[^}]*background:var\(--panel2\)/);
  assert.match(css,/\.exercise-list-heading em\{[^}]*overflow-wrap:anywhere/);
});

test("resumo de Família de conquista cobre zero, uma e várias seleções",()=>{
  assert.equal(familiaConquistaSelectionSummary([]),"Família de conquista");
  assert.equal(familiaConquistaSelectionSummary([FAMILIA_CONQUISTA_IDS.squat]),"Família de conquista — 1 selecionada");
  assert.equal(familiaConquistaSelectionSummary([FAMILIA_CONQUISTA_IDS.squat,FAMILIA_CONQUISTA_IDS.abdominals]),"Família de conquista — 2 selecionadas");
});
test("Classificação e instrução começa recolhida no cadastro e na edição",async()=>{
  const page=await readAppSource();
  assert.equal((page.match(/<details className="exercise-optional-fields" key=\{/g)||[]).length,2);
  assert.equal((page.match(/<summary>Classificação e instrução<\/summary>/g)||[]).length,2);
  assert.doesNotMatch(page,/<details className="exercise-optional-fields"[^>]*\sopen(?:=|\s|>)/);
  const create=page.split('<form className="admin-form" onSubmit={addExercicio}>')[1].split('<button className="primary" type="submit">Salvar')[0];
  const edit=page.split('<form className="library-exercise-form" onSubmit={saveAdminExercicioEdit}>')[1].split('<div className="library-exercise-actions">')[0];
  for(const form of [create,edit]){
    for(const label of ["Equipamento","Padrão de movimento","Categoria","Dado de teste","Instrução"])assert(form.includes(label),label);
    assert.match(form,/<FamiliaConquistaChoice/);
    assert.match(form,/<div className="exercise-classification-fields">/);
  }
  assert.match(page,/key=\{exercicioFormResetKey\}/);
  assert.match(page,/setNewExercicio\(blankAdminExercicio\(\)\); setExercicioFormResetKey\(key=>key\+1\)/);
  assert.match(page,/key=\{editingAdminExercicio\.id\}><summary>Classificação e instrução/);
});
test("Família de conquista começa recolhida e preserva seleção ao fechar",async()=>{
  const page=await readAppSource();
  const choice=page.split("function FamiliaConquistaChoice(")[1].split("type SingleExercicioFilterType")[0];
  assert.match(choice,/return <details className="achievement-family-choice">/);
  assert.match(choice,/<summary>\{familiaConquistaSelectionSummary\(selectedIds\)\}<\/summary>/);
  assert.doesNotMatch(choice,/<details[^>]*\sopen(?:=|\s|>)/);
  assert.doesNotMatch(choice,/onToggle|setSelectedIds/);
  assert.match(choice,/checked=\{selectedIds\.includes\(option\.id\)\}/);
  assert.match(choice,/onChange=\{\(\)=>onChange\(/);
  assert.match(page,/selectedIds=\{newExercicio\.achievementFamilyIds\|\|\[\]\}/);
  assert.match(page,/selectedIds=\{editingAdminExercicio\.achievementFamilyIds\|\|\[\]\}/);
});
test("famílias ficam em uma coluna, com checkbox e rótulo completo clicável",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  const choice=page.split("function FamiliaConquistaChoice(")[1].split("type SingleExercicioFilterType")[0];
  assert.match(choice,/options\.filter\([\s\S]*?\.map\(option=><label key=\{option\.id\}><input type="checkbox"/);
  assert.match(choice,/<span>\{option\.label\}/);
  assert.match(css,/\.achievement-family-options\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/\.achievement-family-options label\{[^}]*min-height:38px/);
  assert.match(css,/\.achievement-family-choice summary:focus-visible/);
  assert.match(css,/@media\(max-width:620px\)\{\.library-exercise-form \.exercise-classification-fields\{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/\.exercise-optional-fields>summary:focus-visible/);
});
test("Biblioteca flui sem rolagem vertical interna ou altura limitadora",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../src/app/globals.css",import.meta.url),"utf8")]);
  assert.match(page,/<div className="admin-list exercise-library-list">/);
  assert.match(css,/\.admin-list\.exercise-library-list\{height:auto;max-height:none;overflow:visible\}/);
  assert.match(css,/\.admin-modal\.trainer-page\{[^}]*overflow:visible/);
  assert.match(page,/shownExercicios=onlyTest\?visibleAdminExercicios\.filter\(item=>item\.isTestData===true\):visibleAdminExercicios;/);assert.match(page,/shownExercicios\.map/);
  assert.match(page,/bibliotecaExerciciosView==="quarantine"/);
  assert.match(page,/onClick=\{\(\)=>setEditingAdminExercicio/);
  assert.match(page,/onClick=\{\(\)=>duplicateAdminExercicio/);
  assert.match(page,/onClick=\{\(\)=>setPendingRemocaoExercicio/);
});
test("Classificação e Família são details irmãos consecutivos nos dois formulários",async()=>{
  const page=await readAppSource();
  const source=ts.createSourceFile("page.tsx",page,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const forms=[];
  const visit=node=>{
    if(ts.isJsxElement(node)&&node.openingElement.tagName.getText(source)==="form"){
      const classAttribute=node.openingElement.attributes.properties.find(attribute=>ts.isJsxAttribute(attribute)&&attribute.name.text==="className");
      if(classAttribute&&ts.isStringLiteral(classAttribute.initializer)&&["admin-form","library-exercise-form"].includes(classAttribute.initializer.text))forms.push(node);
    }
    ts.forEachChild(node,visit);
  };
  visit(source);
  assert.equal(forms.length,2);
  for(const form of forms){
    const direct=form.children.filter(child=>ts.isJsxElement(child)||ts.isJsxSelfClosingElement(child));
    const name=node=>ts.isJsxElement(node)?node.openingElement.tagName.getText(source):node.tagName.getText(source);
    const classificationIndex=direct.findIndex(node=>ts.isJsxElement(node)&&name(node)==="details"&&node.openingElement.attributes.properties.some(attribute=>ts.isJsxAttribute(attribute)&&attribute.name.text==="className"&&attribute.initializer?.text==="exercise-optional-fields"));
    assert(classificationIndex>=0);
    const classification=direct[classificationIndex];
    const familia=direct[classificationIndex+1];
    assert.equal(name(familia),"FamiliaConquistaChoice");
    assert.doesNotMatch(classification.getText(source),/FamiliaConquistaChoice/);
    assert.match(classification.getText(source),/<summary>Classificação e instrução<\/summary>/);
    assert.doesNotMatch(classification.openingElement.getText(source),/\sopen(?:=|\s|>)/);
    assert.match(familia.getText(source),/key=\{/);
  }
});
test("títulos das duas seções usam caixa alta sem alterar nomes acessíveis",async()=>{
  const css=await readFile(new URL("../src/app/globals.css",import.meta.url),"utf8");
  assert.match(css,/\.exercise-optional-fields>summary\{[^}]*text-transform:uppercase/);
  assert.match(css,/\.achievement-family-choice summary\{[^}]*text-transform:uppercase/);
  assert.match(css,/\.exercise-optional-fields>summary:focus-visible/);
  assert.match(css,/\.achievement-family-choice summary:focus-visible/);
});
