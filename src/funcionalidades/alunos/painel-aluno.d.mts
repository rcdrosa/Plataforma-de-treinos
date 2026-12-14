/* eslint-disable @typescript-eslint/no-explicit-any -- fronteira tipada com contratos persistidos legados */
export type AlunoDashboard = Record<string, any>;
export function completedRegistrosTreino(registros?: any[]): any[];
export function frequenciaMensalSummary(registros: any[], evaluationDate: string): any;
export function prescricaoSummary(plan?: any): any;
export function latestCompletedTreino(registros: any[]): any | null;
export function nextTreinoPrescrito(plan?: any, treinos?: any[]): any;
export function consecutiveWeeksSummary(options: any): any;
export function recentConquistas(options: any): any[];
export function consolidateRecentConquistas(options?: any): any[];
export function buildAlunoDashboard(options: any): AlunoDashboard;
export function filterAlunoDashboards(items: AlunoDashboard[], search?: string): AlunoDashboard[];
