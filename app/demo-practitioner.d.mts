export const DEMO_ALUNO_ID:string,DEMO_ALUNO_NOME:string,DEMO_ALUNO_PIN:string;
export function demoConclusaoDates(today:string|Date):string[];
export function buildDemoAluno(input?:Record<string,unknown>):Record<string,unknown>;
export function installDemoAluno(storage:Storage,input?:Record<string,unknown>):Record<string,unknown>;
export function removeDemoAluno(storage:Storage,input?:{confirmed?:boolean}):Record<string,unknown>;
