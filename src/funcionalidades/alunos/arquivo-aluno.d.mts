type PerfilComEstado = { id: string; active: boolean; quarantined: boolean; removedNumber?: number; removedAt?: string };

export function alunoExcluido(perfil: unknown): boolean;
export function alunoArquivado(perfil: unknown): boolean;
export function alunosArquivados<T extends PerfilComEstado>(lista: T[]): T[];
export function arquivarDesativados<T extends PerfilComEstado>(lista: T[]): { lista: T[]; mudou: boolean };
export function arquivarAluno<T extends PerfilComEstado>(lista: T[], id: string): T[];
export function restaurarAluno<T extends PerfilComEstado>(lista: T[], id: string): T[];
