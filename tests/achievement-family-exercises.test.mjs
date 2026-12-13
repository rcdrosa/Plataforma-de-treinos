import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
import { achievementFamilySelectionSummary, exerciseListBadges } from "../app/exercise-list-badges.mjs";
import {
  ACHIEVEMENT_FAMILY_IDS,
  EXERCISE_CATALOG_KEY,
  EXERCISE_QUARANTINE_KEY,
  INITIAL_TEST_EXERCISES,
  commitExerciseCatalogTransfer,
  duplicateCatalogExercise,
  filterCatalogExercises,
  hydrateAndSeedExerciseCatalog,
  initialExerciseFilterOptions,
  mutateFilterOption,
  normalizeCatalogExercise,
  normalizeExerciseFilterOptions,
  persistExerciseCatalog,
  quarantineExercise,
  restoreExercise,
  seedInitialTestExercises,
} from "../app/exercise-library.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

const exercise = overrides => normalizeCatalogExercise({ id:"exercise-real", name:"Exercício real", laterality:"bilateral", measureType:"repetitions", ...overrides });
const memoryStorage = entries => { const data=new Map(entries); return { getItem:key=>data.has(key)?data.get(key):null, setItem:(key,value)=>data.set(key,String(value)), removeItem:key=>data.delete(key) }; };

