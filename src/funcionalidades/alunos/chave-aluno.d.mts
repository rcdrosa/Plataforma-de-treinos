export const PENDENTES_POR_NOME: "pendentesPorNome";
export const ALUNOS_KEY: "terra-alunos";
export const DOCUMENTOS_POR_ALUNO: readonly string[];

export type IndiceAlunos = { ids: Set<string>; porNome: Map<string, string[]>; vazio: boolean };
export type AlunoComId = { id?: unknown; name?: unknown };
export type ConflitoAluno = { nome: string; motivo: "nome-repetido" | "sem-aluno" | "id-ja-tem-plano"; ids: string[] };
type ArmazenamentoTexto = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void };

export function indiceAlunos(alunos: unknown): IndiceAlunos;
export function migrarDocumentoPorAluno(
  chaveDocumento: string,
  documento: unknown,
  alunos: unknown,
): { documento: unknown; mudou: boolean; movidas: Array<{ nome: string; id: string }>; conflitos: ConflitoAluno[] };
export function semPendentes<T>(documento: T): T;
export function alunosGuardados(storage: Pick<ArmazenamentoTexto, "getItem">): Array<{ id: string; name?: string }>;
export function pendentesGuardados(storage: Pick<ArmazenamentoTexto, "getItem">, chaveDocumento: string): Record<string, unknown>;
export function lerDocumentoPorAluno<T = unknown>(
  storage: ArmazenamentoTexto,
  chaveDocumento: string,
  opcoes?: { alunos?: unknown },
): { mapa: Record<string, T> | null; conflitos: ConflitoAluno[]; gravou: boolean };
export function lerHistoricoGuardado(
  storage: ArmazenamentoTexto,
): { valor: Record<string, unknown> | unknown[] | null; conflitos: ConflitoAluno[] };
export function gravarDocumentoPorAluno<T = unknown>(
  storage: ArmazenamentoTexto,
  chaveDocumento: string,
  mapa: Record<string, T>,
  opcoes?: { alunos?: unknown },
): { mapa: Record<string, T>; conflitos: ConflitoAluno[] };
export function textoDocumentoPorAluno(storage: Pick<ArmazenamentoTexto, "getItem">, chaveDocumento: string, mapa: unknown): string;
export function resolverAlunoIdRegistro(chaveGrupo: unknown, registro: unknown, alunos: unknown): string | null;
export function alunoComMesmoNome(perfis: unknown, nome: unknown, editandoId?: string): boolean;
export function dadosDoAluno<T>(mapa: Record<string, T> | null | undefined, id: string): T | undefined;
