/* eslint-disable @typescript-eslint/no-explicit-any -- fronteira tipada de módulo JavaScript validado */
export type XpRewardResult={authorized:boolean;compatible?:boolean;credited:number;bySource?:Record<string,number>;profiles?:unknown[];events?:unknown[];reason?:string;written?:boolean};
export const XP_REWARD_STATE_STORAGE_KEY:string;
export const XP_REWARD_STATE_SCHEMA_VERSION:number;
export const PRACTITIONER_PROFILES_STORAGE_KEY:string;
export function workoutXpRewardId(profileId:string,entryId:string):string;
export function automaticAchievementXpRewardId(profileId:string,itemId:string):string;
export function specialAchievementXpRewardId(profileId:string,definitionId:string):string;
export function setSpecialXpContributionActive(input:{activeRewardIds?:string[];rewardId:string;active:boolean}):{changed:boolean;activeRewardIds:string[];amount:number};
export function initializeXpRewardBaseline(input:{storage:Storage|any;profile:any;sources?:Record<string,any[]>}):XpRewardResult;
export function absorbXpRewardBaseline(input:{storage:Storage|any;profile:any;baselineSources?:Record<string,any[]>;sources?:Record<string,any[]>}):XpRewardResult;
export function reconcileXpRewards(input:{storage:Storage|any;profile:any;sources?:Record<string,any[]>}):XpRewardResult;
export function reconcileXpRewardsFromBaseline(input:{storage:Storage|any;profile:any;baselineSources?:Record<string,any[]>;sources?:Record<string,any[]>}):XpRewardResult;