test("normalização retrocompatível assume exercício real sem família",()=>{const result=normalizeCatalogExercise({id:"legacy",name:"Legado"});assert.deepEqual(result.achievementFamilyIds,[]);assert.equal(result.isTestData,false)});
test("normalização compatibiliza achievementFamilyId singular legado por ID técnico",()=>{const result=normalizeCatalogExercise({id:"real-deadlift",name:"Nome editável",achievementFamilyId:ACHIEVEMENT_FAMILY_IDS.deadlift});assert.deepEqual(result.achievementFamilyIds,[ACHIEVEMENT_FAMILY_IDS.deadlift])});
test("exercício pode ficar sem família",()=>assert.deepEqual(exercise({}).achievementFamilyIds,[]));
test("exercício aceita uma família por ID",()=>assert.deepEqual(exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.squat]}).achievementFamilyIds,[ACHIEVEMENT_FAMILY_IDS.squat]));
test("exercício aceita várias famílias e elimina IDs repetidos",()=>assert.deepEqual(exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.squat,ACHIEVEMENT_FAMILY_IDS.abdominals,ACHIEVEMENT_FAMILY_IDS.squat]}).achievementFamilyIds,[ACHIEVEMENT_FAMILY_IDS.squat,ACHIEVEMENT_FAMILY_IDS.abdominals]));
test("famílias iniciais possuem IDs estáveis",()=>assert.equal(ACHIEVEMENT_FAMILY_IDS.farmerWalk,"achievementFamily-caminhada-do-fazendeiro"));
test("opções de família sobrevivem à normalização persistida",()=>{const options=normalizeExerciseFilterOptions(initialExerciseFilterOptions());assert.equal(options.achievementFamily.length,7);assert.equal(options.achievementFamily.find(item=>item.id===ACHIEVEMENT_FAMILY_IDS.deadlift).label,"Levantamento terra")});
test("renomear família preserva seu ID e vínculo",()=>{const linked=exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.swing]});const result=mutateFilterOption(initialExerciseFilterOptions(),"achievementFamily","rename",{id:ACHIEVEMENT_FAMILY_IDS.swing,label:"Balanço"},[linked],[]);assert.equal(result.options.achievementFamily.find(item=>item.id===ACHIEVEMENT_FAMILY_IDS.swing).label,"Balanço");assert.deepEqual(linked.achievementFamilyIds,[ACHIEVEMENT_FAMILY_IDS.swing])});
test("criação e edição preservam famílias e marcação de teste",()=>{const created=normalizeCatalogExercise({id:"created",name:"Criado",achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.supports],isTestData:true});const edited=normalizeCatalogExercise({...created,name:"Editado",achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.supports,ACHIEVEMENT_FAMILY_IDS.abdominals]});assert.equal(edited.name,"Editado");assert.equal(edited.isTestData,true);assert.equal(edited.achievementFamilyIds.length,2)});
test("duplicação preserva famílias e marcação de teste",()=>{const source=exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.pullUp],isTestData:true});const copy=duplicateCatalogExercise([source],source,()=>"copy");assert.deepEqual(copy.achievementFamilyIds,source.achievementFamilyIds);assert.equal(copy.isTestData,true)});
test("quarentena e restauração preservam famílias e marcação",()=>{const source=exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.deadlift],isTestData:true});const archived=quarantineExercise([source],[],source.id,"now");const restored=restoreExercise([],archived.quarantine,source.id).active[0];assert.deepEqual(restored.achievementFamilyIds,source.achievementFamilyIds);assert.equal(restored.isTestData,true)});
test("arquivar família em uso mantém opção reconhecida",()=>{const result=mutateFilterOption(initialExerciseFilterOptions(),"achievementFamily","archive",{id:ACHIEVEMENT_FAMILY_IDS.squat});assert.equal(result.options.achievementFamily.find(item=>item.id===ACHIEVEMENT_FAMILY_IDS.squat).archived,true)});
test("exclusão definitiva de família em uso é bloqueada",()=>{const linked=exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.squat]});assert.equal(mutateFilterOption(initialExerciseFilterOptions(),"achievementFamily","delete",{id:ACHIEVEMENT_FAMILY_IDS.squat},[linked],[]).reason,"in-use")});
test("família usada em exercício na quarentena também bloqueia exclusão",()=>{const linked=exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.squat]});assert.equal(mutateFilterOption(initialExerciseFilterOptions(),"achievementFamily","delete",{id:ACHIEVEMENT_FAMILY_IDS.squat},[],[{exercise:linked}]).reason,"in-use")});
test("filtro por família encontra qualquer vínculo selecionado",()=>{const squat=exercise({id:"squat",achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.squat]});const mixed=exercise({id:"mixed",achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.squat,ACHIEVEMENT_FAMILY_IDS.abdominals]});assert.deepEqual(filterCatalogExercises([squat,mixed,exercise({id:"none"})],{achievementFamily:[ACHIEVEMENT_FAMILY_IDS.abdominals]}).map(item=>item.id),["mixed"])});
test("marcação de dado de teste exige booleano true explícito",()=>{assert.equal(normalizeCatalogExercise({name:"A",isTestData:true}).isTestData,true);assert.equal(normalizeCatalogExercise({name:"B",isTestData:"true"}).isTestData,false)});
test("seed contém exatamente os oito exercícios solicitados",()=>assert.deepEqual(INITIAL_TEST_EXERCISES.map(item=>item.name),["Teste de agachamento","Teste de levantamento terra","Teste de swing","Teste de caminhada do fazendeiro","Teste de barra fixa","Teste de apoio","Teste de abdominal","Teste de abdominal isométrico"]));
test("todos os exercícios iniciais têm ID único, família e marcação de teste",()=>{assert.equal(new Set(INITIAL_TEST_EXERCISES.map(item=>item.id)).size,8);assert.equal(INITIAL_TEST_EXERCISES.every(item=>item.isTestData&&item.achievementFamilyIds.length===1),true)});
test("medidas especiais do seed são distância e tempo",()=>{assert.equal(INITIAL_TEST_EXERCISES.find(item=>item.id.endsWith("farmer-walk")).measureType,"distance");assert.equal(INITIAL_TEST_EXERCISES.find(item=>item.id.endsWith("isometric-abdominal")).measureType,"time")});
test("seed é idempotente e não duplica em recargas",()=>{const first=seedInitialTestExercises([]);const second=seedInitialTestExercises(first);assert.equal(first.length,8);assert.strictEqual(second,first)});
test("seed não recria exercício que está na quarentena",()=>{const archived=INITIAL_TEST_EXERCISES[0];const seeded=seedInitialTestExercises([], [archived]);assert.equal(seeded.length,7);assert.equal(seeded.some(item=>item.id===archived.id),false)});
test("seed respeita nome único preexistente sem alterar exercício real",()=>{const existing=exercise({id:"custom",name:"Teste de swing",isTestData:false});const seeded=seedInitialTestExercises([existing]);assert.equal(seeded.filter(item=>item.name==="Teste de swing").length,1);assert.strictEqual(seeded[0],existing)});
test("Biblioteca expõe famílias, filtro múltiplo e identificação TESTE",async()=>{const page=await readAppSource();assert.match(page,/Família de conquista/);assert.match(page,/exerciseFilters\[type\]\.includes/);assert.match(page,/test-data-badge">TESTE/);assert.match(page,/Dado de teste/)});
test("classificação de conquista não foi integrada às operações do Criador",async()=>{const operations=await readFile(new URL("../app/workout-operations.mjs",import.meta.url),"utf8");assert.doesNotMatch(operations,/achievementFamilyIds|isTestData/)});
test("criar, persistir e hidratar mantém exercício ativo com família e dado de teste",()=>{const storage=memoryStorage();const created=exercise({id:"created",name:"Criado manualmente",achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.squat],isTestData:true});persistExerciseCatalog(storage,[created]);const reloaded=hydrateAndSeedExerciseCatalog(storage,[]).active.find(item=>item.id===created.id);assert.deepEqual(reloaded.achievementFamilyIds,[ACHIEVEMENT_FAMILY_IDS.squat]);assert.equal(reloaded.isTestData,true)});
test("hidratação semeia sem sobrescrever exercícios criados",()=>{const storage=memoryStorage();const created=exercise({id:"created",name:"Criado manualmente"});persistExerciseCatalog(storage,[created]);const result=hydrateAndSeedExerciseCatalog(storage,[]);assert.equal(result.active.some(item=>item.id===created.id),true);assert.equal(result.active.length,9)});
test("quarentenar, recarregar e restaurar preserva as duas coleções",()=>{const storage=memoryStorage();const created=exercise({id:"created",name:"Criado manualmente",achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.deadlift],isTestData:true});const archived=quarantineExercise([created],[],created.id,"now");commitExerciseCatalogTransfer(storage,archived.active,archived.quarantine);let reloaded=hydrateAndSeedExerciseCatalog(storage,[]);assert.equal(reloaded.quarantine.some(entry=>entry.exercise.id===created.id),true);assert.equal(reloaded.active.some(item=>item.id===created.id),false);const restored=restoreExercise(reloaded.active,reloaded.quarantine,created.id);commitExerciseCatalogTransfer(storage,restored.active,restored.quarantine);reloaded=hydrateAndSeedExerciseCatalog(storage,[]);const active=reloaded.active.find(item=>item.id===created.id);assert.ok(active);assert.deepEqual(active.achievementFamilyIds,[ACHIEVEMENT_FAMILY_IDS.deadlift]);assert.equal(active.isTestData,true);assert.equal(reloaded.quarantine.some(entry=>entry.exercise.id===created.id),false)});
test("restauração remove definitivamente o item da chave de quarentena",()=>{const storage=memoryStorage();const created=exercise({id:"created",name:"Criado manualmente"});commitExerciseCatalogTransfer(storage,[],[{exercise:created,archivedAt:"now"}]);const restored=restoreExercise([],hydrateAndSeedExerciseCatalog(storage,[]).quarantine,created.id);commitExerciseCatalogTransfer(storage,restored.active,restored.quarantine);assert.equal(JSON.parse(storage.getItem(EXERCISE_QUARANTINE_KEY)).length,0);assert.equal(JSON.parse(storage.getItem(EXERCISE_CATALOG_KEY)).some(item=>item.id===created.id),true)});
test("seed não sobrescreve catálogo após restauração",()=>{const storage=memoryStorage();const restored=exercise({id:"restored",name:"Restaurado"});commitExerciseCatalogTransfer(storage,[restored],[]);const first=hydrateAndSeedExerciseCatalog(storage,[]);const second=hydrateAndSeedExerciseCatalog(storage,[]);assert.equal(second.active.some(item=>item.id===restored.id),true);assert.equal(second.active.length,first.active.length)});

test("etiquetas omitem família ausente e preservam TESTE independente",()=>{
  const options=initialExerciseFilterOptions().achievementFamily;
  assert.deepEqual(exerciseListBadges(exercise({achievementFamilyIds:[],isTestData:false}),options),{showTest:false,families:[]});
  assert.deepEqual(exerciseListBadges(exercise({achievementFamilyIds:[],isTestData:true}),options),{showTest:true,families:[]});
});
test("etiquetas mostram nomes oficiais completos na ordem associada",()=>{
  const options=initialExerciseFilterOptions().achievementFamily;
  const single=exerciseListBadges(exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.deadlift]}),options);
  assert.deepEqual(single.families,[{id:ACHIEVEMENT_FAMILY_IDS.deadlift,label:"Levantamento terra"}]);
  const multiple=exerciseListBadges(exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.abdominals,ACHIEVEMENT_FAMILY_IDS.deadlift,ACHIEVEMENT_FAMILY_IDS.abdominals]}),options);
  assert.deepEqual(multiple.families.map(item=>item.label),["Abdominais","Levantamento terra"]);
  assert.equal(multiple.showTest,false);
});
test("TESTE e famílias coexistem sem acoplamento e sem mutar dados",()=>{
  const options=initialExerciseFilterOptions().achievementFamily;
  const original=exercise({achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.abdominals],isTestData:true});
  const before=structuredClone(original);
  assert.deepEqual(exerciseListBadges(original,options),{showTest:true,families:[{id:ACHIEVEMENT_FAMILY_IDS.abdominals,label:"Abdominais"}]});
  assert.deepEqual(exerciseListBadges({...original,isTestData:false},options).families,exerciseListBadges(original,options).families);
  assert.equal(exerciseListBadges({...original,achievementFamilyIds:[]},options).showTest,true);
  assert.equal(exerciseListBadges({...original,isTestData:false,achievementFamilyIds:[ACHIEVEMENT_FAMILY_IDS.abdominals]},options).showTest,false);
  assert.deepEqual(original,before);
});
test("etiquetas respeitam opção arquivada e ignoram ID sem nome oficial",()=>{
  const options=initialExerciseFilterOptions().achievementFamily.map(option=>option.id===ACHIEVEMENT_FAMILY_IDS.deadlift?{...option,archived:true}:option);
  const badges=exerciseListBadges(exercise({achievementFamilyIds:["missing",ACHIEVEMENT_FAMILY_IDS.deadlift]}),options);
  assert.deepEqual(badges.families,[{id:ACHIEVEMENT_FAMILY_IDS.deadlift,label:"Levantamento terra"}]);
});
test("Biblioteca, filtros e Quarentena usam o mesmo cabeçalho informativo",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../app/globals.css",import.meta.url),"utf8")]);
  const heading=page.split("function ExerciseListHeading(")[1].split("\n}")[0];
  assert.match(heading,/badges\.showTest&&<em className="test-data-badge">TESTE<\/em>/);
  assert.match(heading,/badges\.families\.map\(family=><em/);
  assert.match(heading,/aria-label=\{"Família de conquista: "\+family\.label\}/);
  assert.doesNotMatch(heading,/<button|<a\s/);
  assert.match(page,/exerciseLibraryView==="active"[\s\S]*?<ExerciseListHeading exercise=\{item\} families=\{exerciseFilterOptions\.achievementFamily\} showLaterality/);
  assert.match(page,/exerciseLibraryView==="quarantine"[\s\S]*?<ExerciseListHeading exercise=\{entry\.exercise\} families=\{exerciseFilterOptions\.achievementFamily\}/);
  assert.match(page,/shownExercises=onlyTest\?visibleAdminExercises\.filter\(item=>item\.isTestData===true\):visibleAdminExercises;/);assert.match(page,/shownExercises\.map/);
  assert.match(css,/\.exercise-quarantine-list \.exercise-list-heading\{[^}]*flex-wrap:wrap/);
  assert.match(css,/\.achievement-family-badge\{[^}]*background:var\(--panel-hl\)/);
  assert.match(css,/\.test-data-badge\{[^}]*background:var\(--panel2\)/);
  assert.match(css,/\.exercise-list-heading em\{[^}]*overflow-wrap:anywhere/);
});

