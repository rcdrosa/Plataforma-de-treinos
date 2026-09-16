/* eslint-disable @typescript-eslint/no-explicit-any -- projeções somente leitura sobre snapshots legados */
export const ANNUAL_FREQUENCY_COLORS:string[];
export function civilDate(value:string):any;
export function isCompletedWorkout(record:any):boolean;
export function completedAnnualRecords(records?:any[]):any[];
export function groupCompletedByCivilDate(records?:any[]):Map<string,any[]>;
export function availableFrequencyYears(records?:any[],currentYear?:number):number[];
export function temporalColor(index:number,total:number):string;
export function buildAnnualFrequency(records?:any[],year?:number):any;
export function dayDetail(day:any):any;
export function validTime(value:string):string|null;
export function monthView(year:number,month:number,records?:any[]):any;
export function masterCompletionRows(records?:any[],profiles?:any[],teachers?:any[]):any[];
export function safeFrequencyFilename(name:string,year:number):string;
