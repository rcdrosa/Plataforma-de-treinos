/* eslint-disable @typescript-eslint/no-explicit-any -- projeções somente leitura sobre snapshots legados */
export const FREQUENCIA_ANUAL_COLORS:string[];
export function civilDate(value:string):any;
export function isCompletedTreino(registro:any):boolean;
export function completedRegistrosAnuais(registros?:any[]):any[];
export function groupCompletedByCivilDate(registros?:any[]):Map<string,any[]>;
export function availableFrequenciaYears(registros?:any[],currentYear?:number):number[];
export function temporalColor(index:number,total:number):string;
export function buildFrequenciaAnual(registros?:any[],year?:number):any;
export function dayDetail(day:any):any;
export function validTime(value:string):string|null;
export function monthView(year:number,month:number,registros?:any[]):any;
export function conclusaoAdministradorRows(registros?:any[],perfis?:any[],treinadores?:any[]):any[];
export function safeFrequenciaFilename(name:string,year:number):string;
