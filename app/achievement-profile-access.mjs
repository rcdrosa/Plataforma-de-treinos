import { TEST_PERFIL_IDS } from "./test-scenarios.mjs";

const CONTROLLED_PERFIL_IDS = new Set(Object.values(TEST_PERFIL_IDS));
const stableAlunoIdPattern = /^[a-z0-9][a-z0-9:_-]{2,}$/i;

export function hasStableAlunoId(profile) {
  return Boolean(profile && typeof profile.id === "string" && stableAlunoIdPattern.test(profile.id));
}

export function isAuthorizedControlledPerfilConquista(profile) {
  return Boolean(hasStableAlunoId(profile)
    && CONTROLLED_PERFIL_IDS.has(profile.id)
    && profile.isTestData === true);
}

export function isEligibleRealPerfilConquista(profile) {
  return Boolean(hasStableAlunoId(profile)
    && !CONTROLLED_PERFIL_IDS.has(profile.id)
    && profile.isTestData !== true
    && profile.active === true
    && profile.quarantined !== true
    && profile.role === "practitioner");
}

export function isEligiblePerfilConquista(profile) {
  return isAuthorizedControlledPerfilConquista(profile) || isEligibleRealPerfilConquista(profile);
}

export function isAuthorizedRealConquistaSession(access, profile) {
  return Boolean(isEligibleRealPerfilConquista(profile)
    && access?.role === "practitioner"
    && access?.authenticated === true
    && access?.sessionPractitionerId === profile.id
    && access?.targetPractitionerId === profile.id);
}

