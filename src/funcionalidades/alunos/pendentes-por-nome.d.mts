type Armazenamento = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void };

export declare const FRASE_DESCARTE_PENDENTE: "descartar dados";
export declare const PREFIXO_GUARDADO: "guardado:";
export declare const TIPOS_PENDENTES: Readonly<Record<string, string>>;
export declare const MOTIVOS_GUARDADO: Readonly<Record<"plano-do-aluno-mantido" | "plano-do-aluno-substituido", string>>;

export type GrupoPendente = {
  chaveDocumento: string;
  chavePendente: string;
  nome: string;
  tipo: string;
  registros: number;
  inicio: string | null;
  fim: string | null;
  descartado?: { motivo: string; alunoId: string | null; em: string | null };
};
export type ResultadoAtribuicao =
  | { aplicado: true; documento?: Record<string, unknown> }
  | { aplicado: false; motivo: "nao-encontrado" | "aluno-invalido" | "nome-invalido" | "ja-guardado"; planoAtual?: undefined; planoGuardado?: undefined }
  | { aplicado: false; motivo: "conflito-plano"; planoAtual: unknown; planoGuardado: unknown };

export declare function listarPendentes(storage: Pick<Armazenamento, "getItem">): GrupoPendente[];
export declare function alunosParaAtribuir<T>(alunos: T[]): T[];
export declare function atribuirPendente(
  chaveDocumento: string, documento: Record<string, unknown>, chavePendente: string, alunoId: string, alunos: unknown[],
  opcoes?: { escolhaPlano?: "manter" | "trocar"; agora?: string },
): ResultadoAtribuicao;
export declare function atribuirPendenteGuardado(
  storage: Armazenamento, chaveDocumento: string, chavePendente: string, alunoId: string,
  opcoes?: { escolhaPlano?: "manter" | "trocar"; agora?: string },
): ResultadoAtribuicao;
export declare function descartarPendente(documento: Record<string, unknown>, chavePendente: string, idsReais?: Set<string>, chaveDocumento?: string):{ aplicado: boolean; motivo?: "nao-encontrado"; documento?: Record<string, unknown> };
export declare function descartarPendenteGuardado(
  storage: Armazenamento, chaveDocumento: string, chavePendente: string, frase: string,
): { aplicado: boolean; motivo?: "frase" | "nao-encontrado" | "fila" };
