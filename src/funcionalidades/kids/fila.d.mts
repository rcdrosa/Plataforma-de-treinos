export type ItemFila = { id: string; treino_id: string };
export type Fila = { crianca_id: string; itens: ItemFila[]; versao: number };
export type SessaoDaFila = { fila_item_id?: string | null; resultado?: string | null };
export type EstadoItemFila = ItemFila & { estado: "feito" | "vez" | "pendente" };
export type ResultadoFila = { ok: true; itens: ItemFila[] } | { ok: false; motivo: string };
export type Aviso = { crianca_id: string; nome: string; pendentes: number; nivel: "vermelho" | "ambar"; texto: string };

export function concluidos(sessoes: readonly SessaoDaFila[] | null | undefined): Set<string>;
export function estadoDaFila(fila: Fila | null | undefined, sessoes: readonly SessaoDaFila[] | null | undefined): EstadoItemFila[];
export function proximoItem(fila: Fila | null | undefined, sessoes: readonly SessaoDaFila[] | null | undefined): ItemFila | null;
export function pendentes(fila: Fila | null | undefined, sessoes: readonly SessaoDaFila[] | null | undefined): number;
export function moverItem(fila: Fila | null | undefined, sessoes: readonly SessaoDaFila[], itemId: string, delta: number): ResultadoFila;
export function tirarItem(fila: Fila | null | undefined, sessoes: readonly SessaoDaFila[], itemId: string): ResultadoFila;
export function porNaFila(fila: Fila | null | undefined, treinoId: string, novoId: string): { ok: true; itens: ItemFila[] };
export function avisos(criancas: ReadonlyArray<{ id: string; nome: string }>, filas: readonly Fila[], sessoes: readonly SessaoDaFila[]): Aviso[];
export function filasComTreinoPendente(treinoId: string, filas: readonly Fila[], sessoes: readonly SessaoDaFila[], criancas: ReadonlyArray<{ id: string; nome: string }>): string[];
