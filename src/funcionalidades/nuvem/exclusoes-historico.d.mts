type ArmazenamentoTexto = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void };
export const FILA_NUVEM_KEY: "terra-nuvem-fila-v1";
export const CAMPO_EXCLUSOES: "exclusoesHistorico";
export function lerExclusoesHistorico(storage: Pick<ArmazenamentoTexto, "getItem">): Set<string>;
export function registrarExclusoesHistorico(storage: ArmazenamentoTexto, ids: Iterable<unknown>): boolean;
export function retirarExclusoesHistorico(storage: ArmazenamentoTexto, ids: Iterable<unknown>): void;
export function idsDoHistorico(historico: unknown, pendentesPorNome?: string): Set<string>;
export function idsQueSairam(antes: unknown, depois: unknown, pendentesPorNome?: string): string[];
