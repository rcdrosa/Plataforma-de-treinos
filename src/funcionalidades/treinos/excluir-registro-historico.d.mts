type ArmazenamentoTexto = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void };
export function excluirRegistroHistoricoGuardado(
  storage: ArmazenamentoTexto,
  registroId: string,
): { aplicado: boolean; motivo?: "nao-encontrado" | "fila"; historico: Record<string, unknown> | null };
