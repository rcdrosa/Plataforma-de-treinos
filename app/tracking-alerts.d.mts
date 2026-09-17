export type TrackingAlertReason={code:string;priority:number;label:string};
export type TrackingAlert={practitionerId:string;name:string;reasons:TrackingAlertReason[]};
export const TRACKING_ALERT_REASONS:Readonly<Record<string,{priority:number;label?:string}>>;
export function previousCompleteCivilWeek(evaluationDate:string):{start:string;end:string;startTime:number;endTime:number}|null;
export function buildTrackingAlerts(items:unknown[],evaluationDate:string):TrackingAlert[];
