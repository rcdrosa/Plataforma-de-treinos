"use client";

import { normalizeWorkoutTier, workoutTierMeta } from "../../app/workout-tiers.mjs";
import type { WorkoutTier } from "../../types";
import { normalizeCyclePlan } from "../../lib/normalizers";
import { workoutTiers } from "../../lib/seed-data";
import { sequenceLabel, workoutLetters } from "../../lib/utils";
import { useState } from "react";
import { MoreMenu } from "../shared/MoreMenu";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Treinos: sub-abas Prescrever (sequência de cada praticante e prescrições em andamento) e Biblioteca (modelos).
export function TrainerWorkoutsTab({ ctx }: { ctx: AppController }) {
  const {
    accessibleAdminStudents,
    clearPrescriptionSequence,
    completedCyclePlans,
    currentPrescriptionPlan,
    currentRole,
    cyclePlans,
    cyclePrescription,
    duplicateWorkout,
    filteredPickerWorkouts,
    focusPrescriptionStudent,
    markPrescriptionEdited,
    movePrescriptionWorkout,
    openWorkoutBuilder,
    prescribeCycles,
    prescriptionNotice,
    prescriptionSearch,
    prescriptionSearchRef,
    prescriptionStudents,
    prescriptionSubmitRef,
    prescriptionTier,
    relevantPrescriptionConflicts,
    removeWorkout,
    route,
    restoreQuarantinedWorkout,
    selectPrescriptionStudent,
    selectedPickerWorkouts,
    setCyclePrescription,
    setPendingWorkoutPermanentDelete,
    setPrescriptionSearch,
    setPrescriptionTier,
    setPreviewWorkout,
    setWorkoutDeleteConfirmation,
    setWorkoutQuarantineView,
    setWorkoutTierFilter,
    togglePrescriptionWorkout,
    visibleWorkoutLibrary,
    workoutArchiveSnapshots,
    workoutInUse,
    workoutLibrary,
    workoutLibraryNotice,
    workoutQuarantine,
    workoutQuarantineView,
    workoutTierFilter,
  } = ctx;
  // Abre na Biblioteca quando o endereço pede (?aba=treinos); senão em Prescrever.
  const [view, setView] = useState<"prescribe" | "library">(route.trainerWorkoutLibrary ? "library" : "prescribe");
  return (
    <div className="workouts-admin">
                {workoutLibraryNotice && <p className="history-notice" role="status">{workoutLibraryNotice}</p>}
                {completedCyclePlans.some(([name]) => prescriptionStudents.some(item => item.name === name)) && <div className="cycle-alert"><span aria-hidden="true">!</span><div><strong>Ciclos concluídos</strong><div className="cycle-alert-actions">{completedCyclePlans.filter(([name]) => prescriptionStudents.some(item => item.name === name)).map(([name]) => <button type="button" key={name} onClick={() => { setView("prescribe"); focusPrescriptionStudent(name); }}>{name} aguarda nova prescrição</button>)}</div></div></div>}
                <div className="gr-subtabs gr-chips" role="group" aria-label="Seções de Treinos"><button type="button" className="gr-chip" aria-pressed={view === "prescribe"} onClick={() => setView("prescribe")}>Prescrever</button><button type="button" className="gr-chip" aria-pressed={view === "library"} onClick={() => setView("library")}>Biblioteca <b>{workoutLibrary.length}</b></button></div>
                {view === "prescribe" && <>
                <form className="sequence-prescription" onSubmit={prescribeCycles}>
                  <div className="prescription-heading"><div><h2 className="gr-pt">Montar sequência de treinos</h2><small>Escolha de 1 a 4 treinos. A ordem selecionada define A, B, C e D.</small></div><div className="sequence-summary"><small>Sequência atual</small><strong>{cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : "—"}</strong></div></div>
                  {prescriptionStudents.length ? <><div className="prescription-fields"><label>Praticante<select value={cyclePrescription.student} onChange={e => selectPrescriptionStudent(e.target.value)}>{prescriptionStudents.map(item=><option key={item.name}>{item.name}</option>)}</select></label><label>Número de ciclos<input type="number" min="1" max="20" value={cyclePrescription.totalCycles} onChange={e=>{markPrescriptionEdited();setCyclePrescription({...cyclePrescription,totalCycles:Number(e.target.value)})}} /></label></div>
                  <div className="workout-picker">
                    <div className="list-heading"><strong>Selecione os treinos da sequência</strong><small>{cyclePrescription.workoutIds.length}/4 escolhidos</small></div>
                    <div className="prescription-picker-controls"><label>Buscar treino<input ref={prescriptionSearchRef} type="search" value={prescriptionSearch} onChange={event => setPrescriptionSearch(event.target.value)} placeholder="Buscar por nome" /></label><button type="button" className="secondary" disabled={!prescriptionSearch} onClick={() => setPrescriptionSearch("")}>Limpar busca</button><label>Nível<select value={prescriptionTier} onChange={event => setPrescriptionTier(event.target.value as WorkoutTier | "all")}><option value="all">Todos os níveis</option>{workoutTiers.map(tier => <option key={tier.value} value={tier.value}>{tier.label}</option>)}</select></label></div>
                    {selectedPickerWorkouts.length > 0 && <><h4 className="picker-group-heading">Selecionados na ordem A–D</h4><div className="workout-picker-grid">{selectedPickerWorkouts.map((workout, index) => <button type="button" className="selected" aria-pressed={true} key={workout.id} onClick={() => togglePrescriptionWorkout(workout.id)}><span>{workoutLetters[index]}</span><div><strong title={workout.name}>{workout.name}</strong><small>{workoutTierMeta(normalizeWorkoutTier(workout.tier)).label} · {workout.blocks.length} blocos · {workout.blocks.reduce((sum, block) => sum + block.exercises.length, 0)} exercícios{currentPrescriptionPlan?.workoutIds.includes(workout.id) ? " · Na prescrição atual" : ""}</small></div><b>Selecionado</b></button>)}</div></>}
                    <h4 className="picker-group-heading">Outros treinos</h4>
                    {filteredPickerWorkouts.length ? <div className="workout-picker-grid">{filteredPickerWorkouts.map(workout => <button type="button" aria-pressed={false} key={workout.id} onClick={() => togglePrescriptionWorkout(workout.id)}><span>+</span><div><strong title={workout.name}>{workout.name}</strong><small>{workoutTierMeta(normalizeWorkoutTier(workout.tier)).label} · {workout.blocks.length} blocos · {workout.blocks.reduce((sum, block) => sum + block.exercises.length, 0)} exercícios{currentPrescriptionPlan?.workoutIds.includes(workout.id) ? " · Na prescrição atual" : ""}</small></div><b>Adicionar</b></button>)}</div> : <p className="picker-empty" role="status">Nenhum treino encontrado para a busca e o nível selecionados.</p>}
                  </div>
                  {cyclePrescription.workoutIds.length > 0 && <div className="sequence-order"><small>Ordem da sequência</small><div>{cyclePrescription.workoutIds.map((id,index) => { const workout=workoutLibrary.find(item=>item.id===id); return <span key={id}><b>{workoutLetters[index]}</b><em>{workout?.name || "Treino"}</em><i><button type="button" aria-label={`Mover ${workout?.name} para a esquerda`} disabled={index===0} onClick={()=>movePrescriptionWorkout(index,-1)}>←</button><button type="button" aria-label={`Mover ${workout?.name} para a direita`} disabled={index===cyclePrescription.workoutIds.length-1} onClick={()=>movePrescriptionWorkout(index,1)}>→</button></i></span> })}</div></div>}
                  <div className="prescription-actions"><p><strong>{cyclePrescription.student}</strong> · {cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : "Sem treinos"} · {cyclePrescription.totalCycles} ciclos × {cyclePrescription.workoutIds.length} treinos = <strong>{cyclePrescription.totalCycles*cyclePrescription.workoutIds.length} sessões</strong></p><button type="button" className="secondary" disabled={!cyclePrescription.workoutIds.length} onClick={clearPrescriptionSequence}>Limpar sequência</button><button ref={prescriptionSubmitRef} className="primary" type="submit" disabled={!cyclePrescription.student || cyclePrescription.workoutIds.length===0}>Prescrever sequência {cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : ""}</button></div>
                  {prescriptionNotice && <div className="prescription-sync-confirmation" role="status" aria-live="polite"><span>✓</span><div><strong>Prescrição sincronizada</strong><small>{prescriptionNotice}</small></div></div>}</> : <div className="counselor-empty"><strong>{relevantPrescriptionConflicts ? "Praticantes indisponíveis por conflito de responsabilidade" : currentRole === "guild-master" ? "Nenhum praticante disponível para o Mestre" : "Nenhum praticante vinculado a este Conselheiro"}</strong><small>{currentRole === "guild-master" ? "Os praticantes vinculados a Conselheiros ativos permanecem disponíveis nas áreas de supervisão." : "O Mestre da Guilda precisa criar um vínculo antes que este Conselheiro possa prescrever treinos."} A Biblioteca geral permanece disponível abaixo.</small></div>}
                </form>
                <div className="section-toolbar prescription-section-title"><div><strong>Prescrições em andamento</strong><small>Progresso das sequências atuais</small></div></div><div className="student-cycle-list">{accessibleAdminStudents.map(item=>{ const rawPlan=cyclePlans[item.name]; if(!rawPlan) return null; const plan=normalizeCyclePlan(rawPlan); const count=plan.workoutIds.length; const total=plan.totalCycles*count; const nextIndex=plan.completed.length%count; const nextId=plan.workoutIds[nextIndex]; const nextTemplate=plan.workoutSnapshots?.[nextId] || workoutLibrary.find(workout=>workout.id===nextId) || workoutQuarantine.find(entry=>entry.workout.id===nextId)?.workout || workoutArchiveSnapshots[nextId]; const archived=!workoutLibrary.some(workout=>workout.id===nextId) && Boolean(nextTemplate); return <div key={item.name}><strong>{item.name} · {sequenceLabel(count)}</strong><span>{Math.min(plan.completed.length,total)} / {total} treinos</span><progress max={total} value={plan.completed.length} /><small>{plan.completed.length >= total ? "Ciclo concluído · prescrever novos treinos" : `Próximo: ${workoutLetters[nextIndex]} · ${nextTemplate?.name || "Treino"}${archived ? " · modelo arquivado" : ""}`}</small></div>})}</div>
                </>}
                {view === "library" && <>
                <div className="section-toolbar"><div><strong>{workoutQuarantineView ? "Quarentena de treinos" : "Biblioteca de treinos"}</strong><small>{workoutQuarantineView ? "Restaure modelos ou exclua definitivamente os não essenciais" : "Crie modelos universais com blocos, voltas, exercícios e repetições"}</small></div><span className="workout-quarantine-toolbar">{currentRole === "guild-master" && <button type="button" className="secondary" onClick={() => setWorkoutQuarantineView(!workoutQuarantineView)}>{workoutQuarantineView ? "Voltar à Biblioteca" : `Quarentena (${workoutQuarantine.length})`}</button>}{!workoutQuarantineView && <button className="primary" onClick={() => openWorkoutBuilder()}>+ Novo treino</button>}</span></div>
                {workoutQuarantineView ? <div className="workout-quarantine-grid">{workoutQuarantine.length ? workoutQuarantine.map(entry => <article className="workout-quarantine-card" key={entry.workout.id}><header><div><small>Arquivado em {new Date(entry.archivedAt).toLocaleDateString("pt-BR")}</small><strong>{entry.workout.name}</strong></div><em className={`workout-tier-badge ${normalizeWorkoutTier(entry.workout.tier)}`}>{workoutTierMeta(normalizeWorkoutTier(entry.workout.tier)).label}</em></header><p>{entry.workout.blocks.length} blocos · {entry.workout.blocks.reduce((total,block)=>total+block.exercises.length,0)} exercícios · ID preservado</p>{entry.essential && <strong className="archived-model">Treino essencial · exclusão permanente protegida</strong>}<footer><button type="button" className="secondary" onClick={() => restoreQuarantinedWorkout(entry.workout.id)}>Restaurar treino</button><button type="button" className="remove-button" disabled={entry.essential} onClick={() => { setPendingWorkoutPermanentDelete(entry.workout.id); setWorkoutDeleteConfirmation(""); }}>Excluir permanentemente</button></footer></article>) : <div className="quarantine-empty"><strong>A quarentena está vazia</strong></div>}</div> : <>
                <div className="workout-tier-filter" role="group" aria-label="Filtrar biblioteca por nível do treino">
                  {workoutTiers.map(tier => {
                    const active = workoutTierFilter === tier.value;
                    const count = workoutLibrary.filter(workout => normalizeWorkoutTier(workout.tier) === tier.value).length;
                    return <button type="button" className={`${tier.value} ${active ? "active" : ""}`} aria-pressed={active} title={tier.description} key={tier.value} onClick={() => setWorkoutTierFilter(active ? "all" : tier.value)}><span><strong>{tier.label}</strong><small>{tier.description}</small></span><b>{count}</b></button>;
                  })}
                  <p>{workoutTierFilter === "all" ? "Todos os níveis estão visíveis." : `Exibindo somente treinos ${workoutTierMeta(workoutTierFilter).label}. Clique novamente no nível ativo para ver todos.`}</p>
                </div>
                {visibleWorkoutLibrary.length ? <div className="workout-library-grid">{visibleWorkoutLibrary.map((workout,index) => { const tier=normalizeWorkoutTier(workout.tier); const exerciseCount=workout.blocks.reduce((sum,block)=>sum+block.exercises.length,0); const inUse=workoutInUse(workout.id); return <article className={`tier-${tier}`} key={workout.id}><header><span>{String(index+1).padStart(2,"0")}</span><div><strong>{workout.name}</strong><small>Treino universal{inUse ? " · em prescrição" : ""}</small></div><em className={`workout-tier-badge ${tier}`}>{workoutTierMeta(tier).label}</em></header><div className="template-stats"><span><b>{workout.blocks.length}</b> blocos</span><span><b>{exerciseCount}</b> exercícios</span></div><div className="template-blocks">{workout.blocks.map((block,blockIndex)=><p key={block.id}><b>{blockIndex+1}</b><span>{block.name}</span><small>{block.rounds} {Number(block.rounds)===1?"volta":"voltas"} · {block.exercises.length} {block.exercises.length===1?"exercício":"exercícios"}</small></p>)}</div><footer><button type="button" className="secondary workout-preview-button" aria-label={`Visualizar ${workout.name}`} onClick={()=>setPreviewWorkout(workout)}>Visualizar</button><button type="button" className="secondary" onClick={()=>openWorkoutBuilder(workout)}>Editar</button><MoreMenu label={`Mais ações para ${workout.name}`}><button type="button" className="duplicate-workout-button" aria-label={`Duplicar ${workout.name}`} onClick={()=>duplicateWorkout(workout)}>Duplicar</button><button type="button" className="remove-button" title="Enviar treino para a quarentena" onClick={()=>removeWorkout(workout.id)}>Remover treino</button></MoreMenu></footer></article> })}</div> : <div className="workout-tier-empty"><span>◇</span><strong>Nenhum treino neste nível</strong><small>Crie um novo treino ou escolha outro selo da biblioteca.</small></div>}</>}
                </>}
              </div>
  );
}
