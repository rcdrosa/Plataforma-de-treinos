import {CURRENT_SEASON} from "./season-config.mjs";
import { avatarCombinationIsValid, resolveAvatarClass, TRAINING_CLASS_NAMES } from "./avatar-catalog.mjs";
export const PRACTITIONER_NAME_MAX_LENGTH = 120;
export const PRACTITIONER_INITIAL_CLASS = "Aprendiz";
export const PRACTITIONER_INITIAL_PIN = "0000";
export const TRAINING_CLASSES = TRAINING_CLASS_NAMES;

export function normalizePractitionerName(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

export function normalizePractitionerSearch(value) {
  return normalizePractitionerName(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

export function filterPractitionerEntries(entries = [], query = "") {
  const term = normalizePractitionerSearch(query);
  return term ? entries.filter(entry => normalizePractitionerSearch(entry.item?.name ?? entry.name).includes(term)) : entries;
}

export function preparePractitionerPinChange({ access, profiles = [], practitionerId, pin, confirmation } = {}) {
  if (!canManagePractitionerRegistration(access)) return { ok: false, errors: { form: "Acesso negado." } };
  const profile = profiles.find(item => item.id === practitionerId && item.active && !item.quarantined);
  if (!profile) return { ok: false, errors: { form: "Praticante ativo não encontrado." } };
  if (!/^\d{4}$/.test(String(pin ?? ""))) return { ok: false, errors: { pin: "O PIN deve ter exatamente quatro dígitos." } };
  if (pin !== confirmation) return { ok: false, errors: { confirmation: "Os PINs informados não coincidem." } };
  return { ok: true, profiles: profiles.map(item => item.id === practitionerId ? { ...item, pin } : item) };
}

export function practitionerFirstName(value) {
  return normalizePractitionerName(value).split(" ")[0] || "";
}

export function parseCivilBirthDate(value) {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
  if (isoMatch) {
    const [, yearText, monthText, dayText] = isoMatch;
    const probe = new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
    return probe.getFullYear() === Number(yearText) && probe.getMonth() === Number(monthText) - 1 && probe.getDate() === Number(dayText) ? `${yearText}-${monthText}-${dayText}` : null;
  }
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value || "").trim());
  if (!match) return null;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText), month = Number(monthText), year = Number(yearText);
  const probe = new Date(year, month - 1, day);
  if (probe.getFullYear() !== year || probe.getMonth() !== month - 1 || probe.getDate() !== day) return null;
  return `${yearText}-${monthText}-${dayText}`;
}

export function formatCivilBirthDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

export function civilToday(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function practitionerAge(birthDate, today = civilToday()) {
  const birth = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthDate || ""));
  const current = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today || ""));
  if (!birth || !current) return null;
  let age = Number(current[1]) - Number(birth[1]);
  if (`${current[2]}-${current[3]}` < `${birth[2]}-${birth[3]}`) age -= 1;
  return age;
}

export function canManagePractitionerRegistration(access = {}) {
  return access.role === "guild-master"
    && access.authenticated === true
    && access.panelAuthorized === true
    && access.hasManagementPermission === true;
}

export function validCounselors(teachers = []) {
  return teachers.filter(item => item?.role === "counselor" && item.active === true && item.quarantined !== true && typeof item.id === "string" && item.id);
}

const practitionerNameCollator = new Intl.Collator("pt-BR", { sensitivity: "base", usage: "sort" });

export function comparePractitionerProfiles(left, right) {
  const byName = practitionerNameCollator.compare(normalizePractitionerName(left?.name), normalizePractitionerName(right?.name));
  return byName || String(left?.id || "").localeCompare(String(right?.id || ""));
}

export function sortPractitionerProfiles(profiles = []) {
  return [...profiles].sort(comparePractitionerProfiles);
}

function counselorLink(teachers, practitionerId) {
  return teachers.find(item => Array.isArray(item.practitionerIds) && item.practitionerIds.includes(practitionerId))?.id || "";
}

export function practitionerRegistrationDraft(profile, teachers = []) {
  return profile ? {
    id: profile.id,
    name: profile.name || "",
    birthDate: profile.birthDate || "",
    className: profile.className || PRACTITIONER_INITIAL_CLASS,
    avatarGender: profile.avatarGender || "female",
    pin: profile.pin || PRACTITIONER_INITIAL_PIN,
    counselorId: counselorLink(teachers, profile.id),
  } : { id: "", name: "", birthDate: "", className: PRACTITIONER_INITIAL_CLASS, avatarGender: "female", pin: PRACTITIONER_INITIAL_PIN, counselorId: "" };
}

