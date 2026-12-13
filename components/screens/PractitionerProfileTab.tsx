"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { Fragment, useMemo, useRef, useState } from "react";
import { LoadHistory } from "../practitioners/LoadHistory";
import { TrainingCalendar } from "../workout/TrainingCalendar";
import { XP_REWARDS } from "../../app/xp-progression.mjs";
import { buildAnnualFrequency } from "../../app/annual-frequency.mjs";
import { buildLoadHistory } from "../../app/load-history.mjs";
import { workoutHistoryCompletion } from "../../app/partial-workout-completion.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

const WEEKDAY_LETTERS = ["D", "S", "T", "Q", "Q", "S", "S"];
const civil = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const shortDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const ordinal = (value: number) => `${value}º`;
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const loadLabel = (value: number, unit: string) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}${unit && unit !== "sem unidade" ? ` ${unit}` : ""}`;

// Aba Perfil: próximo treino com a sequência, semana, frequência, cargas, calendário e últimos treinos.
export function PractitionerProfileTab({ ctx }: { ctx: AppController }) {
  const {
    adminExercises,
    canSelectProjectedWorkout,
    chooseProjectedWorkout,
    currentBlocks,
    currentRole,
    currentWorkout,
    cycleProjection,
    nextWorkoutLetter,
    openCompletedWorkoutRecord,
    setHighlightedHistoryId,
    setHistoryNotice,
    setPendingHistoryDelete,
    setProfileTab,
    studentCycle,
    studentMemoryId,
    studentSequence,
    studentWorkoutCount,
    studentWorkoutHistory,
    totalCycleWorkouts,
  } = ctx;
  const sequenceRef = useRef<HTMLDivElement>(null);
  const [showLoadDetails, setShowLoadDetails] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState<any>(null);
  const now = useMemo(() => new Date(), []);
  const year = now.getFullYear();
  const frequency = useMemo(() => buildAnnualFrequency(studentWorkoutHistory, year), [studentWorkoutHistory, year]);
  const loads = useMemo(() => buildLoadHistory(studentWorkoutHistory, { exerciseCatalog: adminExercises }), [studentWorkoutHistory, adminExercises]);
  // Semana atual (domingo a sábado): dias com treino concluído.
  const week = useMemo(() => {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const days = Array.from({ length: 7 }, (_, index) => civil(new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)));
    const trained = new Set(studentWorkoutHistory.map((entry: any) => entry.date).filter((date: string) => days.includes(date)));
    const count = studentWorkoutHistory.filter((entry: any) => days.includes(entry.date)).length;
    return { days, trained, count, today: civil(now) };
  }, [studentWorkoutHistory, now]);
  // Cargas: as 3 com registro mais recente, comparando a última com a anterior.
  const latestLoads = useMemo(() => loads.exercises.flatMap((exercise: any) => exercise.units.map((series: any) => ({ exercise, series })))
    .sort((a: any, b: any) => String(b.series.latest.completedAt).localeCompare(String(a.series.latest.completedAt)))
    .slice(0, 3)
    .map(({ exercise, series }: any) => {
      const previous = series.points.at(-2);
      const delta = previous ? series.latest.value - previous.value : null;
      return { key: `${exercise.key}:${series.unit}`, name: exercise.name, value: loadLabel(series.latest.value, series.unitLabel), delta, deltaLabel: delta === null ? "primeira" : delta === 0 ? "igual" : `${delta > 0 ? "+" : "−"}${loadLabel(Math.abs(delta), series.unitLabel)}`, recordId: series.latest.recordId };
    }), [loads]);
  const recent = studentWorkoutHistory.slice(0, 5);
  const exerciseCount = currentBlocks.reduce((total: number, block: any) => total + block.exercises.length, 0);
  const position = Math.min(studentCycle.completed.length + 1, totalCycleWorkouts);
  const anySelected = cycleProjection.items.some((item: any) => item.selected);
  const maxWeek = Math.max(1, ...frequency.weeks.map((item: any) => item.count));
  const openHistory = (recordId: string, notice: string) => { setPendingHistoryDelete(null); setProfileTab("history"); setHighlightedHistoryId(recordId); setHistoryNotice(notice); };
  const focusSequence = () => { const target = sequenceRef.current?.querySelector<HTMLButtonElement>("button.gr-sq:not(.done)"); target?.focus(); };

  return (
              <div className="profile-home gr-profile gr-rise">
                <section className="cycle-progress gr-panel hl gr-next" aria-labelledby="gr-next-title">
                  {cycleProjection.nextWorkoutId ? <>
                    <div className="gr-next-copy">
                      <p className="gr-mute gr-xs">Próximo treino · {ordinal(position)} de {totalCycleWorkouts} na sequência {studentSequence}</p>
                      <h2 id="gr-next-title" className="gr-title">Treino {nextWorkoutLetter} · {currentWorkout.name}</h2>
                      <p className="gr-mute gr-next-meta">{plural(currentBlocks.length, "bloco", "blocos")} · {plural(exerciseCount, "exercício", "exercícios")}</p>
                    </div>
                    <div className="gr-next-actions">
                      <button type="button" className="primary gr-btn-lg" onClick={()=>setProfileTab("training")}>Iniciar treino {nextWorkoutLetter}</button>
                      {canSelectProjectedWorkout && <button type="button" className="secondary" onClick={focusSequence}>Escolher outro treino</button>}
                    </div>
                  </> : <div className="gr-next-copy"><h2 id="gr-next-title" className="gr-title">Prescrição concluída</h2><p className="gr-mute gr-next-meta">Não há outro treino disponível neste ciclo.</p></div>}
                  <div className="gr-seq cycle-grid" ref={sequenceRef} style={{"--cycle-count":studentWorkoutCount} as React.CSSProperties} aria-label={`Sequência ${studentSequence}: ${studentCycle.completed.length} de ${totalCycleWorkouts} sessões feitas`} role="group">
                    {Array.from({length:studentCycle.totalCycles},(_,cycleIndex) => <Fragment key={cycleIndex}>{cycleIndex>0&&<span className="gr-sq-gap" aria-hidden="true" />}{cycleProjection.items.slice(cycleIndex*studentWorkoutCount,(cycleIndex+1)*studentWorkoutCount).map((item:any,itemIndex:number) => {
                      const projectionIndex=cycleIndex*studentWorkoutCount+itemIndex;
                      if(item.kind==="completed")return <button type="button" className="gr-sq done complete" key={item.sessionId} onClick={() => openCompletedWorkoutRecord(item.completion, item.originalIndex)} aria-label={`Abrir registro do treino ${item.letter} concluído em ${new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR")}`}>{item.letter}</button>;
                      const isNow=item.selected||(item.recommended&&!anySelected);
                      const label=item.selected?`Treino ${item.letter} escolhido como próximo`:`Escolher treino ${item.letter} como próximo`;
                      return canSelectProjectedWorkout?<button type="button" className={`gr-sq cycle-future ${isNow?"now":""} ${item.recommended?"next":""} ${item.selected?"selected":""}`} key={`${item.workoutId}-${projectionIndex}`} onClick={()=>chooseProjectedWorkout(item.workoutId)} aria-label={label} aria-current={item.selected?"step":undefined}>{item.letter}</button>:<span className={`gr-sq cycle-future ${isNow?"now":""}`} key={`${item.workoutId}-${projectionIndex}`} aria-label={item.letter}>{item.letter}</span>;
                    })}</Fragment>)}
                  </div>
                  <p className="cycle-history-hint gr-mute gr-xs">Toque numa sessão para escolher o treino. Sessões feitas abrem o registro.</p>
                </section>

                <div className="gr-profile-row3">
                  <section className="gr-panel gr-week" aria-labelledby="gr-week-title">
                    <h2 id="gr-week-title" className="gr-pt">Esta semana</h2>
                    <p className="gr-week-count"><b className="gr-num">{week.count}</b> <span className="gr-mute">{week.count === 1 ? "treino" : "treinos"}</span></p>
                    <div className="gr-dots" role="list" aria-label="Dias desta semana">{week.days.map((day, index) => <i key={day} role="listitem" className={week.trained.has(day) ? "on" : day === week.today ? "now" : ""} aria-label={`${WEEKDAY_LETTERS[index]}: ${week.trained.has(day) ? "treinou" : day === week.today ? "hoje" : "sem treino"}`}>{WEEKDAY_LETTERS[index]}</i>)}</div>
                  </section>

                  <section className="gr-panel gr-frequency annual-frequency bars-only" aria-labelledby="annual-frequency-profile">
                    <h2 id="annual-frequency-profile" className="gr-pt">Frequência {frequency.total > 0 && <small>{plural(frequency.total, "treino", "treinos")} em {year}</small>}</h2>
                    {frequency.total === 0 ? <p className="gr-empty">Seus treinos concluídos aparecem aqui.</p> : <>
                      <div className="gr-minibars" aria-label={`Treinos por semana em ${year}`}>{frequency.weeks.map((item: any) => <button type="button" key={item.start} className={`gr-minibar ${item.count ? "on" : ""}`} style={{height:`${Math.max(6, Math.round(item.count / maxWeek * 100))}%`}} aria-label={`Semana de ${shortDate(item.start)} a ${shortDate(item.end)}: ${plural(item.count, "treino", "treinos")}`} onClick={() => setSelectedWeek(item)} onFocus={() => setSelectedWeek(item)} />)}</div>
                      <div className="gr-minibars-axis gr-mute gr-xs" aria-hidden="true"><span>jan</span><span>jun</span><span>dez</span></div>
                      {selectedWeek && <p className="gr-mute gr-xs gr-week-detail" role="status">{shortDate(selectedWeek.start)} a {shortDate(selectedWeek.end)}: {plural(selectedWeek.count, "treino concluído", "treinos concluídos")}</p>}
                    </>}
                  </section>

                  {currentRole!=="counselor"&&<section className="gr-panel gr-loads" aria-labelledby="gr-loads-title">
                    <h2 id="gr-loads-title" className="gr-pt">Cargas {latestLoads.length > 0 && <small>última vs. anterior</small>}</h2>
                    {latestLoads.length === 0 ? <p className="gr-empty">Nenhuma carga registrada. Anote a carga no Treino de hoje.</p> : <>
                      {latestLoads.map((item: any) => <div className="gr-row" key={item.key}><div className="g"><b>{item.name}</b></div><span className="gr-val">{item.value}</span><span className={`gr-xs gr-delta ${item.delta === null || item.delta === 0 ? "gr-eq" : item.delta > 0 ? "gr-up" : "gr-dn"}`}>{item.delta === null ? "" : item.delta > 0 ? "▲ " : item.delta < 0 ? "▼ " : "= "}{item.deltaLabel}</span></div>)}
                      <button type="button" className="gr-link gr-loads-more" aria-expanded={showLoadDetails} onClick={() => setShowLoadDetails(value => !value)}>{showLoadDetails ? "Ocultar histórico de cargas" : "Ver histórico de cargas"}</button>
                    </>}
                  </section>}
                </div>
                {showLoadDetails && (currentRole!=="counselor"&&<LoadHistory key={studentMemoryId} records={studentWorkoutHistory} exerciseCatalog={adminExercises} scopeKey={studentMemoryId} onOpenRecord={recordId=>{setProfileTab("history");setHighlightedHistoryId(recordId);setHistoryNotice("Registro aberto a partir do histórico de cargas.");}} />)}

                <div className="profile-columns gr-profile-row2">
                  <div className="gr-panel gr-calendar"><TrainingCalendar entries={studentWorkoutHistory} /></div>
                  <section className="recent-workouts gr-panel" aria-labelledby="gr-recent-title"><h2 id="gr-recent-title" className="gr-pt">Últimos treinos {recent.length > 0 && <button type="button" className="gr-link" onClick={()=>{setPendingHistoryDelete(null);setProfileTab("history");setHighlightedHistoryId(null);setHistoryNotice("");}}>ver registro</button>}</h2>{recent.length ? recent.map((entry,index) => <button type="button" className="recent-workout-entry gr-row" key={`${entry.date}-${entry.workoutId}-${index}`} onClick={()=>openHistory(entry.id,"Registro aberto a partir dos últimos treinos.")}><span className="gr-chip">{shortDate(entry.date)}</span><span className="g"><b>{entry.letter} · {entry.workoutName}</b></span>{workoutHistoryCompletion(entry).kind==="partial"&&<span className="gr-chip">parcial</span>}<span className="gr-xp">+{XP_REWARDS.workout.toLocaleString("pt-BR")} XP</span></button>) : <p className="gr-empty">Nenhum treino concluído ainda.</p>}</section>
                </div>
              </div>
  );
}
