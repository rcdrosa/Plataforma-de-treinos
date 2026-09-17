export const DEMO_PRACTITIONER_ID:string,DEMO_PRACTITIONER_NAME:string,DEMO_PRACTITIONER_PIN:string;
export function demoCompletionDates(today:string|Date):string[];
export function buildDemoPractitioner(input?:Record<string,unknown>):Record<string,unknown>;
export function installDemoPractitioner(storage:Storage,input?:Record<string,unknown>):Record<string,unknown>;
export function removeDemoPractitioner(storage:Storage,input?:{confirmed?:boolean}):Record<string,unknown>;
