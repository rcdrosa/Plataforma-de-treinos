import type { Sessao } from "./sessao.mjs";
import type { Grupo } from "./abas.mjs";

export type Troca = { antiga: Sessao; nova: Sessao };
export type Falha = { sessao: Sessao; erro: unknown };
export function sessoesParaReiniciar(grupo: Grupo): Sessao[];
export function sessaoReiniciada(antiga: Sessao, opcoes: { id: string; semente: number }): Sessao;
export function reiniciarSessoes(args: {
  sessoes: Sessao[];
  repo: { estado006(): Promise<boolean>; abandonarSessao(s: Sessao, agora: number): Promise<unknown>; descartarPartida(criancaId: string): Promise<unknown> };
  agora: number;
  novoId: () => string;
  novaSemente: () => number;
}): Promise<{ trocas: Troca[]; falhas: Falha[] }>;
export function trocarNoGrupo(grupo: Grupo, trocas: Troca[]): Grupo;
