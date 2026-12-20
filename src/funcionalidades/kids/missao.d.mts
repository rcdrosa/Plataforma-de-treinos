import type { LugarParada } from "./config/temporada-1.mjs";
import type { Missao, Parada, Treino } from "./sessao.mjs";

export function criarAleatorio(semente: number): () => number;
export function sementeNova(cripto?: { getRandomValues(a: Uint32Array): Uint32Array }): number;
export function rolarDado(aleatorio: () => number): number;
export function dividirMissao(n: number, dado: number): { baus: number; monstros: number; figurinha: number };
export function sortearParadas(divisao: { baus: number; monstros: number; figurinha?: number }, aleatorio: () => number, lugares?: Readonly<Record<string, readonly LugarParada[]>>, biomas?: readonly string[]): Parada[];
export function criarMissao(treino: Pick<Treino, "itens">, semente: number): Missao;
