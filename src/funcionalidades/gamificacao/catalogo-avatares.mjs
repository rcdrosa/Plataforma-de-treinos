import { CURRENT_TEMPORADA } from "./configuracao-temporada.mjs";
import { temporadaAvatarStageForNivel } from "./progressao-avatar.mjs";
import { AVATAR_ASSET_HASHES } from "./hashes-arquivos-avatar.mjs";

export const AVATAR_GENEROS = Object.freeze([
  Object.freeze({ id: "female", assetId: "feminino", label: "Feminino" }),
  Object.freeze({ id: "male", assetId: "masculino", label: "Masculino" }),
]);

/** @type {Array<[string,string,string[],{label:string,colors:string[]}]>} */
const CLASS_DEFINITIONS = [
  ["acrobata", "Acrobata", ["female", "male"], { label: "Laranja", colors: ["#E56A1F"] }],
  ["aprendiz", "Aprendiz", ["female", "male"], { label: "Prata", colors: ["#C7CDD4"] }],
  ["artifice", "Artífice", ["female", "male"], { label: "Azul-cobalto e cobre", colors: ["#2457B8", "#B66A3C"] }],
  ["calis", "Calis", ["female", "male"], { label: "Ciano", colors: ["#21AFC4"] }],
  ["corredor", "Corredor", ["female", "male"], { label: "Roxo", colors: ["#7250A5"] }],
  ["cunha", "Cunhã", ["female"], { label: "Vermelho encarnado", colors: ["#C51F2D"] }],
  ["curandeiro", "Curandeiro", ["female", "male"], { label: "Verde-musgo", colors: ["#536B35"] }],
  ["explorador", "Explorador", ["female", "male"], { label: "Citron, amarelo-lima", colors: ["#C7D92F"] }],
  ["forjador", "Forjador", ["female", "male"], { label: "Vermelho", colors: ["#B52B24"] }],
  ["justiceiro", "Justiceiro", ["female", "male"], { label: "Bordô", colors: ["#7A2432"] }],
  ["lutador", "Lutador", ["female", "male"], { label: "Amarelo queimado", colors: ["#C58B2A"] }],
  ["patrulheiro", "Patrulheiro", ["female", "male"], { label: "Cinza-claro com camuflagem", colors: ["#CDD2CF", "#6E765D"] }],
  ["sabio", "Sábio", ["female", "male"], { label: "Verde-petróleo e bronze", colors: ["#176B68", "#B0783C"] }],
  ["tank", "Tank", ["female", "male"], { label: "Marrom", colors: ["#704B32"] }],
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

export const AVATAR_CLASSES = Object.freeze(CLASS_DEFINITIONS.map(([id, name, generos, chromaticIdentity]) => Object.freeze({
  id,
  name,
  aliases: Object.freeze([name, id]),
  genders: Object.freeze(generos),
  chromaticIdentity: Object.freeze({ label: chromaticIdentity.label, colors: Object.freeze(chromaticIdentity.colors) }),
  stages: AVATAR_STAGES,
  complete: true,
})));

const CLASS_BY_ID = new Map(AVATAR_CLASSES.map(item => [item.id, item]));
const CLASS_BY_ALIAS = new Map(AVATAR_CLASSES.flatMap(item => item.aliases.map(alias => [searchKey(alias), item])));
const GENERO_BY_ID = new Map(AVATAR_GENEROS.map(item => [item.id, item]));

export const AVATAR_TEMPORADA = Object.freeze({
  ...CURRENT_TEMPORADA,
  name: "Temporada 1 — Era dos Reinos",
  theme: "Fantasia clássica medieval",
  classes: AVATAR_CLASSES,
  totalAvatars: 135,
  complete: true,
});

export function resolveAvatarClass(value) {
  return CLASS_BY_ID.get(String(value || "")) || CLASS_BY_ALIAS.get(searchKey(value)) || null;
}

export function avatarCombinationIsValid(classValue, genero) {
  const avatarClass = resolveAvatarClass(classValue);
  return Boolean(avatarClass && avatarClass.genders.includes(String(genero || "")));
}

export function avatarChromaticVariables(classValue) {
  const identity=resolveAvatarClass(classValue)?.chromaticIdentity;
  if(!identity)return null;
  return { "--avatar-color-primary":identity.colors[0], "--avatar-color-secondary":identity.colors[1] || identity.colors[0] };
}

export function avatarAssetPath({ classId, className, gender: genero, stage } = {}) {
  const avatarClass = resolveAvatarClass(classId) || resolveAvatarClass(className);
  const avatarGenero = GENERO_BY_ID.get(String(genero || ""));
  const numericStage = Number(stage);
  if (!avatarClass || !avatarGenero || !avatarClass.genders.includes(avatarGenero.id) || !AVATAR_STAGES.some(item => item.id === numericStage)) return null;
  return `/avatars/${AVATAR_TEMPORADA.id}/${avatarClass.id}/${avatarClass.id}-${avatarGenero.assetId}-${String(numericStage).padStart(2, "0")}.png`;
}

export function avatarAsset({ classId, className, gender: genero, level } = {}) {
  const avatarClass = resolveAvatarClass(classId) || resolveAvatarClass(className);
  const stage = temporadaAvatarStageForNivel(level);
  const path = avatarAssetPath({ classId: avatarClass?.id, gender: genero, stage });
  if (!path) return null;
  const relativePath = path.replace(`/avatars/${AVATAR_TEMPORADA.id}/`, "");
  return Object.freeze({ seasonId: AVATAR_TEMPORADA.id, classId: avatarClass.id, className: avatarClass.name, gender: genero, stage, path, expectedSha256: AVATAR_ASSET_HASHES[relativePath] || null });
}

export const TREINO_CLASS_NAMES = Object.freeze(AVATAR_CLASSES.map(item => item.name));
