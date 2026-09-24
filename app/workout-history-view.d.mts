export type HistoryFilters={search:string;dateFrom:string;dateTo:string;completion:"all"|"complete"|"partial";order:"newest"|"oldest"};
export const INITIAL_HISTORY_FILTERS:HistoryFilters;
export function normalizeHistorySearch(value?:string):string;
export function historyEntryDate(entry:Record<string,unknown>):string;
export function historyDateRangeError(filters:HistoryFilters):string;
export function filterWorkoutHistory<T extends Record<string,unknown>>(entries:T[],filters?:HistoryFilters):T[];
export function historyPeriod(period:"month"|"year",now?:Date):Pick<HistoryFilters,"dateFrom"|"dateTo">;
export function historyEntryIndicators(entry:Record<string,unknown>):{hasLoads:boolean;hasNotes:boolean;hadCoffee:boolean;hadTea:boolean};
