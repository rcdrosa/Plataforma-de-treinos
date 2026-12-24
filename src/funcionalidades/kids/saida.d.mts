import type { Grupo } from "./abas.mjs";
import type { Sessao } from "./sessao.mjs";

type RepoSaida = {
  estado006(): Promise<boolean>;
  abandonarSessao(sessao: Sessao, agora: number): Promise<unknown>;
  salvarSessao(sessao: Sessao): Promise<unknown>;
  salvarPartida(sessao: Sessao, agora: number): Promise<unknown>;
  descartarPartida(criancaId: string): Promise<unknown>;
};
export type FalhaSaida = { sessao: Sessao; erro: unknown; jaSaiu?: boolean };
export function abasQuePodemSair(grupo: Grupo): Sessao[];
export function escolherAbas(grupo: Grupo, ids: string[]): Sessao[];
export function ninguemSobrou(grupo: Grupo): boolean;
export function tirarAbas(grupo: Grupo, ids: string[], agora: number): Grupo;
export function erroDasFalhas(falhas: FalhaSaida[]): Error | null;
export function encerrarAbas(args: { sessoes: Sessao[]; repo: RepoSaida; agora: number; aoSair?: (id: string) => void }): Promise<{ saiu: string[]; falhas: FalhaSaida[] }>;
export function continuarAbas(args: { sessoes: Sessao[]; todas: boolean; repo: RepoSaida; agora: number; aoSair?: (id: string) => void }): Promise<{ saiu: string[]; falhas: FalhaSaida[]; semPartidaSalva?: boolean }>;
