import { propriaDe } from "../compartilhado/utilitarios/propriedade-propria.mjs";

export const ROLE_PERMISSIONS = {
  "guild-master": new Set(["trainer:open", "exercises:manage", "workouts:manage", "practitioners:manage", "achievements:manage", "avatars:view", "teachers:manage", "data-security:export", "attendance:manage", "tracking:view"]),
  // C4 (regra do Ricardo): o professor vê o Acompanhamento, só dos alunos dele (escopo-acompanhamento.mjs).
  counselor: new Set(["trainer:open", "workouts:manage", "attendance:manage", "history:view", "loads:view", "tracking:view"]),
  practitioner: new Set(["profile:view", "workout:complete"]),
};

export function can(role, permission) {
  return Boolean(propriaDe(ROLE_PERMISSIONS, role)?.has(permission));
}

export function allowedAbaTreinador(role, aba) {
  const permissionByAba = {
    exercises: "exercises:manage",
    workouts: "workouts:manage",
    practitioners: "practitioners:manage",
    achievements: "achievements:manage",
    avatars: "avatars:view",
    teachers: "teachers:manage",
    security: "data-security:export",
    tracking: "tracking:view",
  };
  return can(role, propriaDe(permissionByAba, aba));
}

export function safeAbaTreinador(role, requested) {
  if (allowedAbaTreinador(role, requested)) return requested;
  return allowedAbaTreinador(role, "workouts") ? "workouts" : null;
}
