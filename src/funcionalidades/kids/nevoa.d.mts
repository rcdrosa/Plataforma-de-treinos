import type { Mascara } from "./mascara.mjs";

export type Estrutura = { celulas: Int32Array; volta: Int32Array };
export const NEVOA_COLUNAS: number;
export const NEVOA_LINHAS: number;
export const ABERTO_ATE: number;
export function criarNevoa(): Uint8Array;
export function celulaDoPonto(x: number, y: number): [number, number];
export function cenaTemNevoa(cena: string, semNevoa?: readonly string[]): boolean;
export function pontoVisivelNaCena(nevoa: Uint8Array | null | undefined, cena: string, x: number, y: number, semNevoa?: readonly string[]): boolean;
export function revelarEmVolta(nevoa: Uint8Array, x: number, y: number, raio: number): boolean;
export function revelarTudo(nevoa: Uint8Array): void;
export function fracaoVista(nevoa: Uint8Array, celulas: ArrayLike<number>): number;
export function estruturasDaCena(mascara: Mascara): { caminho: Uint8Array; estruturas: Estrutura[] };
export function aplicarNevoaGentil(nevoa: Uint8Array, estruturas: Estrutura[], limiar?: number): number;
export function nevoaParaTexto(nevoa: Uint8Array): string;
export function nevoaDoTexto(texto: string): Uint8Array;
