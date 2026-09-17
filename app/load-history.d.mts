/* eslint-disable @typescript-eslint/no-explicit-any -- contrato de projeção para snapshots históricos heterogêneos */
export type ParsedLoad={valid:boolean;reason?:string;raw:unknown;value?:number;unit?:string;unitLabel?:string};
export function parseObjectiveLoad(input:unknown):ParsedLoad;
export function exerciseIdentity(exercise:Record<string,unknown>):{key:string;kind:string;traceable:boolean};
export function buildLoadHistory(records:unknown[],options?:{exerciseCatalog?:unknown[]}):any;
