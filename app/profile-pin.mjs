export const INITIAL_PERFIL_PIN = "0000";

export function withInitialPerfilPin(profile) {
  return { ...profile, pin: INITIAL_PERFIL_PIN };
}

export function isPerfilPinValid(candidate, expected) {
  return candidate === expected;
}

export function migrateDemoPerfilPins(perfis, demoPerfilNomes) {
  const demoNames = new Set(demoPerfilNomes);
  return perfis.map((profile) =>
    demoNames.has(profile.name)
      ? { ...profile, pin: INITIAL_PERFIL_PIN }
      : profile
  );
}
