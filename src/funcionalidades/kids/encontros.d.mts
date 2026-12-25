import type { RetratoBau } from "./sessao.mjs";

export type NomeJogada = "pedra" | "papel" | "tesoura";
export type Jogada = { crianca: NomeJogada; monstro: NomeJogada; resultado: "vitoria" | "derrota" | "empate" };
export type EstadoMonstro = { fase: "exercicio" | "jogar" | "tarefinha" | "fim"; sequencia: string; cursor: number; partidas: number; jogadas: Jogada[]; resultado: "derrotado" | "foi-embora" | null };

export const JOGADAS: readonly NomeJogada[];
export function bauDaParada(parada: { lugarReal?: string; bau?: RetratoBau } | null | undefined, lugares?: ReadonlyArray<{ id: string; lugar: string; charada: string; senha: string }>): RetratoBau;
export function conferirSenha(bau: { senha?: string } | null | undefined, digitado: unknown): boolean;
export function resultadoJogada(crianca: NomeJogada, monstro: NomeJogada): Jogada["resultado"];
export function textoTarefinha(indice: number): string;
export function novoEncontroMonstro(indiceSequencia: number): EstadoMonstro;
export function concluirExercicioMonstro(estado: EstadoMonstro): EstadoMonstro;
export function concluirTarefinha(estado: EstadoMonstro): EstadoMonstro;
export function jogar(estado: EstadoMonstro, escolha: string): { estado: EstadoMonstro; jogada: Jogada | null };
