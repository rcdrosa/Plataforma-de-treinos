type PerfilComEstado = { id: string; active: boolean; quarantined: boolean; removedNumber?: number; removedAt?: string };

export function alunoExcluido(perfil: unknown): boolean;
export function alunoArquivado(perfil: unknown): boolean;
export function alunosArquivados<T extends PerfilComEstado>(lista: T[]): T[];
export function arquivarDesativados<T extends PerfilComEstado>(lista: T[]): { lista: T[]; mudou: boolean };
export function arquivarAluno<T extends PerfilComEstado>(lista: T[], id: string): T[];
export function restaurarAluno<T extends PerfilComEstado>(lista: T[], id: string): T[];
export function alunoDaRemocao<T>(lista: T[], pendente: { index: number; alunoId?: string } | null | undefined): T | null;

export const ROTULO_ALUNO_REMOVIDO: "Aluno removido";
export function rotuloAlunoRemovido(numero: number): string;
export function proximoNumeroRemovido(alunos: unknown): number;
export function removerVinculoAluno<T>(treinadores: T[], alunoId: string): T[];

type ArmazenamentoTexto = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void };
export type DadosExclusaoAluno = {
  alunos: unknown[];
  treinadores?: unknown[];
  historico?: Record<string, unknown>;
  planos?: Record<string, unknown>;
  substituicoes?: Record<string, unknown>;
};
export type ResultadoExclusaoAluno = {
  aplicado: boolean;
  motivo?: "nao-encontrado" | "ja-excluido" | "nao-arquivado" | "sem-alunos";
  numero: number | null;
  rotulo: string | null;
  alunos?: unknown[];
  treinadores?: unknown[];
  historico?: Record<string, unknown>;
  planos?: Record<string, unknown>;
  substituicoes?: Record<string, unknown>;
};
export function excluirAlunoDeVez(dados: DadosExclusaoAluno, alunoId: string, agora: string): ResultadoExclusaoAluno;
export function excluirAlunoDeVezGuardado(storage: ArmazenamentoTexto, alunoId: string, agora: string, opcoes?: { numeroConfirmado?: number | null }): ResultadoExclusaoAluno & { registrosAnonimizados: unknown[] };
export function renomearAlunoNoHistorico(storage: ArmazenamentoTexto, alunoId: string, novoNome: unknown): { gravou: boolean; registros: unknown[] };
export function excluirAlunoDeVezConfirmado(entrada: {
  storage: ArmazenamentoTexto;
  alunoId: string;
  agora: string;
  confirmar?: ((chave: string) => Promise<{ ok: true } | { ok: false; motivo: string }>) | null;
  antesDeAnonimizar?: (() => Promise<boolean>) | null;
}): Promise<{
  aplicado: boolean;
  motivo?: string;
  confirmado: boolean;
  motivoConfirmacao?: string;
  gravouReserva: boolean;
  numero?: number | null;
  rotulo?: string | null;
  registrosAnonimizados?: unknown[];
}>;

/** F4: reserva do número de "Aluno removido NNN" antes de anonimizar. */
export function reservarNumeroRemocao<T>(alunos: T[], alunoId: string): {
  aplicado: boolean; motivo?: "nao-encontrado" | "ja-excluido" | "nao-arquivado"; numero: number | null; lista: T[]; mudou: boolean;
};
export function reservarExclusaoGuardada(storage: ArmazenamentoTexto, alunoId: string): {
  aplicado: boolean; motivo?: "nao-encontrado" | "ja-excluido" | "nao-arquivado" | "sem-alunos"; numero: number | null; gravou: boolean;
};
/** F3: 404 do servidor antigo (GitHub Pages sem nuvem) não é falha. */
export function apagarRegistrosNoServidorAntigo(
  registros: Array<{ id?: string }>,
  chamar: (url: string, init: RequestInit) => Promise<Response>,
): Promise<{ ok: boolean; falhas: number; semServidor: boolean }>;
