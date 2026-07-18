export function TrainingCalendar({ dates }: { dates: string[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const trainedDays = new Set(dates.filter(date => date.startsWith(prefix)).map(date => Number(date.slice(-2))));
  const monthName = now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return <div className="training-calendar"><div className="calendar-heading"><strong>Calendário de treino</strong><small>{monthName}</small></div><div className="weekdays">{["D","S","T","Q","Q","S","S"].map((day,index) => <span key={`${day}-${index}`}>{day}</span>)}</div><div className="calendar-grid">{Array.from({length:firstWeekday}).map((_,index) => <span className="empty" key={`empty-${index}`} />)}{Array.from({length:totalDays},(_,index) => { const day=index+1; const trained=trainedDays.has(day); return <span className={trained ? "trained" : ""} key={day}>{day}{trained && <i>◆</i>}</span> })}</div></div>;
}
