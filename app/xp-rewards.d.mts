/* eslint-disable @typescript-eslint/no-explicit-any -- fronteira tipada de módulo JavaScript validado */
export type XpRecompensaResult={authorized:boolean;compatible?:boolean;credited:number;bySource?:Record<string,number>;profiles?:unknown[];events?:unknown[];reason?:string;written?:boolean};
export const XP_RECOMPENSA_STATE_STORAGE_KEY:string;
export const XP_RECOMPENSA_STATE_SCHEMA_VERSION:number;
export const PERFIS_ALUNO_STORAGE_KEY:string;
export function treinoXpRecompensaId(perfilId:string,entryId:string):string;
export function automaticConquistaXpRecompensaId(perfilId:string,itemId:string):string;
export function conquistaEspecialXpRecompensaId(perfilId:string,definitionId:string):string;
export function setEspecialXpContributionActive(input:{activeRewardIds?:string[];rewardId:string;active:boolean}):{changed:boolean;activeRewardIds:string[];amount:number};
export function initializeXpRecompensaBaseline(input:{storage:Storage|any;profile:any;sources?:Record<string,any[]>}):XpRecompensaResult;
export function absorbXpRecompensaBaseline(input:{storage:Storage|any;profile:any;baselineSources?:Record<string,any[]>;sources?:Record<string,any[]>}):XpRecompensaResult;
export function reconcileXpRecompensas(input:{storage:Storage|any;profile:any;sources?:Record<string,any[]>}):XpRecompensaResult;
export function reconcileXpRecompensasFromBaseline(input:{storage:Storage|any;profile:any;baselineSources?:Record<string,any[]>;sources?:Record<string,any[]>}):XpRecompensaResult;
