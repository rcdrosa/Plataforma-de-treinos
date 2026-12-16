import {CURRENT_TEMPORADA} from "../gamificacao/configuracao-temporada.mjs";
import { AVATAR_VARIANTE_PADRAO, avatarCombinationIsValid, normalizarVarianteAvatar, resolveAvatarClass, TREINO_CLASS_NAMES } from "../gamificacao/catalogo-avatares.mjs";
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
  // A3: a busca do professor acha pelo nome ou pelo apelido.
  return term ? entries.filter(entry => {
    const perfil = entry.item ?? entry;
    return normalizeAlunoSearch(perfil?.name).includes(term) || normalizeAlunoSearch(perfil?.nickname).includes(term);
  }) : entries;
}

// A3 (LGPD): apelido opcional, com o mesmo limite do nome. Vazio = sem apelido (o campo nem é gravado).
export const ALUNO_APELIDO_MAX_LENGTH = ALUNO_NOME_MAX_LENGTH;

export function normalizeAlunoApelido(value) {
  return typeof value === "string" ? normalizeAlunoNome(value) : "";
}

// Nome que o PRÓPRIO aluno vê (painel, PIN, fim do treino): o apelido, se houver; senão o nome.
export function nomeExibicaoAluno(perfil) {
  return normalizeAlunoApelido(perfil?.nickname) || String(perfil?.name || "");
}

// Cartão da escolha de perfil: o apelido, se houver; senão só o primeiro nome (como antes).
export function nomeCartaoAluno(perfil) {
  return normalizeAlunoApelido(perfil?.nickname) || alunoFirstName(perfil?.name);
}

// Telas do professor (cadastro e lista): os dois, "Nome Completo (Apelido)".
export function nomeCompletoComApelido(perfil) {
  const apelido = normalizeAlunoApelido(perfil?.nickname);
  return apelido ? `${perfil?.name || ""} (${apelido})` : String(perfil?.name || "");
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

// A1 (LGPD): o aluno não tem mais data de nascimento nem idade; só nome (e apelido opcional).
export function civilToday(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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
    nickname: normalizeAlunoApelido(profile.nickname),
    className: profile.className || ALUNO_INITIAL_CLASS,
    avatarVariant: normalizarVarianteAvatar(profile),
    pin: profile.pin || ALUNO_INITIAL_PIN,
    counselorId: treinadorLink(treinadores, profile.id),
  } : { id: "", name: "", nickname: "", className: ALUNO_INITIAL_CLASS, avatarVariant: AVATAR_VARIANTE_PADRAO, pin: ALUNO_INITIAL_PIN, counselorId: "" };
}

// `today` e `profiles` continuam aceitos por compatibilidade com quem chama; nenhuma regra depende deles hoje.
export function validateCadastroAluno({ draft, profiles: perfis = [], teachers: treinadores = [], today = civilToday(), editingId = "" } = {}) {
  const errors = {};
  const name = normalizeAlunoNome(draft?.name);
  if (!name) errors.name = "Informe o nome completo.";
  else if (name.length > ALUNO_NOME_MAX_LENGTH) errors.name = `Use no máximo ${ALUNO_NOME_MAX_LENGTH} caracteres.`;
  const nickname = normalizeAlunoApelido(draft?.nickname);
  if (nickname.length > ALUNO_APELIDO_MAX_LENGTH) errors.nickname = `Use no máximo ${ALUNO_APELIDO_MAX_LENGTH} caracteres.`;
  // A2 (LGPD): escolha "Avatar 1" (a) ou "Avatar 2" (b); nada de gênero.
  if (!/^(a|b)$/.test(String(draft?.avatarVariant))) errors.avatarVariant = "Escolha o Avatar 1 ou o Avatar 2.";
  const avatarClass = resolveAvatarClass(draft?.className);
  if (!avatarClass) errors.className = "Escolha uma classe válida.";
  else if (!errors.avatarVariant && !avatarCombinationIsValid(avatarClass.id, draft?.avatarVariant)) errors.avatarVariant = `${avatarClass.name} está disponível somente no Avatar 1.`;
  if (!/^\d{4}$/.test(String(draft?.pin || ""))) errors.pin = "O PIN deve ter exatamente quatro dígitos.";
  const treinadorId = String(draft?.counselorId || "");
  if (treinadorId && !validTreinadores(treinadores).some(item => item.id === treinadorId)) errors.counselorId = "Escolha um Treinador ativo.";
  // Nomes repetidos são permitidos (Parte B: os dados de cada aluno ficam pelo id). A tela só mostra um aviso
  // leve, calculado por alunoComMesmoNome (chave-aluno.mjs); aqui nada bloqueia por nome.
  return { valid: Object.keys(errors).length === 0, errors, normalized: { name, nickname, classId: avatarClass?.id || "", className: avatarClass?.name || draft?.className, avatarVariant: draft?.avatarVariant, pin: String(draft?.pin || ""), counselorId: treinadorId } };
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
  const profile = { id, name: validation.normalized.name, ...(validation.normalized.nickname ? { nickname: validation.normalized.nickname } : {}), role: "practitioner", classId: validation.normalized.classId, className: validation.normalized.className, level: 1, xpBalance: 0, xpTotal: 0, progressionSeasonId: CURRENT_TEMPORADA.id, initials: initials(validation.normalized.name), color: "ember", pin: validation.normalized.pin, active: true, quarantined: false, avatarVariant: validation.normalized.avatarVariant, isTestData: false };
  const nextTreinadores = linkTreinador(treinadores, id, validation.normalized.counselorId);
  return { ok: true, authorized: true, profile, profiles: [...perfis, profile], teachers: nextTreinadores, teachersChanged: JSON.stringify(nextTreinadores) !== JSON.stringify(treinadores) };
}

export function prepareCadastroAlunoEdit({ access, draft, profiles: perfis = [], teachers: treinadores = [], today } = {}) {
  if (!canManageCadastroAluno(access)) return { ok: false, authorized: false, errors: { form: "Acesso negado." } };
  const current = perfis.find(profile => profile.id === draft?.id);
  if (!current) return { ok: false, authorized: true, errors: { form: "Perfil não encontrado." } };
  const validation = validateCadastroAluno({ draft, profiles: perfis, teachers: treinadores, today, editingId: current.id });
  if (!validation.valid) return { ok: false, authorized: true, errors: validation.errors };
  // A1/A2: editar um perfil antigo também apaga a data de nascimento e o gênero que ele ainda tinha guardados.
  const semDataNascimento = { ...current };
  delete semDataNascimento.birthDate;
  delete semDataNascimento.avatarGender;
  // A3: apelido vazio = sem apelido (o campo sai do perfil).
  if (validation.normalized.nickname) semDataNascimento.nickname = validation.normalized.nickname;
  else delete semDataNascimento.nickname;
  const profile = { ...semDataNascimento, name: validation.normalized.name, classId: validation.normalized.classId, className: validation.normalized.className, avatarVariant: validation.normalized.avatarVariant, pin: validation.normalized.pin, initials: initials(validation.normalized.name) };
  const nextTreinadores = linkTreinador(treinadores, current.id, validation.normalized.counselorId);
  const changed = JSON.stringify(profile) !== JSON.stringify(current) || JSON.stringify(nextTreinadores) !== JSON.stringify(treinadores);
  return { ok: true, authorized: true, changed, profile, profiles: changed ? perfis.map(item => item.id === current.id ? profile : item) : perfis, teachers: changed ? nextTreinadores : treinadores, teachersChanged: JSON.stringify(nextTreinadores) !== JSON.stringify(treinadores) };
}
