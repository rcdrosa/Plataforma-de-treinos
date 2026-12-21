import {TREINADOR_AVATARS} from "../gamificacao/catalogo-avatares-equipe.mjs";
import { INITIAL_PERFIL_PIN } from "../alunos/pin-perfil.mjs";

export const TREINADORES_STORAGE_KEY = "terra-treinadores-v1";
export const ACCESS_SESSION_KEY = "terra-sessao-acesso-v1";

// MODELO de perfil de treinador (forma dos dados), usado só nos testes e no tipo PerfilTreinador. Desde o lote
// "modo-base-real" o app NÃO cria este perfil: sem treinadores guardados, a lista começa vazia.
export const initialPerfisTreinador = [
  {
    id: "counselor-initial",
    name: "Treinadora",
    role: "counselor",
    roleLabel: "Professor",
    className: "Treinadora",
    level: 1,
    initials: "CO",
    color: "moss",
    avatarSrc: "/avatars/conselheira-pro-dai.png",
    pin: INITIAL_PERFIL_PIN,
    practitionerIds: ["practitioner-ana", "practitioner-davi"],
    active: true,
    quarantined: false,
    quarantinedAt: null,
  },
];

// A2/A4 (LGPD): o professor tem nome e a escolha Avatar 1/Avatar 2 (avatarSrc, uma das TREINADOR_AVATARS).
// "presentation" (Conselheira/Conselheiro) e "avatarGender" de dados antigos são descartados aqui; a imagem
// guardada (avatarSrc) não muda, então cada professor continua com a MESMA imagem de antes.
// O rótulo do cargo passa a ser neutro: "Professor".
// Lote modo-base-real (cargos): este é o VALOR gravado em roleLabel e continua "Professor"; a tela mostra
// "Treinador" pelo mapa de exibição (rotuloCargoExibicao, em src/compartilhado/utilitarios/rotulos-exibicao.mjs).
export const ROTULO_PROFESSOR = "Professor";

export function normalizePerfisTreinador(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(item => item && item.role === "counselor").map((item, index) => {
    const quarentenado = Boolean(item.quarantined || item.archived);
    // C13: lista de alunos guardada pelo professor arquivado (só existe enquanto ele está arquivado)
    const guardados = quarentenado && Array.isArray(item.practitionerIdsArquivados) ? [...new Set(item.practitionerIdsArquivados.map(String))] : [];
    return {
      id: String(item.id || `counselor-${index + 1}`),
      name: String(item.name || "Treinador"),
      role: "counselor",
      roleLabel: ROTULO_PROFESSOR,
      className: item.className || "Treinador",
      level: 1,
      initials: item.initials || String(item.name || "PR").slice(0, 2).toUpperCase(),
      color: item.color || "moss",
      avatarSrc: item.avatarSrc || "/avatars/conselheira-pro-dai.png",
      pin: typeof item.pin === "string" && /^\d{4}$/.test(item.pin) ? item.pin : INITIAL_PERFIL_PIN,
      practitionerIds: Array.isArray(item.practitionerIds) ? [...new Set(item.practitionerIds.map(String))] : [],
      active: quarentenado ? false : item.active !== false,
      quarantined: quarentenado,
      quarantinedAt: quarentenado ? item.quarantinedAt || item.archivedAt || null : null,
      ...(guardados.length ? { practitionerIdsArquivados: guardados } : {}),
    };
  });
}

export function createPerfilTreinador(input, createId = () => `counselor-${Date.now()}`, actorRole) {
  if (actorRole !== "guild-master") return null;
  const name = String(input.name || "").trim();
  if (!name) return null;
  return normalizePerfisTreinador([{
    id: createId(),
    name,
    role: "counselor",
    avatarSrc: TREINADOR_AVATARS.some(item=>item.path===input.avatarSrc) ? input.avatarSrc : TREINADOR_AVATARS[0].path,
    practitionerIds: input.practitionerIds || [],
    pin: INITIAL_PERFIL_PIN,
  }])[0];
}

