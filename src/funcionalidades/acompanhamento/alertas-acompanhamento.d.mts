export type AcompanhamentoAlertReason={code:string;priority:number;label:string};
export type AcompanhamentoAlert={practitionerId:string;name:string;reasons:AcompanhamentoAlertReason[]};
export const ACOMPANHAMENTO_ALERT_REASONS:Readonly<Record<string,{priority:number;label?:string}>>;
export function previousCompleteCivilWeek(evaluationDate:string):{start:string;end:string;startTime:number;endTime:number}|null;
export function buildAcompanhamentoAlerts(items:unknown[],evaluationDate:string):AcompanhamentoAlert[];
