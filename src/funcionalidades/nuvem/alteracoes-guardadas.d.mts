export interface AlteracaoGuardada {
  id: string;
  documento: string;
  titulo: string;
  unidade: string | null;
  alunoId: string | null;
  aluno: string | null;
  hora: string | null;
  resumo: string;
  resumoAtual: string;
  inteiro: boolean;
}
interface ArmazenamentoLeitura { getItem(key: string): string | null; setItem(key: string, value: string): void; }
export declare const NOMES_DOCUMENTO: Readonly<Record<string, string>>;
export declare function idAlteracao(item: unknown): string;
export declare function alteracoesGuardadas(storage: Pick<ArmazenamentoLeitura, "getItem">): AlteracaoGuardada[];
export declare function usarAlteracaoGuardada(fachada: ArmazenamentoLeitura, id: string, opcoes?: { confirmado?: boolean; chaveDigitada?: string }): { ok: true } | { ok: false; motivo: string };
export declare function descartarAlteracaoGuardada(storage: ArmazenamentoLeitura, id: string, opcoes?: { confirmado?: boolean; chaveDigitada?: string }): { ok: true } | { ok: false; motivo: string };