export function updatePerfilTreinador(treinadores, treinadorId, changes, actorRole) {
  if (actorRole !== "guild-master") return treinadores;
  const selected = new Set(changes.practitionerIds || []);
  return normalizePerfisTreinador(treinadores.map(teacher => teacher.id === treinadorId ? { ...teacher, ...changes, avatarSrc: TREINADOR_AVATARS.some(item=>item.path===changes.avatarSrc) ? changes.avatarSrc : teacher.avatarSrc, role: "counselor" } : { ...teacher, practitionerIds: teacher.practitionerIds.filter(id => !selected.has(id)) }));
}

export function addPerfilTreinador(treinadores, profile) {
  const selected = new Set(profile.practitionerIds);
  return normalizePerfisTreinador([...treinadores.map(teacher => ({ ...teacher, practitionerIds: teacher.practitionerIds.filter(id => !selected.has(id)) })), profile]);
}

export function activeTreinadoresForAluno(treinadores, practitionerId) {
  return treinadores.filter(teacher => teacher.active && !teacher.quarantined && teacher.practitionerIds.includes(practitionerId));
}

// C4 (regra do Ricardo): o professor administrador prescreve para qualquer aluno ativo (antes: só os sem professor).
// O professor prescreve só para os alunos vinculados a ele (e a mais ninguém).
export function prescriptionPractitioners(alunos, role, perfilId, treinadores) {
  return alunos.filter(item => {
    if (!item.active || item.quarantined) return false;
    if (role === "guild-master") return true;
    const owners = activeTreinadoresForAluno(treinadores, item.id);
    return role === "counselor" && owners.length === 1 && owners[0].id === perfilId;
  });
}

export function updateTreinadorAvatar(treinadores, treinadorId, path, actorRole, actorId) {
  if (!TREINADOR_AVATARS.some(item=>item.path===path) || !(actorRole==="guild-master" || (actorRole==="counselor" && actorId===treinadorId))) return treinadores;
  return treinadores.map(teacher=>teacher.id===treinadorId ? {...teacher,avatarSrc:path} : teacher);
}

export function alunoIdsForTreinador(treinadores, treinadorId) {
  return new Set(treinadores.find(teacher => teacher.id === treinadorId && teacher.active && !teacher.quarantined)?.practitionerIds || []);
}

export function authorizedAlunosForSession(alunos, role, perfilId, treinadores) {
  const active = alunos.filter(item => item.active && !item.quarantined);
  if (role === "guild-master") return active;
  if (role !== "counselor") return [];
  const authorizedIds = alunoIdsForTreinador(treinadores, perfilId);
  return active.filter(item => authorizedIds.has(item.id));
}

// planosCiclo é { [id do aluno]: plano } (Parte B): o filtro compara ids, não nomes.
export function completedCiclosForAlunos(planosCiclo, alunos, normalizePlan) {
  const authorizedIds = new Set(alunos.map(item => item.id).filter(Boolean));
  return Object.entries(planosCiclo).filter(([id, rawPlan]) => {
    if (!authorizedIds.has(id)) return false;
    const plan = normalizePlan(rawPlan);
    return plan.workoutIds.length > 0 && plan.completed.length >= plan.totalCycles * plan.workoutIds.length;
  });
}

export function treinoIsPrescritoForAlunos(treinoId, planosCiclo, alunos, normalizePlan) {
  const authorizedIds = new Set(alunos.map(item => item.id).filter(Boolean));
  return Object.entries(planosCiclo).some(([id, plan]) => authorizedIds.has(id) && normalizePlan(plan).workoutIds.includes(treinoId));
}

export function alunoLinkLabel(count, preserved = false) {
  if (count === 0) return preserved ? "Nenhum vínculo preservado" : "Nenhum aluno vinculado";
  if (count === 1) return preserved ? "1 vínculo preservado" : "1 aluno vinculado";
  return preserved ? `${count} vínculos preservados` : `${count} alunos vinculados`;
}

