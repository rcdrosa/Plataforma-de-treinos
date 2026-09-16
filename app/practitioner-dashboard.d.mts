/* eslint-disable @typescript-eslint/no-explicit-any -- fronteira tipada com contratos persistidos legados */
export type PractitionerDashboard = Record<string, any>;
export function completedWorkoutRecords(records?: any[]): any[];
export function monthlyAttendanceSummary(records: any[], evaluationDate: string): any;
export function prescriptionSummary(plan?: any): any;
export function latestCompletedWorkout(records: any[]): any | null;
export function nextPrescribedWorkout(plan?: any, workouts?: any[]): any;
export function consecutiveWeeksSummary(options: any): any;
export function recentAchievements(options: any): any[];
export function consolidateRecentAchievements(options?: any): any[];
export function buildPractitionerDashboard(options: any): PractitionerDashboard;
export function filterPractitionerDashboards(items: PractitionerDashboard[], search?: string): PractitionerDashboard[];
