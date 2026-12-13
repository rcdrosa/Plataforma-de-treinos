import {COUNSELOR_AVATARS} from "./team-avatar-catalog.mjs";
import { INITIAL_PROFILE_PIN } from "./profile-pin.mjs";

export const TEACHERS_STORAGE_KEY = "rpg-terra-teachers-v1";
export const ACCESS_SESSION_KEY = "rpg-terra-access-session-v1";

export const initialTeacherProfiles = [
  {
    id: "counselor-initial",
    name: "Conselheira",
    role: "counselor",
    presentation: "Conselheira",
    roleLabel: "Conselheira",
    className: "Mentora da Guilda",
    level: 1,
    initials: "CO",
    color: "moss",
    avatarGender: "female",
    avatarSrc: "/avatars/conselheira-pro-dai.png",
    pin: INITIAL_PROFILE_PIN,
    practitionerIds: ["practitioner-ana", "practitioner-davi"],
    active: true,
    quarantined: false,
    quarantinedAt: null,
  },
];

export function normalizeTeacherProfiles(value) {
  if (!Array.isArray(value)) return initialTeacherProfiles;
  return value.filter(item => item && item.role === "counselor").map((item, index) => {
    const quarantined = Boolean(item.quarantined || item.archived);
    return {
      id: String(item.id || `counselor-${index + 1}`),
      name: String(item.name || "Professor"),
      role: "counselor",
      presentation: item.presentation === "Conselheiro" ? "Conselheiro" : "Conselheira",
      roleLabel: item.presentation === "Conselheiro" ? "Conselheiro" : "Conselheira",
      className: item.className || "Mentor da Guilda",
      level: 1,
      initials: item.initials || String(item.name || "PR").slice(0, 2).toUpperCase(),
      color: item.color || "moss",
      avatarGender: item.presentation === "Conselheiro" ? "male" : "female",
      avatarSrc: item.avatarSrc || "/avatars/conselheira-pro-dai.png",
      pin: typeof item.pin === "string" && /^\d{4}$/.test(item.pin) ? item.pin : INITIAL_PROFILE_PIN,
      practitionerIds: Array.isArray(item.practitionerIds) ? [...new Set(item.practitionerIds.map(String))] : [],
      active: quarantined ? false : item.active !== false,
      quarantined,
      quarantinedAt: quarantined ? item.quarantinedAt || item.archivedAt || null : null,
    };
  });
}

export function createTeacherProfile(input, createId = () => `counselor-${Date.now()}`, actorRole) {
  if (actorRole !== "guild-master") return null;
  const presentation = input.presentation === "Conselheiro" ? "Conselheiro" : "Conselheira";
  const name = String(input.name || "").trim();
  if (!name) return null;
  return normalizeTeacherProfiles([{
    id: createId(),
    name,
    role: "counselor",
    presentation,
    avatarSrc: COUNSELOR_AVATARS.some(item=>item.path===input.avatarSrc) ? input.avatarSrc : COUNSELOR_AVATARS[0].path,
    practitionerIds: input.practitionerIds || [],
    pin: INITIAL_PROFILE_PIN,
  }])[0];
}

export function updateTeacherProfile(teachers, teacherId, changes, actorRole) {
  if (actorRole !== "guild-master") return teachers;
  const selected = new Set(changes.practitionerIds || []);
  return normalizeTeacherProfiles(teachers.map(teacher => teacher.id === teacherId ? { ...teacher, ...changes, avatarSrc: COUNSELOR_AVATARS.some(item=>item.path===changes.avatarSrc) ? changes.avatarSrc : teacher.avatarSrc, role: "counselor" } : { ...teacher, practitionerIds: teacher.practitionerIds.filter(id => !selected.has(id)) }));
}

export function addTeacherProfile(teachers, profile) {
  const selected = new Set(profile.practitionerIds);
  return normalizeTeacherProfiles([...teachers.map(teacher => ({ ...teacher, practitionerIds: teacher.practitionerIds.filter(id => !selected.has(id)) })), profile]);
}

export function activeCounselorsForPractitioner(teachers, practitionerId) {
  return teachers.filter(teacher => teacher.active && !teacher.quarantined && teacher.practitionerIds.includes(practitionerId));
}

export function prescriptionPractitioners(practitioners, role, profileId, teachers) {
  return practitioners.filter(item => {
    if (!item.active || item.quarantined) return false;
    const owners = activeCounselorsForPractitioner(teachers, item.id);
    return role === "guild-master" ? owners.length === 0 : role === "counselor" && owners.length === 1 && owners[0].id === profileId;
  });
}

