/* eslint-disable @typescript-eslint/no-explicit-any -- fronteira com contratos persistidos legados */
export function escopoAcompanhamento<A extends { id: string }, R>(input: { role: unknown; perfilId?: string | null; alunos?: A[]; treinadores?: any[]; registros?: R[] }): { alunos: A[]; registros: R[] };
