/* eslint-disable @typescript-eslint/no-explicit-any -- fronteira tipada com perfis legados */
export function numericPin(value:unknown):string;
export function pinDigitAt(value:unknown,index:number,raw:unknown):string;
export function pinBackspaceAt(value:unknown,index:number):{value:string;focus:number};
export function pastedPin(value:unknown):string|null;
export function assistidoAccessContext(options?:any):any;
export function isAssistidoAccessActive(context:any,options?:any):boolean;
