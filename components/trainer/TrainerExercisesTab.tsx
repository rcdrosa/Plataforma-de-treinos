"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { exerciseLaterality } from "../../app/exercise-prescription.mjs";
import { EXERCISE_INSTRUCTION_LIMIT } from "../../app/exercise-library.mjs";
import type { AdminExercise, ExerciseMeasureType } from "../../types";
import { ExerciseListHeading } from "../shared/ExerciseListHeading";
import { AchievementFamilyChoice } from "../shared/AchievementFamilyChoice";
import type { SingleExerciseFilterType } from "../../lib/types";
import { exerciseFilterField } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Exercícios: cadastro, biblioteca, quarentena e filtros.
export function TrainerExercisesTab({ ctx }: { ctx: AppController }) {
  const {
    addExercise,
    adminExercises,
    duplicateAdminExercise,
    exerciseFilterOptions,
    exerciseFilters,
    exerciseFormResetKey,
    exerciseLibraryNotice,
    exerciseLibraryView,
    exerciseQuarantine,
    exerciseSearch,
    exerciseSortMode,
    legacyExerciseDuplicates,
    manageExerciseFilter,
    newExercise,
    resetExerciseListView,
    restoreAdminExercise,
    setEditingAdminExercise,
    setExerciseDeleteConfirmation,
    setExerciseLibraryView,
    setExerciseSearch,
    setExerciseSortMode,
    setNewExercise,
    setPendingExercisePermanentDelete,
    setPendingExerciseRemoval,
    toggleExerciseFilter,
    visibleAdminExercises,
  } = ctx;
  return (
    <div className="admin-workspace">
                <form className="admin-form" onSubmit={addExercise}>
                  <div><p className="eyebrow">BIBLIOTECA</p><h3>Cadastrar exercício</h3></div>
                  <label>Nome *<input value={newExercise.name} onChange={e=>setNewExercise({...newExercise,name:e.target.value})} placeholder="Ex.: Goblet squat" /></label>
                  <label>Lateralidade *<select aria-label="Exercício unilateral ou bilateral" value={newExercise.laterality} onChange={e=>setNewExercise({...newExercise,laterality:e.target.value as "bilateral"|"unilateral"})}><option value="bilateral">Bilateral</option><option value="unilateral">Unilateral</option></select></label>
                  <label>Tipo de medida *<select value={newExercise.measureType} onChange={e=>setNewExercise({...newExercise,measureType:e.target.value as ExerciseMeasureType})}><option value="repetitions">Repetições</option><option value="time">Tempo</option><option value="distance">Distância</option></select></label>
                  <details className="exercise-optional-fields" key={exerciseFormResetKey}><summary>Classificação e instrução</summary><div className="exercise-classification-fields">{(["equipment","movementPattern","category"] as SingleExerciseFilterType[]).map(type=><label key={type}>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":"Categoria"}<select value={newExercise[exerciseFilterField(type)]||""} onChange={e=>setNewExercise({...newExercise,[exerciseFilterField(type)]:e.target.value})}><option value="">Sem classificação</option>{exerciseFilterOptions[type].filter(option=>!option.archived).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>)}<label className="checkbox-field"><input type="checkbox" checked={newExercise.isTestData===true} onChange={e=>setNewExercise({...newExercise,isTestData:e.target.checked})} />Dado de teste</label><label>Instrução <small>{String(newExercise.instruction||"").length}/{EXERCISE_INSTRUCTION_LIMIT}</small><textarea maxLength={EXERCISE_INSTRUCTION_LIMIT} value={newExercise.instruction||""} onChange={e=>setNewExercise({...newExercise,instruction:e.target.value})} /></label></div></details>
                  <AchievementFamilyChoice key={exerciseFormResetKey} selectedIds={newExercise.achievementFamilyIds||[]} options={exerciseFilterOptions.achievementFamily} onChange={ids=>setNewExercise({...newExercise,achievementFamilyIds:ids})} />
                  <button className="primary" type="submit">Salvar</button>
                </form>
                <div className="admin-list exercise-library-list">
                  {exerciseLibraryNotice&&<p className="history-notice" role="status">{exerciseLibraryNotice}</p>}{legacyExerciseDuplicates.length>0&&<p className="history-notice">Duplicidades legadas preservadas: {legacyExerciseDuplicates.map(group=>group.map((item:AdminExercise)=>item.name).join(" / ")).join(", ")}.</p>}
                  <div className="exercise-library-nav"><button type="button" className={exerciseLibraryView==="active"?"active":""} onClick={()=>setExerciseLibraryView("active")}>Biblioteca ({adminExercises.length})</button><button type="button" className={exerciseLibraryView==="quarantine"?"active":""} onClick={()=>setExerciseLibraryView("quarantine")}>Quarentena ({exerciseQuarantine.length})</button><button type="button" className={exerciseLibraryView==="filters"?"active":""} onClick={()=>setExerciseLibraryView("filters")}>Gerenciar filtros</button></div>
                  {exerciseLibraryView==="active"&&<><div className="exercise-list-toolbar"><div><strong>Biblioteca de exercícios</strong><small>{visibleAdminExercises.length} resultado(s)</small></div><label>Busca<input value={exerciseSearch} onChange={e=>setExerciseSearch(e.target.value)} placeholder="Buscar por nome" /></label><label>Organizar<select value={exerciseSortMode} onChange={e=>setExerciseSortMode(e.target.value as any)}><option value="alphabetical">Ordem alfabética</option><option value="category">Por categoria</option></select></label><button type="button" className="secondary" onClick={resetExerciseListView}>Limpar filtros</button></div><div className="exercise-filter-groups">{(["equipment","movementPattern","category","achievementFamily"] as const).map(type=><fieldset key={type}><legend>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":type==="category"?"Categoria":"Família de conquista"}</legend>{exerciseFilterOptions[type].filter((o:any)=>!o.archived).map((o:any)=><label key={o.id}><input type="checkbox" checked={exerciseFilters[type].includes(o.id)} onChange={()=>toggleExerciseFilter(type,o.id)} />{o.label}</label>)}</fieldset>)}</div>{visibleAdminExercises.length?visibleAdminExercises.map((item,index)=><div className="admin-row exercise-admin-row" key={item.id}><span className="exercise-glyph">{String(index+1).padStart(2,"0")}</span><div><ExerciseListHeading exercise={item} families={exerciseFilterOptions.achievementFamily} showLaterality /><small>{item.measureType==="time"?"Tempo":item.measureType==="distance"?"Distância":"Repetições"}{item.instruction?" · com instrução":""}{(item.achievementFamilyIds||[]).length?` · ${(item.achievementFamilyIds||[]).map(id=>exerciseFilterOptions.achievementFamily.find(option=>option.id===id)?.label||id).join(", ")}`:""}</small></div><div className="exercise-row-actions"><button type="button" className="secondary" onClick={()=>setEditingAdminExercise({...item,laterality:exerciseLaterality(item)})}>Editar</button><button type="button" className="secondary" onClick={()=>duplicateAdminExercise(item)}>Duplicar</button><button type="button" className="remove-button" onClick={()=>setPendingExerciseRemoval(item)}>Remover</button></div></div>):<div className="exercise-filter-empty"><strong>Nenhum exercício com estes filtros</strong></div>}</>}
                  {exerciseLibraryView==="quarantine"&&<div className="exercise-quarantine-list">{exerciseQuarantine.length?exerciseQuarantine.map((entry:any)=><article key={entry.exercise.id}><div><small>EM QUARENTENA</small><ExerciseListHeading exercise={entry.exercise} families={exerciseFilterOptions.achievementFamily} /><span>ID preservado</span></div><button type="button" className="secondary" onClick={()=>restoreAdminExercise(entry.exercise.id)}>Restaurar</button><button type="button" className="remove-button" onClick={()=>{setPendingExercisePermanentDelete(entry.exercise.id);setExerciseDeleteConfirmation("")}}>Excluir definitivamente</button></article>):<div className="exercise-filter-empty"><strong>A quarentena está vazia</strong></div>}</div>}
                  {exerciseLibraryView==="filters"&&<div className="exercise-filter-manager"><p>As opções possuem IDs estáveis. Arquivadas permanecem nos exercícios existentes.</p>{(["equipment","movementPattern","category","achievementFamily"] as const).map(type=><section key={type}><header><strong>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":type==="category"?"Categoria":"Família de conquista"}</strong><button type="button" className="secondary" onClick={()=>manageExerciseFilter(type,"add")}>Adicionar opção</button></header>{exerciseFilterOptions[type].map((option:any)=><div key={option.id}><span>{option.label}{option.archived&&<em> ARQUIVADA</em>}</span><button type="button" onClick={()=>manageExerciseFilter(type,"rename",option)}>Renomear</button><button type="button" onClick={()=>manageExerciseFilter(type,option.archived?"restore":"archive",option)}>{option.archived?"Restaurar":"Arquivar"}</button><button type="button" className="remove-button" onClick={()=>manageExerciseFilter(type,"delete",option)}>Excluir</button></div>)}</section>)}</div>}
                </div>
              </div>
  );
}
