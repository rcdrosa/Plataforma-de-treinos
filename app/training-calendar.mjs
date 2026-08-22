export function monthKey(year, month) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function compareMonth(left, right) {
  return left.year * 12 + left.month - (right.year * 12 + right.month);
}

export function shiftMonth(view, delta) {
  const date = new Date(view.year, view.month + delta, 1, 12);
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function calendarYears(entries, now = new Date()) {
  const currentYear = now.getFullYear();
  const years = entries.map(entry => Number(String(entry.date || "").slice(0, 4))).filter(year => Number.isInteger(year) && year <= currentYear);
  const firstYear = years.length ? Math.min(...years) : currentYear;
  return Array.from({ length: currentYear - firstYear + 1 }, (_, index) => firstYear + index);
}

export function entriesByDay(entries, year, month) {
  const prefix = monthKey(year, month);
  return entries.reduce((days, entry) => {
    if (!String(entry.date || "").startsWith(prefix)) return days;
    const day = Number(entry.date.slice(8, 10));
    if (day > 0) {
      const current = days.get(day) || [];
      const snapshotId = String(entry.id || "");
      if (!snapshotId || !current.some(item => String(item.id || "") === snapshotId)) days.set(day, [...current, entry]);
    }
    return days;
  }, new Map());
}

export function calendarCountLabel(count) {
  return `${count} ${count === 1 ? "treino realizado" : "treinos realizados"}`;
}

export function formatCalendarDate(date, locale = "pt-BR") {
  const value = date.toLocaleDateString(locale, { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  return value ? value[0].toLocaleUpperCase(locale) + value.slice(1) : value;
}

export function calendarMonth(year, month, entries) {
  const totalDays = new Date(year, month + 1, 0, 12).getDate();
  return {
    year,
    month,
    totalDays,
    firstWeekday: new Date(year, month, 1, 12).getDay(),
    entriesByDay: entriesByDay(entries, year, month),
  };
}

export function canNavigateToMonth(view, target, now = new Date()) {
  const current = { year: now.getFullYear(), month: now.getMonth() };
  return compareMonth(target, view) >= 0 && compareMonth(target, current) <= 0;
}
