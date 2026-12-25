import type { Mascara } from "./mascara.mjs";
import type { Saida } from "./config/temporada-1.mjs";

export function intervaloDoQuadro(agora: number, ultimo: number | undefined): number;
export function direcaoDoMovimento(dx: number, dy: number, atual?: number): number;
export function vetorDasTeclas(teclas: Set<string>): { dx: number; dy: number };
export function alvoDeTexto(el: { tagName?: string; isContentEditable?: boolean } | Element | null | undefined): boolean;
export function tecladoOcupado(doc: Pick<Document, "activeElement" | "querySelector"> | null | undefined): boolean;
export function passoMovimento(posicao: { x: number; y: number; direcao?: number }, vetor: { dx: number; dy: number }, dt: number, velocidade: number, mascara: Mascara | null): { x: number; y: number; moveu: boolean; direcao: number };
export function distanciaDaBorda(x: number, y: number): number;
export function saidaAtingida(saidas: readonly Saida[] | null | undefined, x: number, y: number): Saida | null;
export function conferirTravessia(entrada: { armado: boolean; saidas: readonly Saida[] | null | undefined; x: number; y: number; abertos?: readonly string[] }): { armado: boolean; saida: Saida | null; fechada: Saida | null };
