export function alunoAbreNaRota(aluno: unknown): boolean;
export function resolverAlunoDaRota<T extends { id?: string; name?: string }>(
  rota: { id?: string; name?: string } | null | undefined,
  alunos: readonly T[] | null | undefined,
): { estado: "sem-rota" | "nao-encontrado"; aluno: null } | { estado: "encontrado"; aluno: T };
