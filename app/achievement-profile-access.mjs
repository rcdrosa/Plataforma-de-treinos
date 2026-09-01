import { TEST_PROFILE_IDS } from "./test-scenarios.mjs";

const CONTROLLED_PROFILE_IDS = new Set(Object.values(TEST_PROFILE_IDS));
const stablePractitionerIdPattern = /^[a-z0-9][a-z0-9:_-]{2,}$/i;

export function hasStablePractitionerId(profile) {
  return Boolean(profile && typeof profile.id === "string" && stablePractitionerIdPattern.test(profile.id));
}

export function isAuthorizedControlledAchievementProfile(profile) {
  return Boolean(hasStablePractitionerId(profile)
    && CONTROLLED_PROFILE_IDS.has(profile.id)
    && profile.isTestData === true);
}

export function isEligibleRealAchievementProfile(profile) {
  return Boolean(hasStablePractitionerId(profile)
    && !CONTROLLED_PROFILE_IDS.has(profile.id)
    && profile.isTestData !== true
    && profile.active === true
    && profile.quarantined !== true
    && profile.role === "practitioner");
}

export function isEligibleAchievementProfile(profile) {
  return isAuthorizedControlledAchievementProfile(profile) || isEligibleRealAchievementProfile(profile);
}

export function isAuthorizedRealAchievementSession(access, profile) {
  return Boolean(isEligibleRealAchievementProfile(profile)
    && access?.role === "practitioner"
    && access?.authenticated === true
    && access?.sessionPractitionerId === profile.id
    && access?.targetPractitionerId === profile.id);
}

export const isControlledAchievementProfileId = practitionerId => CONTROLLED_PROFILE_IDS.has(practitionerId);
