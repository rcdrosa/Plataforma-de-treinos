// Tipos compartilhados pelas telas e pelos módulos de apoio do app.
import type { initialPerfisTreinador } from "../../funcionalidades/treinadores/perfis-treinador.mjs";
import type { AdminExercicio, PerfilAluno } from "./";

export type AdminAluno = PerfilAluno;
export type PerfilSelecao = AdminAluno & { role: "guild-master" | "counselor" | "practitioner"; roleLabel?: string; avatarSrc?: string };
export type RankedAluno = AdminAluno & { points: number };
export type PerfilTreinador = (typeof initialPerfisTreinador)[number];
export type StoredStateUpdate<T> = T | ((current: T) => T);
export type ExercicioFilterType = "equipment"|"movementPattern"|"category"|"achievementFamily";
export type ExercicioFilterOption = {id:string;label:string;archived:boolean;builtIn?:boolean};
export type ExercicioFilterOptions = Record<ExercicioFilterType,ExercicioFilterOption[]>;
export type ExercicioQuarentenado = {exercise:AdminExercicio;archivedAt:string};

export type SingleExercicioFilterType = Exclude<ExercicioFilterType,"achievementFamily">;
