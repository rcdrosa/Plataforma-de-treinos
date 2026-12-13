export const MASTER_PROFILE_STORAGE_KEY = "terra-perfil-administrador-v1";
// Imagens antigas (fundo preto opaco): continuam no disco e em backups v1, mas não são mais o padrão.
export const LEGACY_MASTER_AVATAR = "/avatars/guild-master.png";
export const LEGACY_COUNSELOR_AVATARS = Object.freeze(["/avatars/counselor.png", "/avatars/guild-master.png"]);

export const MASTER_AVATARS = Object.freeze([
  Object.freeze({ id: "master-rr", label: "RR", path: "/avatars/mestre-ricardo-rr.png" }),
]);
export const COUNSELOR_AVATARS = Object.freeze([
  Object.freeze({ id: "counselor-baxo", label: "Baxo", path: "/avatars/conselheiro-alisson-baxo.png" }),
  Object.freeze({ id: "counselor-pro-dai", label: "Prô Dai", path: "/avatars/conselheira-pro-dai.png" }),
]);

// Padrões atuais (PNG com fundo transparente).
export const DEFAULT_MASTER_AVATAR = MASTER_AVATARS[0].path;
export const DEFAULT_COUNSELOR_AVATAR = COUNSELOR_AVATARS[1].path;

export function activeTeamAvatars(role) {
  return role === "guild-master" ? MASTER_AVATARS : role === "counselor" ? COUNSELOR_AVATARS : [];
}
export function teamAvatar(role, id) {
  return activeTeamAvatars(role).find(item => item.id === id) || null;
}
export function counselorAvatarPath(path) {
  // Quem ainda aponta para as imagens antigas (ou para um caminho desconhecido) é exibido com o padrão atual; o dado salvo não é reescrito.
  return COUNSELOR_AVATARS.some(item => item.path === path) ? path : DEFAULT_COUNSELOR_AVATAR;
}
export function masterAvatarPath(value) {
  return value?.version === 1 ? teamAvatar("guild-master", value.avatarId)?.path || DEFAULT_MASTER_AVATAR : DEFAULT_MASTER_AVATAR;
}
export function normalizeMasterProfile(value) {
  return value && value.version === 1 && typeof value.avatarId === "string" && /^[a-z0-9-]{1,80}$/.test(value.avatarId)
    ? { version: 1, avatarId: value.avatarId } : null;
}
export function chooseMasterAvatar(id) {
  return teamAvatar("guild-master", id) ? { version: 1, avatarId: id } : null;
}