export function validatePractitionerRegistration({ draft, profiles = [], teachers = [], today = civilToday(), editingId = "" } = {}) {
  const errors = {};
  const name = normalizePractitionerName(draft?.name);
  if (!name) errors.name = "Informe o nome completo.";
  else if (name.length > PRACTITIONER_NAME_MAX_LENGTH) errors.name = `Use no máximo ${PRACTITIONER_NAME_MAX_LENGTH} caracteres.`;
  const birthDate = parseCivilBirthDate(draft?.birthDate);
  if (!birthDate) errors.birthDate = "Informe uma data válida em dd/mm/aaaa.";
  else if (birthDate > today) errors.birthDate = "A data de nascimento não pode ser futura.";
  if (!/^(female|male)$/.test(String(draft?.avatarGender))) errors.avatarGender = "Escolha um gênero válido.";
  const avatarClass = resolveAvatarClass(draft?.className);
  if (!avatarClass) errors.className = "Escolha uma classe válida.";
  else if (!avatarCombinationIsValid(avatarClass.id, draft?.avatarGender)) errors.avatarGender = avatarClass.id === "cunha" ? "Cunhã está disponível somente com o gênero feminino." : "Esta combinação de classe e gênero não possui avatar oficial.";
  if (!/^\d{4}$/.test(String(draft?.pin || ""))) errors.pin = "O PIN deve ter exatamente quatro dígitos.";
  const counselorId = String(draft?.counselorId || "");
  if (counselorId && !validCounselors(teachers).some(item => item.id === counselorId)) errors.counselorId = "Escolha um Conselheiro ativo.";
  if (name && birthDate && profiles.some(profile => profile.id !== editingId && normalizePractitionerSearch(profile.name) === normalizePractitionerSearch(name) && profile.birthDate === birthDate)) errors.name = "Já existe um perfil com este nome completo e nascimento.";
  return { valid: Object.keys(errors).length === 0, errors, normalized: { name, birthDate, classId: avatarClass?.id || "", className: avatarClass?.name || draft?.className, avatarGender: draft?.avatarGender, pin: String(draft?.pin || ""), counselorId } };
}

function initials(name) {
  return name.split(" ").slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("pt-BR");
}

function linkCounselor(teachers, practitionerId, counselorId) {
  return teachers.map(teacher => {
    const ids = Array.isArray(teacher.practitionerIds) ? teacher.practitionerIds.filter(id => id !== practitionerId) : [];
    return teacher.id === counselorId ? { ...teacher, practitionerIds: [...ids, practitionerId] } : { ...teacher, practitionerIds: ids };
  });
}

export function preparePractitionerRegistration({ access, draft, profiles = [], teachers = [], createId, today } = {}) {
  if (!canManagePractitionerRegistration(access)) return { ok: false, authorized: false, errors: { form: "Acesso negado." } };
  const validation = validatePractitionerRegistration({ draft, profiles, teachers, today });
  if (!validation.valid) return { ok: false, authorized: true, errors: validation.errors };
  const id = typeof createId === "function" ? String(createId()) : "";
  if (!id || profiles.some(profile => profile.id === id)) return { ok: false, authorized: true, errors: { form: "Não foi possível gerar um ID único." } };
  const profile = { id, name: validation.normalized.name, role: "practitioner", classId: validation.normalized.classId, className: validation.normalized.className, level: 1, xpBalance: 0, xpTotal: 0, progressionSeasonId: CURRENT_SEASON.id, initials: initials(validation.normalized.name), color: "ember", pin: validation.normalized.pin, birthDate: validation.normalized.birthDate, active: true, quarantined: false, avatarGender: validation.normalized.avatarGender, isTestData: false };
  const nextTeachers = linkCounselor(teachers, id, validation.normalized.counselorId);
  return { ok: true, authorized: true, profile, profiles: [...profiles, profile], teachers: nextTeachers, teachersChanged: JSON.stringify(nextTeachers) !== JSON.stringify(teachers) };
}

export function preparePractitionerRegistrationEdit({ access, draft, profiles = [], teachers = [], today } = {}) {
  if (!canManagePractitionerRegistration(access)) return { ok: false, authorized: false, errors: { form: "Acesso negado." } };
  const current = profiles.find(profile => profile.id === draft?.id);
  if (!current) return { ok: false, authorized: true, errors: { form: "Perfil não encontrado." } };
  const validation = validatePractitionerRegistration({ draft, profiles, teachers, today, editingId: current.id });
  if (!validation.valid) return { ok: false, authorized: true, errors: validation.errors };
  const profile = { ...current, name: validation.normalized.name, birthDate: validation.normalized.birthDate, classId: validation.normalized.classId, className: validation.normalized.className, avatarGender: validation.normalized.avatarGender, pin: validation.normalized.pin, initials: initials(validation.normalized.name) };
  const nextTeachers = linkCounselor(teachers, current.id, validation.normalized.counselorId);
  const changed = JSON.stringify(profile) !== JSON.stringify(current) || JSON.stringify(nextTeachers) !== JSON.stringify(teachers);
  return { ok: true, authorized: true, changed, profile, profiles: changed ? profiles.map(item => item.id === current.id ? profile : item) : profiles, teachers: changed ? nextTeachers : teachers, teachersChanged: JSON.stringify(nextTeachers) !== JSON.stringify(teachers) };
}
