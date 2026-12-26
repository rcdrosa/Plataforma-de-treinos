import type { LugarParada } from "./config/temporada-1.mjs";
import type { Missao, Parada, Treino } from "./sessao.mjs";

export function criarAleatorio(semente: number): () => number;
export function sementeNova(cripto?: { getRandomValues(a: Uint32Array): Uint32Array }): number;
export function facesDoDado(n: number): number[];
export function faceDoResultado(faces: readonly number[], n: number): number;
export function dividirMissao(n: number): { baus: number; monstros: number; figurinha: number };
export function sortearParadas(divisao: { baus: number; monstros: number; figurinha?: number }, aleatorio: () => number, lugares?: Readonly<Record<string, readonly LugarParada[]>>, biomas?: readonly string[]): Parada[];
export function posicaoLida(v: unknown): number;
export function criarMissao(treino: Pick<Treino, "itens"> & { biomas?: unknown }, semente: number, baus?: { lugares?: ReadonlyArray<{ id: string; lugar: string; charada: string; senha: string }>; posicao?: number }): Missao;
