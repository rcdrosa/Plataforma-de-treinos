"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { PractitionerAnnualFrequency } from "../practitioners/AnnualFrequency";
import { LoadHistory } from "../practitioners/LoadHistory";
import { TrainingCalendar } from "../workout/TrainingCalendar";
import { XP_REWARDS } from "../../app/xp-progression.mjs";
import { workoutHistoryCompletion } from "../../app/partial-workout-completion.mjs";
import { prescriptionProgressLabel, recentWorkoutStatus } from "../../app/practitioner-experience-clarity.mjs";
import { workoutLetters } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Perfil: próximo treino, ciclo, frequência anual, histórico de cargas, calendário e últimos treinos.
export function PractitionerProfileTab({ ctx }: { ctx: AppController }) {
  const {
    adminExercises,
    canSelectProjectedWorkout,
    chooseProjectedWorkout,
    currentRole,
    currentWorkout,
    cycleProjection,
    nextWorkoutLetter,
    openCompletedWorkoutRecord,
    recentWorkouts,
    setHighlightedHistoryId,
    setHistoryNotice,
    setPendingHistoryDelete,
    setProfileTab,
    student,
    studentCycle,
    studentMemoryId,
    studentSequence,
    studentWorkoutCount,
    studentWorkoutHistory,
    totalCycleWorkouts,
  } = ctx;
  return (
    (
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
            )
  );
}
