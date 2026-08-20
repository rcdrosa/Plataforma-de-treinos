export const ROLE_PERMISSIONS = {
  "guild-master": new Set(["trainer:open", "exercises:manage", "workouts:manage", "practitioners:manage", "achievements:manage", "avatars:view", "teachers:manage", "attendance:manage"]),
  counselor: new Set(["trainer:open", "workouts:manage", "attendance:manage", "history:view", "loads:view"]),
  practitioner: new Set(["profile:view", "workout:complete"]),
};

export function can(role, permission) {
  return Boolean(ROLE_PERMISSIONS[role]?.has(permission));
}

export function allowedTrainerTab(role, tab) {
  const permissionByTab = {
    exercises: "exercises:manage",
    workouts: "workouts:manage",
    practitioners: "practitioners:manage",
    achievements: "achievements:manage",
    avatars: "avatars:view",
    teachers: "teachers:manage",
  };
  return can(role, permissionByTab[tab]);
}

export function safeTrainerTab(role, requested) {
  if (allowedTrainerTab(role, requested)) return requested;
  return allowedTrainerTab(role, "workouts") ? "workouts" : null;
}
