export type HistoricoFilters={search:string;dateFrom:string;dateTo:string;completion:"all"|"complete"|"partial";order:"newest"|"oldest"};
export const INITIAL_HISTORICO_FILTERS:HistoricoFilters;
export function normalizeHistoricoSearch(value?:string):string;
export function historicoEntryDate(entry:Record<string,unknown>):string;
export function historicoDateRangeError(filters:HistoricoFilters):string;
export function filterHistoricoTreinos<T extends Record<string,unknown>>(entries:T[],filters?:HistoricoFilters):T[];
export function historicoPeriod(period:"month"|"year",now?:Date):Pick<HistoricoFilters,"dateFrom"|"dateTo">;
export function historicoEntryIndicators(entry:Record<string,unknown>):{hasLoads:boolean;hasNotes:boolean;hadCoffee:boolean;hadTea:boolean};
