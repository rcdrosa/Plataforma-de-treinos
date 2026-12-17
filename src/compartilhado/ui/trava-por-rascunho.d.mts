export type TravaPorRascunho = { pegar(rascunho: unknown): boolean; soltar(): void };
export function criarTravaPorRascunho(): TravaPorRascunho;
