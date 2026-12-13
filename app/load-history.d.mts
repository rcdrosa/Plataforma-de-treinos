/* eslint-disable @typescript-eslint/no-explicit-any -- contrato de projeção para snapshots históricos heterogêneos */
export type ParsedCarga={valid:boolean;reason?:string;raw:unknown;value?:number;unit?:string;unitLabel?:string};
export function parseObjectiveCarga(input:unknown):ParsedCarga;
export function exercicioIdentity(exercicio:Record<string,unknown>):{key:string;kind:string;traceable:boolean};
export function buildHistoricoCargas(registros:unknown[],options?:{exerciseCatalog?:unknown[]}):any;