/** C13: alunos que o professor arquivado guardou (voltam ao restaurar, se ainda estiverem sem outro professor). */
export function alunosGuardadosDoProfessor(professor) {
  return Array.isArray(professor?.practitionerIdsArquivados) ? [...professor.practitionerIdsArquivados] : [];
}

// C13: arquivar encerra o vínculo ativo (os alunos ficam livres para outro professor) mas GUARDA a lista
// em practitionerIdsArquivados (campo novo, dentro de terra-treinadores-v1; nenhuma chave nova do navegador).
export function treinadorQuarentena(treinadores, treinadorId, actorRole, quarentenadoAt) {
  if (actorRole !== "guild-master") return treinadores;
  return normalizePerfisTreinador(treinadores.map(teacher => teacher.id === treinadorId && !teacher.quarantined
    ? { ...teacher, active: false, quarantined: true, quarantinedAt: quarentenadoAt, practitionerIds: [], practitionerIdsArquivados: [...new Set(teacher.practitionerIds || [])] }
    : teacher));
}

const alunoExcluidoDeVez = (aluno) => Number.isInteger(aluno?.removedNumber) && aluno.removedNumber > 0;

// C13: ao restaurar, voltam os alunos guardados que ainda estão sem outro professor ATIVO. Com a lista de alunos,
// também ficam de fora os que não existem mais ou foram excluídos de vez (C12). Sem a lista, só a regra do professor.
export function restoreTreinador(treinadores, treinadorId, actorRole, alunos) {
  if (actorRole !== "guild-master") return treinadores;
  const existentes = Array.isArray(alunos) ? new Set(alunos.filter(item => item && !alunoExcluidoDeVez(item)).map(item => item.id)) : null;
  return normalizePerfisTreinador(treinadores.map(teacher => {
    if (teacher.id !== treinadorId || !teacher.quarantined) return teacher;
    const voltam = alunosGuardadosDoProfessor(teacher).filter(id => (!existentes || existentes.has(id))
      && !treinadores.some(other => other.id !== treinadorId && other.active && !other.quarantined && (other.practitionerIds || []).includes(id)));
    return { ...teacher, active: true, quarantined: false, quarantinedAt: null, practitionerIds: voltam, practitionerIdsArquivados: [] };
  }));
}

export function permanentlyDeleteTreinador(treinadores, treinadorId, confirmation, actorRole) {
  if (actorRole !== "guild-master" || String(confirmation).trim() !== "excluir") return treinadores;
  const target = treinadores.find(teacher => teacher.id === treinadorId);
  if (!target?.quarantined) return treinadores;
  return treinadores.filter(teacher => teacher.id !== treinadorId);
}

export function canAccessAluno(role, perfilId, practitionerId, treinadores) {
  if (role === "guild-master") return true;
  return role === "counselor" && alunoIdsForTreinador(treinadores, perfilId).has(practitionerId);
}

export function writeAccessSession(storage, profile) {
  storage.setItem(ACCESS_SESSION_KEY, JSON.stringify({ role: profile.role, profileId: profile.id }));
}

export function readAccessSession(storage, treinadores) {
  try {
    const session = JSON.parse(storage.getItem(ACCESS_SESSION_KEY) || "null");
    if (session?.role === "guild-master" && session.profileId === "guild-master") return session;
    const teacher = treinadores.find(item => item.id === session?.profileId && item.role === "counselor" && item.active && !item.quarantined);
    return teacher && session.role === "counselor" ? session : null;
  } catch {
    return null;
  }
}

export function clearAccessSession(storage) {
  storage.removeItem(ACCESS_SESSION_KEY);
}

export function resolveAdministrativeAuthPhase({ ready, profile, session, role, profileId: perfilId }) {
  if (!ready) return "loading";
  if (!profile || !["guild-master", "counselor"].includes(role)) return "denied";
  if (session?.role === role && session?.profileId === perfilId) return "authenticated";
  return "pin";
}

export function shouldMountAdministrativePainel(phase, requested) {
  return phase === "authenticated" && Boolean(requested);
}
