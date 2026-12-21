import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RegistroTreino } from "../../../compartilhado/tipos";
import { contar } from "../../../compartilhado/utilitarios/plural.mjs";
import { calendarioCountLabel, calendarioMonth, calendarioYears, compareMonth, formatCalendarioDate, shiftMonth } from "../calendario-treinos.mjs";
import { normalizeNivelTreino, nivelTreinoMeta } from "../../treinos/niveis-treino.mjs";
import { formatPrescricaoExercicio } from "../../treinos/prescricao-exercicio.mjs";
import { closeDialogAndRestoreFocus, closeOnDirectBackdrop } from "../../../compartilhado/ui/interacoes-modal.mjs";
import { conclusaoHistoricoTreino } from "../../treinos/conclusao-parcial-treino.mjs";

// "Dezembro de 2026" (o toLocaleDateString devolve tudo em minúsculas).
function monthTitle(year: number, month: number) {
  const label = new Date(year, month, 1, 12).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return label.charAt(0).toLocaleUpperCase("pt-BR") + label.slice(1);
}

export function CalendarioTreinos({ entries }: { entries: RegistroTreino[] }) {
  const now = useMemo(() => new Date(), []);
  const current = useMemo(() => ({ year: now.getFullYear(), month: now.getMonth() }), [now]);
  const [view, setView] = useState(current);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const years = useMemo(() => calendarioYears(entries, now) as number[], [entries, now]);
  const calendario = useMemo(() => calendarioMonth(view.year, view.month, entries), [entries, view]);
  const selectedEntries: RegistroTreino[] = selectedDay ? calendario.entriesByDay.get(selectedDay) || [] : [];
  const firstAvailable = { year: years[0], month: 0 };
  const previous = shiftMonth(view, -1);
  const next = shiftMonth(view, 1);

  const closeSelectedDay = useCallback(() => {
    closeDialogAndRestoreFocus(() => setSelectedDay(null), openerRef.current);
  }, []);

  useEffect(() => {
    if (selectedEntries.length) closeRef.current?.focus();
  }, [selectedEntries.length]);

  useEffect(() => {
    if (!selectedEntries.length) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSelectedDay();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [closeSelectedDay, selectedEntries.length]);

  function changeYear(year: number) {
    const month = year === current.year ? Math.min(view.month, current.month) : view.month;
    setView({ year, month });
    setSelectedDay(null);
  }

  return <>
    <section className="training-calendar" aria-label="Calendário de treinos">
      <div className="calendar-heading"><h2 className="gr-pt">{monthTitle(view.year, view.month)}</h2></div>
      <div className="calendar-controls">
        <button type="button" aria-label="Mês anterior" disabled={compareMonth(previous, firstAvailable) < 0} onClick={() => { setView(previous); setSelectedDay(null); }}>←</button>
        <label>Mês<select aria-label="Selecionar mês" value={view.month} onChange={event => { setView({ ...view, month: Number(event.target.value) }); setSelectedDay(null); }}>{Array.from({length:12}, (_, month) => <option value={month} disabled={view.year === current.year && month > current.month} key={month}>{new Date(2024,month,1,12).toLocaleDateString("pt-BR",{month:"long"})}</option>)}</select></label>
        <label>Ano<select aria-label="Selecionar ano" value={view.year} onChange={event => changeYear(Number(event.target.value))}>{years.map(year => <option key={year}>{year}</option>)}</select></label>
        <button type="button" aria-label="Próximo mês" disabled={compareMonth(next,current)>0} onClick={() => { setView(next); setSelectedDay(null); }}>→</button>
        <button type="button" className="calendar-today" disabled={compareMonth(view,current)===0} onClick={() => { setView(current); setSelectedDay(null); }}>Mês atual</button>
      </div>
      <div className="weekdays">{["D","S","T","Q","Q","S","S"].map((day,index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
      <div className="calendar-grid">{Array.from({length:calendario.firstWeekday}).map((_,index) => <span className="empty" key={`empty-${index}`} />)}{Array.from({length:calendario.totalDays},(_,index) => { const day=index+1; const count=calendario.entriesByDay.get(day)?.length || 0; const today=view.year===current.year&&view.month===current.month&&day===now.getDate(); return count ? <button type="button" className={today?"trained today":"trained"} aria-current={today?"date":undefined} aria-label={`${day}: ${count} ${count === 1 ? "treino" : "treinos"}`} key={day} onClick={event => { openerRef.current=event.currentTarget; setSelectedDay(day); }}><span>{day}</span><i>{count > 1 ? count : "◆"}</i></button> : <span key={day} className={today?"today":undefined} aria-current={today?"date":undefined}>{day}</span> })}</div>
    </section>
    {selectedEntries.length > 0 && <div className="modal-backdrop calendar-session-backdrop" onMouseDown={event => closeOnDirectBackdrop(event, closeSelectedDay)}>
      <section className="calendar-session-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-session-title">
        <button ref={closeRef} type="button" className="modal-close" aria-label="Fechar treinos do dia" onClick={closeSelectedDay}>×</button>
        <p className="eyebrow">Registro do calendário</p>
        <h2 id="calendar-session-title">{formatCalendarioDate(new Date(view.year,view.month,selectedDay!,12))}</h2>
        <small className="calendar-session-count">{calendarioCountLabel(selectedEntries.length)}</small>
        <div className="calendar-session-list">{selectedEntries.map(entry => { const tier=normalizeNivelTreino(entry.workoutTier); const conclusao=conclusaoHistoricoTreino(entry); return <article className={`calendar-session-card tier-${tier}`} key={entry.id}>
          <header><div><span>{nivelTreinoMeta(tier).label}</span><h3>{entry.letter} · {entry.workoutName}</h3><small>Sequência {entry.sequence} · ciclo {entry.cycleNumber}</small>{conclusao.kind==="partial"&&<strong className="history-partial-label">Treino parcial · {conclusao.completedBlockIds.length} de {contar(conclusao.totalBlockCount, "bloco", "blocos")}</strong>}</div></header>
          {entry.blocks.length ? <div>{entry.blocks.map((bloco,index)=><section className="calendar-history-block" key={`${entry.id}-${bloco.id}`}><header><b>{entry.letter}{index+1}</b><span><strong>{bloco.name}</strong><small>{bloco.rounds} {bloco.rounds===1?"volta":"voltas"}</small></span></header>{bloco.exercises.map(exercicio=><div className="calendar-history-exercise" key={`${bloco.id}-${exercicio.id}`}><span><strong>{exercicio.name}</strong><small>{formatPrescricaoExercicio(exercicio)}</small></span><b>{exercicio.load}</b></div>)}</section>)}</div> : <p className="history-legacy-note">Este registro antigo não possui detalhes de blocos e cargas.</p>}
        </article>})}</div>
      </section>
    </div>}
  </>;
}
