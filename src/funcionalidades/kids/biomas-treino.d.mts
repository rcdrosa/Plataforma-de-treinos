export function biomasLidos(v: unknown): string[];
export function capacidadeDoTreino(biomas: unknown): number;
export function limiteDeBlocos(biomas: unknown): number;
export function textoDaCapacidade(biomas: unknown): string;
export function textoDosMapas(biomas: unknown): string;
export const MENSAGEM_UM_MAPA: string;
export function erroDosBiomas(biomas: unknown, nBlocos: number): string | null;
export function alternarBioma(biomas: unknown, bioma: string, nBlocos: number): { biomas: string[]; aviso: string | null };
