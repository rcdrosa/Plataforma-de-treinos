export const PERFIL_ADMINISTRADOR_STORAGE_KEY = "terra-perfil-administrador-v1";
// Imagens antigas (fundo preto opaco): continuam no disco e em backups v1, mas não são mais o padrão.
export const LEGACY_ADMINISTRADOR_AVATAR = "/avatars/guild-master.png";
export const LEGACY_TREINADOR_AVATARS = Object.freeze(["/avatars/counselor.png", "/avatars/guild-master.png"]);

export const ADMINISTRADOR_AVATARS = Object.freeze([
  Object.freeze({ id: "master-rr", label: "RR", path: "/avatars/mestre-ricardo-rr.png" }),
]);
// A2 (LGPD): o professor escolhe "Avatar 1" ou "Avatar 2" (as mesmas duas imagens de antes; ids e arquivos
// não mudam). A ordem segue a do aluno: variante "a" = Avatar 1, "b" = Avatar 2.
export const TREINADOR_AVATARS = Object.freeze([
  Object.freeze({ id: "counselor-pro-dai", variant: "a", label: "Avatar 1", path: "/avatars/conselheira-pro-dai.png" }),
  Object.freeze({ id: "counselor-baxo", variant: "b", label: "Avatar 2", path: "/avatars/conselheiro-alisson-baxo.png" }),
]);

// Padrões atuais (PNG com fundo transparente).
export const DEFAULT_ADMINISTRADOR_AVATAR = ADMINISTRADOR_AVATARS[0].path;
export const DEFAULT_TREINADOR_AVATAR = TREINADOR_AVATARS[0].path;

export function activeEquipeAvatars(role) {
  return role === "guild-master" ? ADMINISTRADOR_AVATARS : role === "counselor" ? TREINADOR_AVATARS : [];
}
export function equipeAvatar(role, id) {
  return activeEquipeAvatars(role).find(item => item.id === id) || null;
}
export function treinadorAvatarPath(path) {
  // Quem ainda aponta para as imagens antigas (ou para um caminho desconhecido) é exibido com o padrão atual; o dado salvo não é reescrito.
  return TREINADOR_AVATARS.some(item => item.path === path) ? path : DEFAULT_TREINADOR_AVATAR;
}
export function administradorAvatarPath(value) {
  return value?.version === 1 ? equipeAvatar("guild-master", value.avatarId)?.path || DEFAULT_ADMINISTRADOR_AVATAR : DEFAULT_ADMINISTRADOR_AVATAR;
}
export function normalizePerfilAdministrador(value) {
  if (!(value && value.version === 1 && typeof value.avatarId === "string" && /^[a-z0-9-]{1,80}$/.test(value.avatarId))) return null;
  // C3: o PIN do professor administrador mora neste documento (sincroniza com a nuvem e entra no backup).
  return typeof value.pin === "string" && /^\d{4}$/.test(value.pin)
    ? { version: 1, avatarId: value.avatarId, pin: value.pin }
    : { version: 1, avatarId: value.avatarId };
}
/**
 * Escolha do avatar do administrador; com o documento atual, mantém o PIN dele (C3).
 * @param {string} id
 * @param {unknown} [atual]
 */
export function chooseAdministradorAvatar(id, atual = null) {
  if (!equipeAvatar("guild-master", id)) return null;
  const pin = normalizePerfilAdministrador(atual)?.pin;
  return pin ? { version: 1, avatarId: id, pin } : { version: 1, avatarId: id };
}
