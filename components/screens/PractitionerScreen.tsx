"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { GameAvatar } from "../shared/GameAvatar";
import { PractitionerAnnualFrequency } from "../practitioners/AnnualFrequency";
import { LoadHistory } from "../practitioners/LoadHistory";
import { PractitionerWorkoutHistory } from "../practitioners/PractitionerWorkoutHistory";
import { CURRENT_SEASON } from "../../app/season-config.mjs";
import { TrainingCalendar } from "../workout/TrainingCalendar";
import { splitExerciseLoad, validateExerciseLoadNumber } from "../../app/exercise-load.mjs";
import { formatExercisePrescription } from "../../app/exercise-prescription.mjs";
import { EXERCISE_NOTE_MAX_LENGTH, exerciseNoteFor } from "../../app/exercise-notes.mjs";
import { PractitionerAchievementGallery } from "../achievements/PractitionerAchievementGallery";
import { PractitionerEarnedEmblems } from "../achievements/PractitionerEarnedEmblems";
import { XP_REWARDS } from "../../app/xp-progression.mjs";
import { workoutHistoryCompletion } from "../../app/partial-workout-completion.mjs";
import { executionLoadSubmissionAllowed, prescriptionProgressLabel, recentWorkoutStatus } from "../../app/practitioner-experience-clarity.mjs";
import { WorkoutLoadHistoryStrip } from "../workout/WorkoutLoadHistoryStrip";
import { workoutLetters } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

