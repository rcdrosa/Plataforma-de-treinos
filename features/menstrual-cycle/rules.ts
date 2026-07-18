import type { MenstrualSetting } from "../../types";

export const menstrualLoadPercent = 70;

export function menstrualCycleStatus(setting: MenstrualSetting | undefined, today: string) {
  if (!setting?.startDate) return null;
  const cycleLength = Math.max(21, Math.min(40, Number(setting.cycleLength) || 28));
  const configuredPeriodLength = Number(setting.periodLength);
  if (!Number.isFinite(configuredPeriodLength) || configuredPeriodLength < 1) return null;
  const periodLength = Math.max(1, Math.min(10, configuredPeriodLength));
  const toUtcDay = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  };
  const elapsedDays = toUtcDay(today) - toUtcDay(setting.startDate);
  const menstrualStartDay = cycleLength - periodLength + 1;
  if (elapsedDays < 0) {
    return {
      day: 0,
      cycleLength,
      periodLength,
      menstrualStartDay,
      cycleExpired: false,
      isMenstruating: false,
      progress: 0,
      daysUntilPeriod: Math.abs(elapsedDays) + menstrualStartDay - 1,
      daysRemainingInPeriod: 0,
    };
  }
  const day = Math.min(elapsedDays + 1, cycleLength);
  const cycleExpired = elapsedDays >= cycleLength;
  const isMenstruating =
    setting.periodActive !== false &&
    elapsedDays >= menstrualStartDay - 1 &&
    !cycleExpired;
  return {
    day,
    cycleLength,
    periodLength,
    menstrualStartDay,
    cycleExpired,
    isMenstruating,
    progress: Math.round((day / cycleLength) * 100),
    daysUntilPeriod: Math.max(0, menstrualStartDay - day),
    daysRemainingInPeriod: isMenstruating ? cycleLength - day + 1 : 0,
  };
}
