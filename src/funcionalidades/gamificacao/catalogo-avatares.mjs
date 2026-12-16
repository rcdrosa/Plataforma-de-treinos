import { CURRENT_TEMPORADA } from "./configuracao-temporada.mjs";
import { temporadaAvatarStageForNivel } from "./progressao-avatar.mjs";
import { AVATAR_ASSET_HASHES } from "./hashes-arquivos-avatar.mjs";

// A2 (LGPD): o perfil não guarda gênero. A escolha é "Avatar 1" (variante "a") ou "Avatar 2" (variante "b"),
// e cada variante aponta para as MESMAS imagens de antes. Os arquivos continuam com "feminino"/"masculino"
// no nome (renomear arquivos ficou fora do lote): é só o nome do arquivo, nada disso aparece na tela.
export const AVATAR_VARIANTES = Object.freeze([
  Object.freeze({ id: "a", assetId: "feminino", label: "Avatar 1" }),
  Object.freeze({ id: "b", assetId: "masculino", label: "Avatar 2" }),
]);
export const AVATAR_VARIANTE_PADRAO = "a";

/** @type {Array<[string,string,string[],{label:string,colors:string[]}]>} */
const CLASS_DEFINITIONS = [
  ["acrobata", "Acrobata", ["a", "b"], { label: "Laranja", colors: ["#E56A1F"] }],
  ["aprendiz", "Aprendiz", ["a", "b"], { label: "Prata", colors: ["#C7CDD4"] }],
  ["artifice", "Artífice", ["a", "b"], { label: "Azul-cobalto e cobre", colors: ["#2457B8", "#B66A3C"] }],
  ["calis", "Calis", ["a", "b"], { label: "Ciano", colors: ["#21AFC4"] }],
  ["corredor", "Corredor", ["a", "b"], { label: "Roxo", colors: ["#7250A5"] }],
  ["cunha", "Cunhã", ["a"], { label: "Vermelho encarnado", colors: ["#C51F2D"] }],
  ["curandeiro", "Curandeiro", ["a", "b"], { label: "Verde-musgo", colors: ["#536B35"] }],
  ["explorador", "Explorador", ["a", "b"], { label: "Citron, amarelo-lima", colors: ["#C7D92F"] }],
  ["forjador", "Forjador", ["a", "b"], { label: "Vermelho", colors: ["#B52B24"] }],
  ["justiceiro", "Justiceiro", ["a", "b"], { label: "Bordô", colors: ["#7A2432"] }],
  ["lutador", "Lutador", ["a", "b"], { label: "Amarelo queimado", colors: ["#C58B2A"] }],
  ["patrulheiro", "Patrulheiro", ["a", "b"], { label: "Cinza-claro com camuflagem", colors: ["#CDD2CF", "#6E765D"] }],
  ["sabio", "Sábio", ["a", "b"], { label: "Verde-petróleo e bronze", colors: ["#176B68", "#B0783C"] }],
  ["tank", "Tank", ["a", "b"], { label: "Marrom", colors: ["#704B32"] }],
];

export const AVATAR_STAGES = Object.freeze([
  Object.freeze({ id: 1, minLevel: 1, maxLevel: 7 }),
  Object.freeze({ id: 2, minLevel: 8, maxLevel: 14 }),
  Object.freeze({ id: 3, minLevel: 15, maxLevel: 21 }),
  Object.freeze({ id: 4, minLevel: 22, maxLevel: 28 }),
  Object.freeze({ id: 5, minLevel: 29, maxLevel: 35 }),
]);

export { AVATAR_ASSET_HASHES };

function searchKey(value) {
  return String(value || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

export const AVATAR_CLASSES = Object.freeze(CLASS_DEFINITIONS.map(([id, name, variantes, chromaticIdentity]) => Object.freeze({
  id,
  name,
  aliases: Object.freeze([name, id]),
  variants: Object.freeze(variantes),
  chromaticIdentity: Object.freeze({ label: chromaticIdentity.label, colors: Object.freeze(chromaticIdentity.colors) }),
  stages: AVATAR_STAGES,
  complete: true,
})));

const CLASS_BY_ID = new Map(AVATAR_CLASSES.map(item => [item.id, item]));
const CLASS_BY_ALIAS = new Map(AVATAR_CLASSES.flatMap(item => item.aliases.map(alias => [searchKey(alias), item])));
const VARIANTE_BY_ID = new Map(AVATAR_VARIANTES.map(item => [item.id, item]));

export const AVATAR_TEMPORADA = Object.freeze({
  ...CURRENT_TEMPORADA,
  name: "Temporada 1",
  theme: "Fantasia clássica medieval",
  classes: AVATAR_CLASSES,
  totalAvatars: 135,
  complete: true,
});

export function resolveAvatarClass(value) {
  return CLASS_BY_ID.get(String(value || "")) || CLASS_BY_ALIAS.get(searchKey(value)) || null;
}

export function avatarCombinationIsValid(classValue, variante) {
  const avatarClass = resolveAvatarClass(classValue);
  return Boolean(avatarClass && avatarClass.variants.includes(String(variante || "")));
}

// Variante de um perfil, lida também de dado antigo: avatarVariant válido vale; senão o antigo avatarGender
// ("female" -> "a", "male" -> "b"); sem nada, "a". Classe que só existe numa variante (Cunhã) fica nela.
export function normalizarVarianteAvatar({ avatarVariant, avatarGender, classId, className } = {}) {
  let variante = VARIANTE_BY_ID.has(avatarVariant) ? avatarVariant : avatarGender === "male" ? "b" : AVATAR_VARIANTE_PADRAO;
  const avatarClass = resolveAvatarClass(classId) || resolveAvatarClass(className);
  if (avatarClass && !avatarClass.variants.includes(variante)) variante = avatarClass.variants[0];
  return variante;
}

export function avatarChromaticVariables(classValue) {
  const identity=resolveAvatarClass(classValue)?.chromaticIdentity;
  if(!identity)return null;
  return { "--avatar-color-primary":identity.colors[0], "--avatar-color-secondary":identity.colors[1] || identity.colors[0] };
}

export function avatarAssetPath({ classId, className, variant: variante, stage } = {}) {
  const avatarClass = resolveAvatarClass(classId) || resolveAvatarClass(className);
  const avatarVariante = VARIANTE_BY_ID.get(String(variante || ""));
  const numericStage = Number(stage);
  if (!avatarClass || !avatarVariante || !avatarClass.variants.includes(avatarVariante.id) || !AVATAR_STAGES.some(item => item.id === numericStage)) return null;
  return `/avatars/${AVATAR_TEMPORADA.id}/${avatarClass.id}/${avatarClass.id}-${avatarVariante.assetId}-${String(numericStage).padStart(2, "0")}.png`;
}

export function avatarAsset({ classId, className, variant: variante, level } = {}) {
  const avatarClass = resolveAvatarClass(classId) || resolveAvatarClass(className);
  const stage = temporadaAvatarStageForNivel(level);
  const path = avatarAssetPath({ classId: avatarClass?.id, variant: variante, stage });
  if (!path) return null;
  const relativePath = path.replace(`/avatars/${AVATAR_TEMPORADA.id}/`, "");
  return Object.freeze({ seasonId: AVATAR_TEMPORADA.id, classId: avatarClass.id, className: avatarClass.name, variant: variante, stage, path, expectedSha256: AVATAR_ASSET_HASHES[relativePath] || null });
}

export const TREINO_CLASS_NAMES = Object.freeze(AVATAR_CLASSES.map(item => item.name));
