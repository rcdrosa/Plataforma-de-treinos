"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- interoperabilidade tipada com estruturas legadas persistidas */

import { Fragment, useMemo, useRef, useState } from "react";
import { HistoricoCargas } from "../../exercicios/componentes/HistoricoCargas";
import { CalendarioTreinos } from "../../acompanhamento/componentes/CalendarioTreinos";
import { XP_RECOMPENSAS } from "../../gamificacao/progressao-xp.mjs";
import { buildFrequenciaAnual } from "../../acompanhamento/frequencia-anual.mjs";
import { buildHistoricoCargas } from "../../exercicios/historico-cargas.mjs";
import { conclusaoHistoricoTreino } from "../../treinos/conclusao-parcial-treino.mjs";
import type { AppController } from "../../../app/hooks/use-app-controller";

const WEEKDAY_LETRAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const civil = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const shortDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const ordinal = (value: number) => `${value}º`;
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const cargaLabel = (value: number, unit: string) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}${unit && unit !== "sem unidade" ? ` ${unit}` : ""}`;

// Aba Perfil: próximo treino com a sequência, semana, frequência, cargas, calendário e últimos treinos.
export function AbaPerfilAluno({ ctx }: { ctx: AppController }) {
  const {
    adminExercicios,
    canSelectProjectedTreino,
    chooseProjectedTreino,
    currentBlocos,
    currentRole,
    currentTreino,
    cicloProjection,
    nextLetraTreino,
    openCompletedRegistroTreino,
    setHighlightedHistoricoId,
    setHistoricoNotice,
    setPendingHistoricoDelete,
    setAbaPerfil,
    cicloAluno,
    studentMemoryId,
    sequenciaAluno,
    treinoAlunoCount,
    historicoTreinosAlunos,
    totalTreinosCiclo,
    situacaoPrescricao,
  } = ctx;
  const aguardandoPrescricao = situacaoPrescricao.estado === "aguardando";
  // E5: plano todo feito. «Iniciar treino» só abria a aba Treino, que já mostra a mesma mensagem (não há treino a iniciar)
  const prescricaoEncerrada = situacaoPrescricao.estado === "encerrada";
  const sequenciaRef = useRef<HTMLDivElement>(null);
  const [showCargaDetails, setShowCargaDetails] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState<any>(null);
  const now = useMemo(() => new Date(), []);
  const year = now.getFullYear();
  const frequencia = useMemo(() => buildFrequenciaAnual(historicoTreinosAlunos, year), [historicoTreinosAlunos, year]);
  const cargas = useMemo(() => buildHistoricoCargas(historicoTreinosAlunos, { exerciseCatalog: adminExercicios }), [historicoTreinosAlunos, adminExercicios]);
  // Semana atual (domingo a sábado): dias com treino concluído.
  const week = useMemo(() => {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const days = Array.from({ length: 7 }, (_, index) => civil(new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)));
    const treinado = new Set(historicoTreinosAlunos.map((entry: any) => entry.date).filter((date: string) => days.includes(date)));
    const count = historicoTreinosAlunos.filter((entry: any) => days.includes(entry.date)).length;
    return { days, trained: treinado, count, today: civil(now) };
  }, [historicoTreinosAlunos, now]);
  // Cargas: as 3 com registro mais recente, comparando a última com a anterior.
  const latestCargas = useMemo(() => cargas.exercises.flatMap((exercicio: any) => exercicio.units.map((series: any) => ({ exercise: exercicio, series })))
    .sort((a: any, b: any) => String(b.series.latest.completedAt).localeCompare(String(a.series.latest.completedAt)))
    .slice(0, 3)
    .map(({ exercise: exercicio, series }: any) => {
      const previous = series.points.at(-2);
      const delta = previous ? series.latest.value - previous.value : null;
      return { key: `${exercicio.key}:${series.unit}`, name: exercicio.name, value: cargaLabel(series.latest.value, series.unitLabel), delta, deltaLabel: delta === null ? "primeira" : delta === 0 ? "igual" : `${delta > 0 ? "+" : "−"}${cargaLabel(Math.abs(delta), series.unitLabel)}`, recordId: series.latest.recordId };
    }), [cargas]);
  const recent = historicoTreinosAlunos.slice(0, 5);
  const exercicioCount = currentBlocos.reduce((total: number, bloco: any) => total + bloco.exercises.length, 0);
  const position = Math.min(cicloAluno.completed.length + 1, totalTreinosCiclo);
  const anySelected = cicloProjection.items.some((item: any) => item.selected);
  const maxWeek = Math.max(1, ...frequencia.weeks.map((item: any) => item.count));
  const openHistorico = (registroId: string, notice: string) => { setPendingHistoricoDelete(null); setAbaPerfil("history"); setHighlightedHistoricoId(registroId); setHistoricoNotice(notice); };
  const focusSequencia = () => { const target = sequenciaRef.current?.querySelector<HTMLButtonElement>("button.gr-sq:not(.done)"); target?.focus(); };

  return (
              <div className="profile-home gr-profile gr-rise">
                <section className="cycle-progress gr-panel hl gr-next" aria-labelledby="gr-next-title">
                  {/* C5: sem prescrição, nada de sequência inventada */}
                  {aguardandoPrescricao ? <div className="gr-next-copy" role="status"><h2 id="gr-next-title" className="gr-title">{situacaoPrescricao.mensagem}</h2></div> : cicloProjection.nextWorkoutId && !prescricaoEncerrada ? <>
                    <div className="gr-next-copy">
                      <p className="gr-mute gr-xs">Próximo treino · {ordinal(position)} de {totalTreinosCiclo} na sequência {sequenciaAluno}</p>
                      <h2 id="gr-next-title" className="gr-title">Treino {nextLetraTreino} · {currentTreino.name}</h2>
                      <p className="gr-mute gr-next-meta">{plural(currentBlocos.length, "bloco", "blocos")} · {plural(exercicioCount, "exercício", "exercícios")}</p>
                    </div>
                    <div className="gr-next-actions">
                      <button type="button" className="primary gr-btn-lg" onClick={()=>setAbaPerfil("training")}>Iniciar treino {nextLetraTreino}</button>
                      {canSelectProjectedTreino && <button type="button" className="secondary" onClick={focusSequencia}>Escolher outro treino</button>}
                    </div>
                  </> : <div className="gr-next-copy"><h2 id="gr-next-title" className="gr-title">Prescrição concluída</h2><p className="gr-mute gr-next-meta" role="status">{prescricaoEncerrada ? situacaoPrescricao.mensagem : "Não há outro treino disponível neste ciclo."}</p></div>}
                  {!aguardandoPrescricao && <><div className="gr-seq cycle-grid" ref={sequenciaRef} style={{"--cycle-count":treinoAlunoCount} as React.CSSProperties} aria-label={`Sequência ${sequenciaAluno}: ${cicloAluno.completed.length} de ${totalTreinosCiclo} sessões feitas`} role="group">
                    {Array.from({length:cicloAluno.totalCycles},(_,cicloIndex) => <Fragment key={cicloIndex}>{cicloIndex>0&&<span className="gr-sq-gap" aria-hidden="true" />}{cicloProjection.items.slice(cicloIndex*treinoAlunoCount,(cicloIndex+1)*treinoAlunoCount).map((item:any,itemIndex:number) => {
                      const projectionIndex=cicloIndex*treinoAlunoCount+itemIndex;
                      if(item.kind==="completed")return <button type="button" className="gr-sq done complete" key={item.sessionId} onClick={() => openCompletedRegistroTreino(item.completion, item.originalIndex)} aria-label={`Abrir registro do treino ${item.letter} concluído em ${new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR")}`}>{item.letter}</button>;
                      const isNow=item.selected||(item.recommended&&!anySelected);
                      const label=item.selected?`Treino ${item.letter} escolhido como próximo`:`Escolher treino ${item.letter} como próximo`;
                      return canSelectProjectedTreino?<button type="button" className={`gr-sq cycle-future ${isNow?"now":""} ${item.recommended?"next":""} ${item.selected?"selected":""}`} key={`${item.workoutId}-${projectionIndex}`} onClick={()=>chooseProjectedTreino(item.workoutId)} aria-label={label} aria-current={item.selected?"step":undefined}>{item.letter}</button>:<span className={`gr-sq cycle-future ${isNow?"now":""}`} key={`${item.workoutId}-${projectionIndex}`} aria-label={item.letter}>{item.letter}</span>;
                    })}</Fragment>)}
                  </div>
                  <p className="cycle-history-hint gr-mute gr-xs">Toque numa sessão para escolher o treino. Sessões feitas abrem o registro.</p></>}
                </section>

                <div className="gr-profile-row3">
                  <section className="gr-panel gr-week" aria-labelledby="gr-week-title">
                    <h2 id="gr-week-title" className="gr-pt">Esta semana</h2>
                    <p className="gr-week-count"><b className="gr-num">{week.count}</b> <span className="gr-mute">{week.count === 1 ? "treino" : "treinos"}</span></p>
                    <div className="gr-dots" role="list" aria-label="Dias desta semana">{week.days.map((day, index) => <i key={day} role="listitem" className={week.trained.has(day) ? "on" : day === week.today ? "now" : ""} aria-label={`${WEEKDAY_LETRAS[index]}: ${week.trained.has(day) ? "treinou" : day === week.today ? "hoje" : "sem treino"}`}>{WEEKDAY_LETRAS[index]}</i>)}</div>
                  </section>

                  <section className="gr-panel gr-frequency annual-frequency bars-only" aria-labelledby="annual-frequency-profile">
                    <h2 id="annual-frequency-profile" className="gr-pt">Frequência {frequencia.total > 0 && <small>{plural(frequencia.total, "treino", "treinos")} em {year}</small>}</h2>
                    {frequencia.total === 0 ? <p className="gr-empty">Seus treinos concluídos aparecem aqui.</p> : <>
                      <div className="gr-minibars" aria-label={`Treinos por semana em ${year}`}>{frequencia.weeks.map((item: any) => <button type="button" key={item.start} className={`gr-minibar ${item.count ? "on" : ""}`} style={{height:`${Math.max(6, Math.round(item.count / maxWeek * 100))}%`}} aria-label={`Semana de ${shortDate(item.start)} a ${shortDate(item.end)}: ${plural(item.count, "treino", "treinos")}`} onClick={() => setSelectedWeek(item)} onFocus={() => setSelectedWeek(item)} />)}</div>
                      <div className="gr-minibars-axis gr-mute gr-xs" aria-hidden="true"><span>jan</span><span>jun</span><span>dez</span></div>
                      {selectedWeek && <p className="gr-mute gr-xs gr-week-detail" role="status">{shortDate(selectedWeek.start)} a {shortDate(selectedWeek.end)}: {plural(selectedWeek.count, "treino concluído", "treinos concluídos")}</p>}
                    </>}
                  </section>

                  {currentRole!=="counselor"&&<section className="gr-panel gr-loads" aria-labelledby="gr-loads-title">
                    <h2 id="gr-loads-title" className="gr-pt">Cargas {latestCargas.length > 0 && <small>última vs. anterior</small>}</h2>
                    {latestCargas.length === 0 ? <p className="gr-empty">Nenhuma carga registrada. Anote a carga no Treino de hoje.</p> : <>
                      {latestCargas.map((item: any) => <div className="gr-row" key={item.key}><div className="g"><b>{item.name}</b></div><span className="gr-val">{item.value}</span><span className={`gr-xs gr-delta ${item.delta === null || item.delta === 0 ? "gr-eq" : item.delta > 0 ? "gr-up" : "gr-dn"}`}>{item.delta === null ? "" : item.delta > 0 ? "▲ " : item.delta < 0 ? "▼ " : "= "}{item.deltaLabel}</span></div>)}
                      <button type="button" className="gr-link gr-loads-more" aria-expanded={showCargaDetails} onClick={() => setShowCargaDetails(value => !value)}>{showCargaDetails ? "Ocultar histórico de cargas" : "Ver histórico de cargas"}</button>
                    </>}
                  </section>}
                </div>
                {showCargaDetails && (currentRole!=="counselor"&&<HistoricoCargas key={studentMemoryId} registros={historicoTreinosAlunos} catalogoExercicios={adminExercicios} scopeKey={studentMemoryId} onOpenRegistro={registroId=>{setAbaPerfil("history");setHighlightedHistoricoId(registroId);setHistoricoNotice("Registro aberto a partir do histórico de cargas.");}} />)}

                <div className="profile-columns gr-profile-row2">
                  <div className="gr-panel gr-calendar"><CalendarioTreinos entries={historicoTreinosAlunos} /></div>
                  <section className="recent-workouts gr-panel" aria-labelledby="gr-recent-title"><h2 id="gr-recent-title" className="gr-pt">Últimos treinos {recent.length > 0 && <button type="button" className="gr-link" onClick={()=>{setPendingHistoricoDelete(null);setAbaPerfil("history");setHighlightedHistoricoId(null);setHistoricoNotice("");}}>ver registro</button>}</h2>{recent.length ? recent.map((entry,index) => <button type="button" className="recent-workout-entry gr-row" key={`${entry.date}-${entry.workoutId}-${index}`} onClick={()=>openHistorico(entry.id,"Registro aberto a partir dos últimos treinos.")}><span className="gr-chip">{shortDate(entry.date)}</span><span className="g"><b>{entry.letter} · {entry.workoutName}</b></span>{conclusaoHistoricoTreino(entry).kind==="partial"&&<span className="gr-chip">parcial</span>}<span className="gr-xp">+{XP_RECOMPENSAS.workout.toLocaleString("pt-BR")} pontos</span></button>) : <p className="gr-empty">Nenhum treino concluído ainda.</p>}</section>
                </div>
              </div>
  );
}
