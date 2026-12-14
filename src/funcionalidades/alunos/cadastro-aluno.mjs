import {CURRENT_TEMPORADA} from "../gamificacao/configuracao-temporada.mjs";
import { avatarCombinationIsValid, resolveAvatarClass, TREINO_CLASS_NAMES } from "../gamificacao/catalogo-avatares.mjs";
export const ALUNO_NOME_MAX_LENGTH = 120;
export const ALUNO_INITIAL_CLASS = "Aprendiz";
export const ALUNO_INITIAL_PIN = "0000";
export const TREINO_CLASSES = TREINO_CLASS_NAMES;

export function normalizeAlunoNome(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

export function normalizeAlunoSearch(value) {
  return normalizeAlunoNome(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

export function filterAlunoEntries(entries = [], query = "") {
  const term = normalizeAlunoSearch(query);
  return term ? entries.filter(entry => normalizeAlunoSearch(entry.item?.name ?? entry.name).includes(term)) : entries;
}

export function prepareAlunoPinChange({ access, profiles: perfis = [], practitionerId, pin, confirmation } = {}) {
  if (!canManageCadastroAluno(access)) return { ok: false, errors: { form: "Acesso negado." } };
  const profile = perfis.find(item => item.id === practitionerId && item.active && !item.quarantined);
  if (!profile) return { ok: false, errors: { form: "Praticante ativo não encontrado." } };
  if (!/^\d{4}$/.test(String(pin ?? ""))) return { ok: false, errors: { pin: "O PIN deve ter exatamente quatro dígitos." } };
  if (pin !== confirmation) return { ok: false, errors: { confirmation: "Os PINs informados não coincidem." } };
  return { ok: true, profiles: perfis.map(item => item.id === practitionerId ? { ...item, pin } : item) };
}

export function alunoFirstName(value) {
  return normalizeAlunoNome(value).split(" ")[0] || "";
}

export function parseCivilNascimentoDate(value) {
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

export function formatCivilNascimentoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

export function civilToday(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function alunoAge(nascimentoDate, today = civilToday()) {
  const nascimento = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(nascimentoDate || ""));
  const current = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today || ""));
  if (!nascimento || !current) return null;
  let age = Number(current[1]) - Number(nascimento[1]);
  if (`${current[2]}-${current[3]}` < `${nascimento[2]}-${nascimento[3]}`) age -= 1;
  return age;
}

export function canManageCadastroAluno(access = {}) {
  return access.role === "guild-master"
    && access.authenticated === true
    && access.panelAuthorized === true
    && access.hasManagementPermission === true;
}

export function validTreinadores(treinadores = []) {
  return treinadores.filter(item => item?.role === "counselor" && item.active === true && item.quarantined !== true && typeof item.id === "string" && item.id);
}

const alunoNomeCollator = new Intl.Collator("pt-BR", { sensitivity: "base", usage: "sort" });

export function comparePerfisAluno(left, right) {
  const byName = alunoNomeCollator.compare(normalizeAlunoNome(left?.name), normalizeAlunoNome(right?.name));
  return byName || String(left?.id || "").localeCompare(String(right?.id || ""));
}

export function sortPerfisAluno(perfis = []) {
  return [...perfis].sort(comparePerfisAluno);
}

function treinadorLink(treinadores, practitionerId) {
  return treinadores.find(item => Array.isArray(item.practitionerIds) && item.practitionerIds.includes(practitionerId))?.id || "";
}

export function cadastroAlunoDraft(profile, treinadores = []) {
  return profile ? {
    id: profile.id,
    name: profile.name || "",
    birthDate: profile.birthDate || "",
    className: profile.className || ALUNO_INITIAL_CLASS,
    avatarGender: profile.avatarGender || "female",
    pin: profile.pin || ALUNO_INITIAL_PIN,
    counselorId: treinadorLink(treinadores, profile.id),
  } : { id: "", name: "", birthDate: "", className: ALUNO_INITIAL_CLASS, avatarGender: "female", pin: ALUNO_INITIAL_PIN, counselorId: "" };
}

export function validateCadastroAluno({ draft, profiles: perfis = [], teachers: treinadores = [], today = civilToday(), editingId = "" } = {}) {
  const errors = {};
  const name = normalizeAlunoNome(draft?.name);
  if (!name) errors.name = "Informe o nome completo.";
  else if (name.length > ALUNO_NOME_MAX_LENGTH) errors.name = `Use no máximo ${ALUNO_NOME_MAX_LENGTH} caracteres.`;
  const nascimentoDate = parseCivilNascimentoDate(draft?.birthDate);
  if (!nascimentoDate) errors.birthDate = "Informe uma data válida em dd/mm/aaaa.";
  else if (nascimentoDate > today) errors.birthDate = "A data de nascimento não pode ser futura.";
  if (!/^(female|male)$/.test(String(draft?.avatarGender))) errors.avatarGender = "Escolha um gênero válido.";
  const avatarClass = resolveAvatarClass(draft?.className);
  if (!avatarClass) errors.className = "Escolha uma classe válida.";
  else if (!avatarCombinationIsValid(avatarClass.id, draft?.avatarGender)) errors.avatarGender = avatarClass.id === "cunha" ? "Cunhã está disponível somente com o gênero feminino." : "Esta combinação de classe e gênero não possui avatar oficial.";
  if (!/^\d{4}$/.test(String(draft?.pin || ""))) errors.pin = "O PIN deve ter exatamente quatro dígitos.";
  const treinadorId = String(draft?.counselorId || "");
  if (treinadorId && !validTreinadores(treinadores).some(item => item.id === treinadorId)) errors.counselorId = "Escolha um Conselheiro ativo.";
  if (name && nascimentoDate && perfis.some(profile => profile.id !== editingId && normalizeAlunoSearch(profile.name) === normalizeAlunoSearch(name) && profile.birthDate === nascimentoDate)) errors.name = "Já existe um perfil com este nome completo e nascimento.";
  return { valid: Object.keys(errors).length === 0, errors, normalized: { name, birthDate: nascimentoDate, classId: avatarClass?.id || "", className: avatarClass?.name || draft?.className, avatarGender: draft?.avatarGender, pin: String(draft?.pin || ""), counselorId: treinadorId } };
}

function initials(name) {
  return name.split(" ").slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("pt-BR");
}

function linkTreinador(treinadores, practitionerId, treinadorId) {
  return treinadores.map(teacher => {
    const ids = Array.isArray(teacher.practitionerIds) ? teacher.practitionerIds.filter(id => id !== practitionerId) : [];
    return teacher.id === treinadorId ? { ...teacher, practitionerIds: [...ids, practitionerId] } : { ...teacher, practitionerIds: ids };
  });
}

export function prepareCadastroAluno({ access, draft, profiles: perfis = [], teachers: treinadores = [], createId, today } = {}) {
  if (!canManageCadastroAluno(access)) return { ok: false, authorized: false, errors: { form: "Acesso negado." } };
  const validation = validateCadastroAluno({ draft, profiles: perfis, teachers: treinadores, today });
  if (!validation.valid) return { ok: false, authorized: true, errors: validation.errors };
  const id = typeof createId === "function" ? String(createId()) : "";
  if (!id || perfis.some(profile => profile.id === id)) return { ok: false, authorized: true, errors: { form: "Não foi possível gerar um ID único." } };
  const profile = { id, name: validation.normalized.name, role: "practitioner", classId: validation.normalized.classId, className: validation.normalized.className, level: 1, xpBalance: 0, xpTotal: 0, progressionSeasonId: CURRENT_TEMPORADA.id, initials: initials(validation.normalized.name), color: "ember", pin: validation.normalized.pin, birthDate: validation.normalized.birthDate, active: true, quarantined: false, avatarGender: validation.normalized.avatarGender, isTestData: false };
  const nextTreinadores = linkTreinador(treinadores, id, validation.normalized.counselorId);
  return { ok: true, authorized: true, profile, profiles: [...perfis, profile], teachers: nextTreinadores, teachersChanged: JSON.stringify(nextTreinadores) !== JSON.stringify(treinadores) };
}

export function prepareCadastroAlunoEdit({ access, draft, profiles: perfis = [], teachers: treinadores = [], today } = {}) {
  if (!canManageCadastroAluno(access)) return { ok: false, authorized: false, errors: { form: "Acesso negado." } };
  const current = perfis.find(profile => profile.id === draft?.id);
  if (!current) return { ok: false, authorized: true, errors: { form: "Perfil não encontrado." } };
  const validation = validateCadastroAluno({ draft, profiles: perfis, teachers: treinadores, today, editingId: current.id });
  if (!validation.valid) return { ok: false, authorized: true, errors: validation.errors };
  const profile = { ...current, name: validation.normalized.name, birthDate: validation.normalized.birthDate, classId: validation.normalized.classId, className: validation.normalized.className, avatarGender: validation.normalized.avatarGender, pin: validation.normalized.pin, initials: initials(validation.normalized.name) };
  const nextTreinadores = linkTreinador(treinadores, current.id, validation.normalized.counselorId);
  const changed = JSON.stringify(profile) !== JSON.stringify(current) || JSON.stringify(nextTreinadores) !== JSON.stringify(treinadores);
  return { ok: true, authorized: true, changed, profile, profiles: changed ? perfis.map(item => item.id === current.id ? profile : item) : perfis, teachers: changed ? nextTreinadores : treinadores, teachersChanged: JSON.stringify(nextTreinadores) !== JSON.stringify(treinadores) };
}
