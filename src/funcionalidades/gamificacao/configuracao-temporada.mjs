export const CURRENT_TEMPORADA=Object.freeze({
  id:"season-1",name:"Temporada 1 — Era dos Reinos",theme:"Fantasia clássica medieval",minLevel:1,maxLevel:35,
  avatarStageCount:5,levelsPerAvatarStage:7,
  maxLevelLabel:"Nível máximo da Temporada 1",
});
export const TEMPORADA_1_XP_CURVE=Object.freeze([
  Object.freeze({fromLevel:1,toLevel:7,cost:2000}),Object.freeze({fromLevel:8,toLevel:14,cost:3000}),
  Object.freeze({fromLevel:15,toLevel:21,cost:4000}),Object.freeze({fromLevel:22,toLevel:28,cost:5000}),
  Object.freeze({fromLevel:29,toLevel:34,cost:6000}),
]);
export const LEGACY_XP_MAX_NIVEL=50;
export const LEGACY_XP_CURVE=Object.freeze([
  Object.freeze({fromLevel:1,toLevel:9,cost:2000}),Object.freeze({fromLevel:10,toLevel:19,cost:3000}),
  Object.freeze({fromLevel:20,toLevel:29,cost:4500}),Object.freeze({fromLevel:30,toLevel:39,cost:6000}),
  Object.freeze({fromLevel:40,toLevel:49,cost:8000}),
]);
