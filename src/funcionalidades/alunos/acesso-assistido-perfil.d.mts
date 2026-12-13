/* eslint-disable @typescript-eslint/no-explicit-any -- fronteira tipada com Storage e perfis legados */
export const ADMINISTRADOR_ASSISTIDO_ATTEMPT_KEY:string;
export const ADMINISTRADOR_ASSISTIDO_MAX_ATTEMPTS:number;
export const ADMINISTRADOR_ASSISTIDO_LOCK_MS:number;
export function numericPin(value:unknown):string;
export function pinDigitAt(value:unknown,index:number,raw:unknown):string;
export function pinBackspaceAt(value:unknown,index:number):{value:string;focus:number};
export function pastedPin(value:unknown):string|null;
export function assistidoAccessContext(options?:any):any;
export function isAssistidoAccessActive(context:any,options?:any):boolean;
export function readAssistidoAttemptState(storage:any,now?:number):any;
export function assistidoRegistroFailure(storage:any,now?:number):any;
export function clearAssistidoAttempts(storage:any):void;
