export interface RegraJuncao {
  colecao: "lista" | "mapa";
  campo?: string;
  idDe?: (item: unknown) => unknown;
  item: (base: unknown, local: unknown, nuvem: unknown) => unknown;
  porAluno?: boolean;
  contagem?: boolean;
}
export declare const REGRAS_JUNCAO: Readonly<Record<string, RegraJuncao>>;
export declare function temRegraDeJuncao(key: string): boolean;
export interface ResultadoJuncao { raw: string; conflitos: { unidade: string; local: unknown }[]; aConferir: string[]; reservasRecusadas: string[]; }
export function aplicarUnidadeGuardada(key: string, atualRaw: string | null, id: string, base: unknown, guardado: unknown): string | null;
export function semReservaRepetida(lista: unknown, nuvem: unknown): { lista: unknown; recusadas: string[] };
export declare function juntarDocumento(key: string, baseRaw: string | null, localRaw: string, nuvemRaw: string): ResultadoJuncao | null;
export declare function lerUnidade(key: string, atualRaw: string | null, id: string): { ok: true; valor: unknown } | { ok: false };
export declare function trocarUnidade(key: string, atualRaw: string | null, id: string, valor: unknown): string | null;
