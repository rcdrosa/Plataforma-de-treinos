export const INITIAL_PROFILE_PIN = "0000";

export function withInitialProfilePin(profile) {
  return { ...profile, pin: INITIAL_PROFILE_PIN };
}

export function isProfilePinValid(candidate, expected) {
  return candidate === expected;
}

export function migrateDemoProfilePins(profiles, demoProfileNames) {
  const demoNames = new Set(demoProfileNames);
  return profiles.map((profile) =>
    demoNames.has(profile.name)
      ? { ...profile, pin: INITIAL_PROFILE_PIN }
      : profile
  );
}