test("resumo de Família de conquista cobre zero, uma e várias seleções",()=>{
  assert.equal(achievementFamilySelectionSummary([]),"Família de conquista");
  assert.equal(achievementFamilySelectionSummary([ACHIEVEMENT_FAMILY_IDS.squat]),"Família de conquista — 1 selecionada");
  assert.equal(achievementFamilySelectionSummary([ACHIEVEMENT_FAMILY_IDS.squat,ACHIEVEMENT_FAMILY_IDS.abdominals]),"Família de conquista — 2 selecionadas");
});
test("Classificação e instrução começa recolhida no cadastro e na edição",async()=>{
  const page=await readAppSource();
  assert.equal((page.match(/<details className="exercise-optional-fields" key=\{/g)||[]).length,2);
  assert.equal((page.match(/<summary>Classificação e instrução<\/summary>/g)||[]).length,2);
  assert.doesNotMatch(page,/<details className="exercise-optional-fields"[^>]*\sopen(?:=|\s|>)/);
  const create=page.split('<form className="admin-form" onSubmit={addExercise}>')[1].split('<button className="primary" type="submit">Salvar')[0];
  const edit=page.split('<form className="library-exercise-form" onSubmit={saveAdminExerciseEdit}>')[1].split('<div className="library-exercise-actions">')[0];
  for(const form of [create,edit]){
    for(const label of ["Equipamento","Padrão de movimento","Categoria","Dado de teste","Instrução"])assert(form.includes(label),label);
    assert.match(form,/<AchievementFamilyChoice/);
    assert.match(form,/<div className="exercise-classification-fields">/);
  }
  assert.match(page,/key=\{exerciseFormResetKey\}/);
  assert.match(page,/setNewExercise\(blankAdminExercise\(\)\); setExerciseFormResetKey\(key=>key\+1\)/);
  assert.match(page,/key=\{editingAdminExercise\.id\}><summary>Classificação e instrução/);
});
test("Família de conquista começa recolhida e preserva seleção ao fechar",async()=>{
  const page=await readAppSource();
  const choice=page.split("function AchievementFamilyChoice(")[1].split("type SingleExerciseFilterType")[0];
  assert.match(choice,/return <details className="achievement-family-choice">/);
  assert.match(choice,/<summary>\{achievementFamilySelectionSummary\(selectedIds\)\}<\/summary>/);
  assert.doesNotMatch(choice,/<details[^>]*\sopen(?:=|\s|>)/);
  assert.doesNotMatch(choice,/onToggle|setSelectedIds/);
  assert.match(choice,/checked=\{selectedIds\.includes\(option\.id\)\}/);
  assert.match(choice,/onChange=\{\(\)=>onChange\(/);
  assert.match(page,/selectedIds=\{newExercise\.achievementFamilyIds\|\|\[\]\}/);
  assert.match(page,/selectedIds=\{editingAdminExercise\.achievementFamilyIds\|\|\[\]\}/);
});
test("famílias ficam em uma coluna, com checkbox e rótulo completo clicável",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../app/globals.css",import.meta.url),"utf8")]);
  const choice=page.split("function AchievementFamilyChoice(")[1].split("type SingleExerciseFilterType")[0];
  assert.match(choice,/options\.filter\([\s\S]*?\.map\(option=><label key=\{option\.id\}><input type="checkbox"/);
  assert.match(choice,/<span>\{option\.label\}/);
  assert.match(css,/\.achievement-family-options\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/\.achievement-family-options label\{[^}]*min-height:38px/);
  assert.match(css,/\.achievement-family-choice summary:focus-visible/);
  assert.match(css,/@media\(max-width:620px\)\{\.library-exercise-form \.exercise-classification-fields\{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/\.exercise-optional-fields>summary:focus-visible/);
});
test("Biblioteca flui sem rolagem vertical interna ou altura limitadora",async()=>{
  const [page,css]=await Promise.all([readAppSource(),readFile(new URL("../app/globals.css",import.meta.url),"utf8")]);
  assert.match(page,/<div className="admin-list exercise-library-list">/);
  assert.match(css,/\.admin-list\.exercise-library-list\{height:auto;max-height:none;overflow:visible\}/);
  assert.match(css,/\.admin-modal\.trainer-page\{[^}]*overflow:visible/);
  assert.match(page,/shownExercises=onlyTest\?visibleAdminExercises\.filter\(item=>item\.isTestData===true\):visibleAdminExercises;/);assert.match(page,/shownExercises\.map/);
  assert.match(page,/exerciseLibraryView==="quarantine"/);
  assert.match(page,/onClick=\{\(\)=>setEditingAdminExercise/);
  assert.match(page,/onClick=\{\(\)=>duplicateAdminExercise/);
  assert.match(page,/onClick=\{\(\)=>setPendingExerciseRemoval/);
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
    const family=direct[classificationIndex+1];
    assert.equal(name(family),"AchievementFamilyChoice");
    assert.doesNotMatch(classification.getText(source),/AchievementFamilyChoice/);
    assert.match(classification.getText(source),/<summary>Classificação e instrução<\/summary>/);
    assert.doesNotMatch(classification.openingElement.getText(source),/\sopen(?:=|\s|>)/);
    assert.match(family.getText(source),/key=\{/);
  }
});
test("títulos das duas seções usam caixa alta sem alterar nomes acessíveis",async()=>{
  const css=await readFile(new URL("../app/globals.css",import.meta.url),"utf8");
  assert.match(css,/\.exercise-optional-fields>summary\{[^}]*text-transform:uppercase/);
  assert.match(css,/\.achievement-family-choice summary\{[^}]*text-transform:uppercase/);
  assert.match(css,/\.exercise-optional-fields>summary:focus-visible/);
  assert.match(css,/\.achievement-family-choice summary:focus-visible/);
});
