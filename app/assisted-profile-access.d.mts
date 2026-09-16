/* eslint-disable @typescript-eslint/no-explicit-any -- fronteira tipada com Storage e perfis legados */
export const ASSISTED_MASTER_ATTEMPT_KEY:string;
export const ASSISTED_MASTER_MAX_ATTEMPTS:number;
export const ASSISTED_MASTER_LOCK_MS:number;
export function numericPin(value:unknown):string;
export function pinDigitAt(value:unknown,index:number,raw:unknown):string;
export function pinBackspaceAt(value:unknown,index:number):{value:string;focus:number};
export function pastedPin(value:unknown):string|null;
export function assistedAccessContext(options?:any):any;
export function isAssistedAccessActive(context:any,options?:any):boolean;
export function readAssistedAttemptState(storage:any,now?:number):any;
export function recordAssistedFailure(storage:any,now?:number):any;
export function clearAssistedAttempts(storage:any):void;
