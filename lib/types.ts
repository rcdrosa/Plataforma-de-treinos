// Tipos compartilhados pelas telas e pelos módulos de apoio do app.
import type { initialTeacherProfiles } from "../app/teacher-profiles.mjs";
import type { AdminExercise, PractitionerProfile } from "../types";

export type AdminStudent = PractitionerProfile;
export type HallProfile = AdminStudent & { role: "guild-master" | "counselor" | "practitioner"; roleLabel?: string; avatarSrc?: string };
export type RankedPractitioner = AdminStudent & { points: number };
export type TeacherProfile = (typeof initialTeacherProfiles)[number];
export type StoredStateUpdate<T> = T | ((current: T) => T);
export type ExerciseFilterType = "equipment"|"movementPattern"|"category"|"achievementFamily";
export type ExerciseFilterOption = {id:string;label:string;archived:boolean;builtIn?:boolean};
export type ExerciseFilterOptions = Record<ExerciseFilterType,ExerciseFilterOption[]>;
export type QuarantinedExercise = {exercise:AdminExercise;archivedAt:string};

export type SingleExerciseFilterType = Exclude<ExerciseFilterType,"achievementFamily">;
