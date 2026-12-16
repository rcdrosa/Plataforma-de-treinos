export type AutorTreino = { role: string; id: string };
export const CRIADOR_ADMINISTRADOR: "guild-master";
export const MENSAGEM_TREINO_DE_OUTRO_PROFESSOR: string;
export const MENSAGEM_REMOVER_TREINO: string;
export function podeRemoverTreino(role: string | null | undefined): boolean;
export function autorDaSessao(role: string | null | undefined, profileId: string | null | undefined): AutorTreino;
export function criadorDoTreino(treino: { createdById?: unknown } | null | undefined): string;
export function podeEditarTreino(autor: { role?: string; id?: string } | null | undefined, treino: { createdById?: unknown } | null | undefined): boolean;
export function criadorParaNovoTreino(autor: { role?: string; id?: string } | null | undefined): string | null;
