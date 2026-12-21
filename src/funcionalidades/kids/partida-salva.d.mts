import type { Sessao } from "./sessao.mjs";
export const PARTIDA_VERSAO: number;
export function partidaParaJson(sessao: Sessao, agora: number): { versao: number; sessao: unknown };
export function partidaDoJson(obj: unknown): Sessao | null;
