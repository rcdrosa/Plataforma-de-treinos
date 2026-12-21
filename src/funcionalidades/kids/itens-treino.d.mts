export type Medida = "repeticoes" | "segundos";
export type ItemTreinoNovo = { exercicio_id: string | null; nome: string; medida: Medida; quantidade: number };
export const MEDIDAS: readonly Medida[];
export function chaveDoNome(nome: unknown): string;
export function itemLido(item: unknown, porNome?: Map<string, string>): ItemTreinoNovo | null;
export function itensLidos(itens: unknown, exercicios?: ReadonlyArray<{ id: string; nome: string }>): ItemTreinoNovo[];
export function textoQuantidade(item: Pick<ItemTreinoNovo, "nome" | "medida" | "quantidade">): string;
export function rotuloMedida(medida: string): string;