// Tela do Praticante: painel do personagem e abas Perfil, Treino de hoje, Registros e Conquistas.
export function PractitionerScreen({ ctx }: { ctx: AppController }) {
  const {
    achievementGalleryModel,
    achievementGalleryVisible,
    achievementShowcaseModel,
    adminExercises,
    blockCompletion,
    canSelectProjectedWorkout,
    chooseProjectedWorkout,
    closeExerciseNote,
    completedBlocks,
    completionNotice,
    currentBlocks,
    currentRole,
    currentWorkout,
    currentWorkoutArchived,
    currentWorkoutChanges,
    currentWorkoutTier,
    cycleProjection,
    deleteExerciseNote,
    doneBlocks,
    editingExerciseNotes,
    editingLoad,
    exerciseNoteDrafts,
    exerciseNotes,
    highlightedHistoryId,
    historyDeleteTriggerRef,
    historyNotice,
    historyStorage,
    levelXpTarget,
    loadDraft,
    loadEditButtons,
    loadHistoryForExercise,
    nextWorkoutLetter,
    noteKeyFor,
    openCompletedWorkoutRecord,
    openExerciseEditor,
    openExerciseNote,
    persistExerciseNote,
    preferredExerciseLoad,
    profileTab,
    progress,
    recentWorkouts,
    saveExerciseLoad,
    setDoneBlocks,
    setEditingLoad,
    setExerciseNoteDrafts,
    setHadCoffee,
    setHadTea,
    setHighlightedHistoryId,
    setHistoryDeleteConfirmation,
    setHistoryDeleteStep,
    setHistoryNotice,
    setLoadDraft,
    setPendingHistoryDelete,
    setProfileTab,
    setShowWorkoutCompletionConfirmation,
    student,
    studentAvatarStage,
    studentCycle,
    studentMemoryId,
    studentSequence,
    studentWorkoutCount,
    studentWorkoutHistory,
    totalCycleWorkouts,
    totalWorkouts,
    totalXp,
    xpProgress,
    xpView,
  } = ctx;
  return (
    <section className="workout-screen page-enter">
          <aside className="character-panel">
            <GameAvatar classId={"classId" in student ? student.classId : undefined} className={student.className} gender={student.avatarGender} level={student.level} size="hero" context="profile" />
            <p className="eyebrow">PRATICANTE</p>
            <h2>{student.name}</h2>
            <p className="class-name">{student.className} · Nível {student.level}</p>
            <span className="avatar-evolution-chip">Avatar {studentAvatarStage}/{CURRENT_SEASON.avatarStageCount} · {studentAvatarStage < CURRENT_SEASON.avatarStageCount ? `próxima evolução no nível ${studentAvatarStage * CURRENT_SEASON.levelsPerAvatarStage + 1}` : "evolução máxima"}</span>
            <div className="xp-label"><span>Experiência</span><b>{xpView.isMaxLevel?`${totalXp.toLocaleString("pt-BR")} XP · ${xpView.maxLevelLabel}`:`${xpView.xp.toLocaleString("pt-BR")} / ${levelXpTarget?.toLocaleString("pt-BR")} XP · ${totalXp.toLocaleString("pt-BR")} XP total`}</b></div>
            {!xpView.isMaxLevel&&<div className="xp-bar"><span style={{width:`${xpProgress}%`}} /></div>}
            <div className="workout-counter"><span>Treinos realizados</span><strong>{totalWorkouts}</strong><small>{XP_REWARDS.workout.toLocaleString("pt-BR")} XP por treino</small></div>
            <PractitionerEarnedEmblems model={achievementShowcaseModel} onOpenGallery={achievementGalleryVisible?()=>setProfileTab("achievements"):undefined} />
          </aside>

          <div className={`quest-panel ${profileTab === "training" ? `workout-tier-view ${currentWorkoutTier}` : ""}`}>
            <nav className="profile-tabs" aria-label="Perfil do praticante">
              <button className={profileTab === "profile" ? "active" : ""} onClick={() => { setProfileTab("profile"); setHighlightedHistoryId(null); }}>Perfil</button>
              <button className={profileTab === "training" ? "active" : ""} onClick={() => setProfileTab("training")}>Treino de hoje</button>
              <button className={profileTab === "history" ? "active" : ""} onClick={() => { setProfileTab("history"); setHighlightedHistoryId(null); setHistoryNotice(""); }}>Registro de treinos</button>
              {achievementGalleryVisible && <button className={profileTab === "achievements" ? "active" : ""} onClick={() => { setProfileTab("achievements"); setHighlightedHistoryId(null); }}>Galeria de Conquistas</button>}
            </nav>
            {profileTab === "profile" ? (
              <div className="profile-home">
                <section className="cycle-progress">
                  <div className="next-workout-card"><div><p className="eyebrow">PRÓXIMO TREINO</p>{cycleProjection.nextWorkoutId?<><h2>{nextWorkoutLetter} — {currentWorkout.name}</h2><p>Posição {Math.min(studentCycle.completed.length+1,totalCycleWorkouts)} de {totalCycleWorkouts} na prescrição</p></>:<><h2>Prescrição concluída</h2><p>Não há outro treino disponível neste ciclo.</p></>}</div>{cycleProjection.nextWorkoutId&&<button type="button" className="primary" onClick={()=>setProfileTab("training")}>Iniciar próximo treino</button>}</div>
                  <div className="cycle-title"><div><p className="eyebrow">CICLO DE TREINO</p><h2>Sequência {studentSequence}</h2></div><strong>{prescriptionProgressLabel(studentCycle.completed.length,totalCycleWorkouts)}</strong></div>
                  <div className="cycle-grid" style={{"--cycle-count":studentWorkoutCount} as React.CSSProperties}>
                    <div className="cycle-grid-head"><span>Ordem</span>{workoutLetters.slice(0,studentWorkoutCount).map((_,index) => <b key={index}>{index+1}</b>)}</div>
                    {Array.from({length:studentCycle.totalCycles},(_,cycleIndex) => <div className="cycle-row" key={cycleIndex}><span>{cycleIndex+1}</span>{cycleProjection.items.slice(cycleIndex*studentWorkoutCount,(cycleIndex+1)*studentWorkoutCount).map((item:any,itemIndex:number) => {
                      const projectionIndex=cycleIndex*studentWorkoutCount+itemIndex;
                      if(item.kind==="completed")return <button type="button" className="complete" key={item.sessionId} onClick={() => openCompletedWorkoutRecord(item.completion, item.originalIndex)} aria-label={`Abrir registro do treino ${item.letter} concluído em ${new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR")}`}><b>{item.letter}</b><small>{new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</small><em>↗</em></button>;
                      const label=item.selected?`Treino ${item.letter} escolhido como próximo`:`Escolher treino ${item.letter} como próximo`;
                      return canSelectProjectedWorkout?<button type="button" className={`cycle-future ${item.recommended?"next":""} ${item.selected?"selected":""}`} key={`${item.workoutId}-${projectionIndex}`} onClick={()=>chooseProjectedWorkout(item.workoutId)} aria-label={label} aria-current={item.selected?"step":undefined}><b>{item.letter}</b><small>{item.selected?"escolhido":"disponível"}</small></button>:<i className={`cycle-future ${item.recommended?"next":""} ${item.selected?"selected":""}`} key={`${item.workoutId}-${projectionIndex}`}><b>{item.letter}</b><small>{item.selected?"escolhido":"disponível"}</small></i>;
                    })}</div>)}
                  </div>
                  <p className="cycle-history-hint">Treinos futuros podem ser escolhidos livremente. Concluídos abrem o registro original da sessão.</p>
                </section>
                <PractitionerAnnualFrequency records={studentWorkoutHistory} practitionerName={student.name} showCalendar={false} />
                {currentRole!=="counselor"&&<LoadHistory key={studentMemoryId} records={studentWorkoutHistory} exerciseCatalog={adminExercises} scopeKey={studentMemoryId} onOpenRecord={recordId=>{setProfileTab("history");setHighlightedHistoryId(recordId);setHistoryNotice("Registro congelado aberto a partir do histórico de cargas.");}} />}
                <div className="profile-columns">
                  <TrainingCalendar entries={studentWorkoutHistory} />
                  <section className="recent-workouts"><div className="calendar-heading"><strong>Últimos treinos</strong><small>atividades recentes</small></div>{recentWorkouts.length ? recentWorkouts.map((entry,index) => {const completion=workoutHistoryCompletion(entry);return <button type="button" className="recent-workout-entry" key={`${entry.date}-${entry.workoutId}-${index}`} onClick={()=>{setPendingHistoryDelete(null);setProfileTab("history");setHighlightedHistoryId(entry.id);setHistoryNotice("Registro congelado aberto a partir dos últimos treinos.");}}><span>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}</span><div><strong>{entry.letter} · {entry.workoutName}</strong><small>{recentWorkoutStatus(entry,completion)} · +{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</small></div><em aria-hidden="true">↗</em></button>}) : <p className="empty-message">Nenhum treino registrado.</p>}</section>
                </div>
              </div>
            ) : profileTab === "achievements" ? (
              <PractitionerAchievementGallery model={achievementGalleryModel} />
            ) : profileTab === "history" ? (
              <PractitionerWorkoutHistory
                entries={studentWorkoutHistory}
                storage={historyStorage}
                notice={historyNotice}
                highlightedId={highlightedHistoryId}
                onDelete={(entry,button)=>{historyDeleteTriggerRef.current=button;setPendingHistoryDelete(entry.id);setHistoryDeleteStep("initial");setHistoryDeleteConfirmation("");setHistoryNotice("")}}
              />
            ) : (<>
            <div className="quest-heading">
              <div><p className="eyebrow">TREINO DO DIA · SEQUÊNCIA {studentSequence}</p><h1>Treino {nextWorkoutLetter} · {currentWorkout.name}</h1><p>Conclua cada bloco depois de executar todas as voltas.</p>{currentWorkoutArchived && <strong className="archived-model">MODELO ARQUIVADO · prescrição existente preservada</strong>}</div>
              <div className="progress-ring" role="progressbar" aria-label={`${completedBlocks} de ${currentBlocks.length} blocos concluídos`} aria-valuemin={0} aria-valuemax={currentBlocks.length} aria-valuenow={completedBlocks} style={{"--progress": `${progress * 3.6}deg`} as React.CSSProperties}><span>{progress}%</span></div>
            </div>
            {completionNotice && <p className="history-notice" role="alert">{completionNotice}</p>}
            <div className="workout-action-bar" role="region" aria-label="Progresso e finalização do treino"><div><strong>{completedBlocks} de {currentBlocks.length} blocos concluídos</strong><span className="linear-progress" role="progressbar" aria-label="Progresso dos blocos" aria-valuemin={0} aria-valuemax={currentBlocks.length} aria-valuenow={completedBlocks}><i style={{width:`${progress}%`}} /></span></div><button className="primary" disabled={currentBlocks.length === 0} onClick={() => { setHadCoffee(false); setHadTea(false); setShowWorkoutCompletionConfirmation(true); }}>{blockCompletion.kind === "empty" ? "Encerrar ou abandonar" : <>Finalizar treino <b>+{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</b></>}</button></div>
            <div className="workout-block-list">
              {currentBlocks.map((block,blockIndex) => {
                const blockDone=doneBlocks.includes(block.id);
                const blockChanges=currentWorkoutChanges.filter(change => change.blockId === block.id);
                return <section className={`workout-block-card ${blockDone ? "block-done" : ""}`} aria-label={`${block.name}: ${blockDone?"bloco concluído":"bloco pendente"}`} key={block.id}>
                <header className="workout-block-header"><span className="block-code">{nextWorkoutLetter}{blockIndex+1}</span><div><small>BLOCO {blockIndex+1}</small><h3>{block.name}</h3><p>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</p>{blockDone&&<strong className="block-complete-status">Bloco concluído</strong>}</div><button type="button" className="block-complete-button" aria-pressed={blockDone} onClick={() => setDoneBlocks(blockDone ? doneBlocks.filter(id => id !== block.id) : [...new Set([...doneBlocks,block.id])])}>{blockDone ? "✓ Bloco concluído" : "Concluir bloco"}</button></header>
                <div className="block-exercises">{block.exercises.map((exercise,exerciseIndex) => {
                  const history=loadHistoryForExercise(exercise);
                  const loadHistoryStripId=`${block.id}:${exercise.id}`;
                  const current=preferredExerciseLoad(exercise);
                  const loadReference=current;
                  const loadParts=splitExerciseLoad(current || "0 kg");
                  const loadValidation=validateExerciseLoadNumber(loadDraft);
                  const canConfirmLoad=executionLoadSubmissionAllowed(loadDraft,loadValidation);
                  const exerciseNoteKeyValue=noteKeyFor(block.id,exercise.id);
                  const savedExerciseNote=exerciseNoteFor(exerciseNotes,exerciseNoteKeyValue);
                  const editingExerciseNote=editingExerciseNotes.includes(exerciseNoteKeyValue);
                  return <div className="block-exercise-row" key={exercise.id}>
                    <span className="exercise-order">{exerciseIndex+1}</span>
                    <div className="exercise-name"><strong>{exercise.name}</strong><small>{formatExercisePrescription(exercise)}</small><button type="button" className="exercise-edit-button" onClick={() => openExerciseEditor(block.id,exercise)}>Editar exercício</button></div>
                    <span className="load-editor">{editingLoad === exercise.id ? <form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmLoad) saveExerciseLoad(exercise,loadReference,loadHistoryStripId); }}><span className="load-number-field"><input autoFocus type="number" min="0" step="any" value={loadDraft} placeholder="Registrar carga" onChange={e => setLoadDraft(e.target.value)} aria-label={`Carga executada de ${exercise.name}`} /><b>{loadParts.reference || "kg"}</b></span>{!loadValidation.valid && loadDraft && <small className="field-error">{loadValidation.message}</small>}<span className="load-input-actions"><button type="button" className="secondary" onClick={() => { setEditingLoad(null); setLoadDraft(""); }}>Cancelar</button><button type="submit" disabled={!canConfirmLoad}>{loadDraft.trim() ? "Registrar para esta execução" : "Limpar nesta execução"}</button></span></form> : <span className="current-load"><small>CARGA EXECUTADA</small><b>{current || "Sem registro"}</b><button ref={node => { loadEditButtons.current[loadHistoryStripId] = node; }} title="Registrar a carga realmente utilizada nesta execução" onClick={() => { setEditingLoad(exercise.id); setLoadDraft(current ? splitExerciseLoad(current).number : ""); }}>{current ? "Alterar carga" : "Registrar carga"}</button></span>}
                      {history.length > 0 && <WorkoutLoadHistoryStrip exerciseId={loadHistoryStripId} exerciseName={exercise.name} history={history} />}
                    </span>
                    <aside className={`exercise-note ${savedExerciseNote ? "has-note" : ""}`}>
                      {editingExerciseNote ? <>
                        <label htmlFor={`exercise-note-${block.id}-${exercise.id}`}>Observação pessoal</label>
                        <textarea id={`exercise-note-${block.id}-${exercise.id}`} autoFocus maxLength={EXERCISE_NOTE_MAX_LENGTH} rows={3} value={exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote} onChange={event => setExerciseNoteDrafts(current => ({ ...current, [exerciseNoteKeyValue]: event.target.value }))} />
                        <small>{(exerciseNoteDrafts[exerciseNoteKeyValue] ?? savedExerciseNote).length}/{EXERCISE_NOTE_MAX_LENGTH}</small>
                        <span><button type="button" className="secondary" onClick={() => closeExerciseNote(exerciseNoteKeyValue)}>Cancelar</button><button type="button" onClick={() => persistExerciseNote(exerciseNoteKeyValue)}>Salvar</button></span>
                      </> : savedExerciseNote ? <>
                        <small>OBSERVAÇÃO PESSOAL</small><p>{savedExerciseNote}</p><span><button type="button" className="secondary" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>Editar</button><button type="button" className="exercise-note-delete" onClick={() => deleteExerciseNote(exerciseNoteKeyValue)}>Apagar</button></span>
                      </> : <button type="button" className="exercise-note-add" onClick={() => openExerciseNote(exerciseNoteKeyValue)}>+ Observação</button>}
                    </aside>
                  </div>
                })}</div>
                {blockChanges.length > 0 && <div className="block-change-log" aria-label={`Alterações do bloco ${blockIndex+1}`}>
                  {blockChanges.map(change => <article key={change.id}><span aria-hidden="true">↻</span><div><small>EXERCÍCIO MODIFICADO PELO TREINADOR · {new Date(change.changedAt).toLocaleDateString("pt-BR")}</small><strong>{change.previousName} <b>→</b> {change.replacementName}</strong></div></article>)}
                </div>}
              </section> })}
            </div>

            </>)}
          </div>
        </section>
  );
}