export function updateCounselorAvatar(teachers, teacherId, path, actorRole, actorId) {
  if (!COUNSELOR_AVATARS.some(item=>item.path===path) || !(actorRole==="guild-master" || (actorRole==="counselor" && actorId===teacherId))) return teachers;
  return teachers.map(teacher=>teacher.id===teacherId ? {...teacher,avatarSrc:path} : teacher);
}

export function practitionerIdsForTeacher(teachers, teacherId) {
  return new Set(teachers.find(teacher => teacher.id === teacherId && teacher.active && !teacher.quarantined)?.practitionerIds || []);
}

export function authorizedPractitionersForSession(practitioners, role, profileId, teachers) {
  const active = practitioners.filter(item => item.active && !item.quarantined);
  if (role === "guild-master") return active;
  if (role !== "counselor") return [];
  const authorizedIds = practitionerIdsForTeacher(teachers, profileId);
  return active.filter(item => authorizedIds.has(item.id));
}

export function completedCyclesForPractitioners(cyclePlans, practitioners, normalizePlan) {
  const authorizedNames = new Set(practitioners.map(item => item.name));
  return Object.entries(cyclePlans).filter(([name, rawPlan]) => {
    if (!authorizedNames.has(name)) return false;
    const plan = normalizePlan(rawPlan);
    return plan.workoutIds.length > 0 && plan.completed.length >= plan.totalCycles * plan.workoutIds.length;
  });
}

export function workoutIsPrescribedForPractitioners(workoutId, cyclePlans, practitioners, normalizePlan) {
  const authorizedNames = new Set(practitioners.map(item => item.name));
  return Object.entries(cyclePlans).some(([name, plan]) => authorizedNames.has(name) && normalizePlan(plan).workoutIds.includes(workoutId));
}

export function practitionerLinkLabel(count, preserved = false) {
  if (count === 0) return preserved ? "Nenhum vínculo preservado" : "Nenhum praticante vinculado";
  if (count === 1) return preserved ? "1 vínculo preservado" : "1 praticante vinculado";
  return preserved ? `${count} vínculos preservados` : `${count} praticantes vinculados`;
}

export function quarantineTeacher(teachers, teacherId, actorRole, quarantinedAt) {
  if (actorRole !== "guild-master") return teachers;
  return normalizeTeacherProfiles(teachers.map(teacher => teacher.id === teacherId && !teacher.quarantined
    ? { ...teacher, active: false, quarantined: true, quarantinedAt, practitionerIds: [] }
    : teacher));
}

export function restoreTeacher(teachers, teacherId, actorRole) {
  if (actorRole !== "guild-master") return teachers;
  return normalizeTeacherProfiles(teachers.map(teacher => teacher.id === teacherId && teacher.quarantined
    ? { ...teacher, active: true, quarantined: false, quarantinedAt: null, practitionerIds: [] }
    : teacher));
}

export function permanentlyDeleteTeacher(teachers, teacherId, confirmation, actorRole) {
  if (actorRole !== "guild-master" || String(confirmation).trim() !== "excluir") return teachers;
  const target = teachers.find(teacher => teacher.id === teacherId);
  if (!target?.quarantined) return teachers;
  return teachers.filter(teacher => teacher.id !== teacherId);
}

export function canAccessPractitioner(role, profileId, practitionerId, teachers) {
  if (role === "guild-master") return true;
  return role === "counselor" && practitionerIdsForTeacher(teachers, profileId).has(practitionerId);
}

export function writeAccessSession(storage, profile) {
  storage.setItem(ACCESS_SESSION_KEY, JSON.stringify({ role: profile.role, profileId: profile.id }));
}

export function readAccessSession(storage, teachers) {
  try {
    const session = JSON.parse(storage.getItem(ACCESS_SESSION_KEY) || "null");
    if (session?.role === "guild-master" && session.profileId === "guild-master") return session;
    const teacher = teachers.find(item => item.id === session?.profileId && item.role === "counselor" && item.active && !item.quarantined);
    return teacher && session.role === "counselor" ? session : null;
  } catch {
    return null;
  }
}

export function clearAccessSession(storage) {
  storage.removeItem(ACCESS_SESSION_KEY);
}

export function resolveAdministrativeAuthPhase({ ready, profile, session, role, profileId }) {
  if (!ready) return "loading";
  if (!profile || !["guild-master", "counselor"].includes(role)) return "denied";
  if (session?.role === role && session?.profileId === profileId) return "authenticated";
  return "pin";
}

export function shouldMountAdministrativePanel(phase, requested) {
  return phase === "authenticated" && Boolean(requested);
}
