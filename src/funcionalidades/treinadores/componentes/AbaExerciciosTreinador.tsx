"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { lateralidadeExercicio } from "../../treinos/prescricao-exercicio.mjs";
import { EXERCICIO_INSTRUCTION_LIMIT } from "../../exercicios/biblioteca-exercicios.mjs";
import type { AdminExercicio, ExercicioMeasureType } from "../../../compartilhado/tipos";
import { ExercicioListHeading } from "../../exercicios/componentes/ExercicioListHeading";
import { FamiliaConquistaChoice } from "../../gamificacao/componentes/FamiliaConquistaChoice";
import type { SingleExercicioFilterType } from "../../../compartilhado/tipos/tipos-estado";
import { exercicioFilterField } from "../../../compartilhado/utilitarios/utilitarios";
import type { AppController } from "../../../app/hooks/use-app-controller";
import { useState } from "react";
import { MoreMenu } from "../../../compartilhado/ui/MoreMenu";

// Aba Exercícios: cadastro, biblioteca, quarentena e filtros.
export function AbaExerciciosTreinador({ ctx }: { ctx: AppController }) {
  const {
    addExercicio,
    adminExercicios,
    duplicateAdminExercicio,
    exercicioReferences,
    exercicioFilterOptions,
    exercicioFilters,
    exercicioFormResetKey,
    bibliotecaExerciciosNotice,
    bibliotecaExerciciosView,
    quarentenaExercicios,
    exercicioSearch,
    exercicioSortMode,
    legacyExercicioDuplicates,
    manageExercicioFilter,
    newExercicio,
    resetExercicioListView,
    restoreAdminExercicio,
    setEditingAdminExercicio,
    setExercicioDeleteConfirmation,
    setBibliotecaExerciciosView,
    setExercicioSearch,
    setExercicioSortMode,
    setNewExercicio,
    setPendingExercicioPermanentDelete,
    setPendingRemocaoExercicio,
    toggleExercicioFilter,
    visibleAdminExercicios,
  } = ctx;
  // Filtro só de exibição: mostra apenas os exercícios marcados como dado de teste.
  const [onlyTest,setOnlyTest]=useState(false);
  const testCount=visibleAdminExercicios.filter(item=>item.isTestData===true).length;
  const shownExercicios=onlyTest?visibleAdminExercicios.filter(item=>item.isTestData===true):visibleAdminExercicios;
  return (
    <div className="admin-workspace gr-ex-admin">
                <form className="admin-form" onSubmit={addExercicio}>
                  <div><h3 className="gr-pt">Cadastrar exercício</h3><small>O exercício entra na biblioteca e pode ser usado nos treinos.</small></div>
                  <label>Nome *<input value={newExercicio.name} onChange={e=>setNewExercicio({...newExercicio,name:e.target.value})} placeholder="Ex.: Goblet squat" /></label>
                  <label>Lateralidade *<select aria-label="Exercício unilateral ou bilateral" value={newExercicio.laterality} onChange={e=>setNewExercicio({...newExercicio,laterality:e.target.value as "bilateral"|"unilateral"})}><option value="bilateral">Bilateral</option><option value="unilateral">Unilateral</option></select></label>
                  <label>Tipo de medida *<select value={newExercicio.measureType} onChange={e=>setNewExercicio({...newExercicio,measureType:e.target.value as ExercicioMeasureType})}><option value="repetitions">Repetições</option><option value="time">Tempo</option><option value="distance">Distância</option></select></label>
                  <details className="exercise-optional-fields" key={`classificacao-${exercicioFormResetKey}`}><summary>Classificação e instrução</summary><div className="exercise-classification-fields">{(["equipment","movementPattern","category"] as SingleExercicioFilterType[]).map(type=><label key={type}>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":"Categoria"}<select value={newExercicio[exercicioFilterField(type)]||""} onChange={e=>setNewExercicio({...newExercicio,[exercicioFilterField(type)]:e.target.value})}><option value="">Sem classificação</option>{exercicioFilterOptions[type].filter(option=>!option.archived).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>)}<label className="checkbox-field"><input type="checkbox" checked={newExercicio.isTestData===true} onChange={e=>setNewExercicio({...newExercicio,isTestData:e.target.checked})} />Dado de teste</label><label>Instrução <small>{String(newExercicio.instruction||"").length}/{EXERCICIO_INSTRUCTION_LIMIT}</small><textarea maxLength={EXERCICIO_INSTRUCTION_LIMIT} value={newExercicio.instruction||""} onChange={e=>setNewExercicio({...newExercicio,instruction:e.target.value})} /></label></div></details>
                  <FamiliaConquistaChoice key={`familia-${exercicioFormResetKey}`} selectedIds={newExercicio.achievementFamilyIds||[]} options={exercicioFilterOptions.achievementFamily} onChange={ids=>setNewExercicio({...newExercicio,achievementFamilyIds:ids})} />
                  <button className="primary" type="submit">Salvar</button>
                </form>
                <div className="admin-list exercise-library-list">
                  {bibliotecaExerciciosNotice&&<p className="history-notice" role="status">{bibliotecaExerciciosNotice}</p>}{legacyExercicioDuplicates.length>0&&<p className="history-notice">Duplicidades legadas preservadas: {legacyExercicioDuplicates.map(group=>group.map((item:AdminExercicio)=>item.name).join(" / ")).join(", ")}.</p>}
                  <div className="exercise-library-nav gr-chips"><button type="button" className={bibliotecaExerciciosView==="active"?"active":""} onClick={()=>setBibliotecaExerciciosView("active")}>Biblioteca ({adminExercicios.length})</button><button type="button" className={bibliotecaExerciciosView==="quarantine"?"active":""} onClick={()=>setBibliotecaExerciciosView("quarantine")}>Aposentados ({quarentenaExercicios.length})</button><button type="button" className={bibliotecaExerciciosView==="filters"?"active":""} onClick={()=>setBibliotecaExerciciosView("filters")}>Gerenciar filtros</button></div>
                  {bibliotecaExerciciosView==="active"&&<><div className="exercise-list-toolbar"><div><strong>Biblioteca de exercícios</strong><small>{shownExercicios.length} resultado(s)</small></div><label>Busca<input value={exercicioSearch} onChange={e=>setExercicioSearch(e.target.value)} placeholder="Buscar por nome" /></label><label>Organizar<select value={exercicioSortMode} onChange={e=>setExercicioSortMode(e.target.value as any)}><option value="alphabetical">Ordem alfabética</option><option value="category">Por categoria</option></select></label><button type="button" className="secondary" onClick={()=>{setOnlyTest(false);resetExercicioListView();}}>Limpar filtros</button><button type="button" className={"gr-chip"+(onlyTest?" active":"")} aria-pressed={onlyTest} onClick={()=>setOnlyTest(!onlyTest)}>Só dados de teste <b>{testCount}</b></button></div><div className="exercise-filter-groups gr-filter-chips">{(["equipment","movementPattern","category","achievementFamily"] as const).map(type=><fieldset key={type}><legend>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":type==="category"?"Categoria":"Grupo de exercício"}</legend>{exercicioFilterOptions[type].filter((o:any)=>!o.archived).map((o:any)=><label key={o.id}><input type="checkbox" checked={exercicioFilters[type].includes(o.id)} onChange={()=>toggleExercicioFilter(type,o.id)} />{o.label}</label>)}</fieldset>)}</div>{shownExercicios.length?shownExercicios.map((item,index)=><div className="admin-row exercise-admin-row" key={item.id}><span className="exercise-glyph">{String(index+1).padStart(2,"0")}</span><div><ExercicioListHeading exercicio={item} familias={exercicioFilterOptions.achievementFamily} showLateralidade /><small>{item.measureType==="time"?"Tempo":item.measureType==="distance"?"Distância":"Repetições"}{item.instruction?" · com instrução":""}{(item.achievementFamilyIds||[]).length?` · ${(item.achievementFamilyIds||[]).map(id=>exercicioFilterOptions.achievementFamily.find(option=>option.id===id)?.label||id).join(", ")}`:""}</small></div><div className="exercise-row-actions"><button type="button" className="secondary" onClick={()=>setEditingAdminExercicio({...item,laterality:lateralidadeExercicio(item)})}>Editar</button><MoreMenu label={"Mais ações para "+item.name}><button type="button" className="secondary" onClick={()=>duplicateAdminExercicio(item)}>Duplicar</button><button type="button" className="remove-button gr-danger" onClick={()=>setPendingRemocaoExercicio(item)}>Aposentar</button></MoreMenu></div></div>):<div className="exercise-filter-empty">{adminExercicios.length ? <strong>Nenhum exercício com estes filtros</strong> : <><strong>Nenhum exercício cadastrado.</strong><small>Use Cadastrar exercício para criar o primeiro.</small></>}</div>}</>}
                  {bibliotecaExerciciosView==="quarantine"&&<div className="exercise-quarantine-list">{quarentenaExercicios.length?quarentenaExercicios.map((entry:any)=>{const usos=exercicioReferences(entry.exercise.id);return <article key={entry.exercise.id}><div><small className="gr-chip state">Aposentado</small><ExercicioListHeading exercicio={entry.exercise} familias={exercicioFilterOptions.achievementFamily} /><span>{usos.length?`Já foi usado (${usos.join(", ")}): pode ser restaurado, não excluído`:"Nunca foi usado"}</span></div><button type="button" className="secondary" onClick={()=>restoreAdminExercicio(entry.exercise.id)}>Restaurar</button>{!usos.length&&<button type="button" className="remove-button" onClick={()=>{setPendingExercicioPermanentDelete(entry.exercise.id);setExercicioDeleteConfirmation("")}}>Excluir de vez</button>}</article>}):<div className="exercise-filter-empty"><strong>Não há exercícios aposentados</strong></div>}</div>}
                  {bibliotecaExerciciosView==="filters"&&<div className="exercise-filter-manager"><p>As opções possuem IDs estáveis. Arquivadas permanecem nos exercícios existentes.</p>{(["equipment","movementPattern","category","achievementFamily"] as const).map(type=><section key={type}><header><strong>{type==="equipment"?"Equipamento":type==="movementPattern"?"Padrão de movimento":type==="category"?"Categoria":"Grupo de exercício"}</strong><button type="button" className="secondary" onClick={()=>manageExercicioFilter(type,"add")}>Adicionar opção</button></header>{exercicioFilterOptions[type].map((option:any)=><div key={option.id}><span>{option.label}{option.archived&&<em className="gr-chip state"> Arquivada</em>}</span><button type="button" onClick={()=>manageExercicioFilter(type,"rename",option)}>Renomear</button><button type="button" onClick={()=>manageExercicioFilter(type,option.archived?"restore":"archive",option)}>{option.archived?"Restaurar":"Arquivar"}</button><button type="button" className="remove-button" onClick={()=>manageExercicioFilter(type,"delete",option)}>Excluir</button></div>)}</section>)}</div>}
                </div>
              </div>
  );
}
