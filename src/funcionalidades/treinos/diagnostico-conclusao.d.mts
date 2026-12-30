export const PREFIXO_DIAGNOSTICO: string;
export type DiagnosticoConclusao = {
  historico: boolean | null;
  plano: boolean | null;
  frequencia: boolean | null;
  xp: boolean | null;
  naFila: Array<"historico" | "plano" | "frequencia" | "xp">;
  filaLegivel: boolean;
};
export function diagnosticoConclusao(
  storage: Pick<Storage, "getItem">,
  alvo: { alunoId: string; entryId: string; data: string },
): DiagnosticoConclusao;
export function textoDiagnosticoConclusao(d: DiagnosticoConclusao, alvo: { alunoId: string; entryId: string }): string;
