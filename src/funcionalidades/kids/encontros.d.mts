import type { LugarReal } from "./config/temporada-1.mjs";

export type NomeJogada = "pedra" | "papel" | "tesoura";
export type Jogada = { crianca: NomeJogada; monstro: NomeJogada; resultado: "vitoria" | "derrota" | "empate" };
export type EstadoMonstro = { fase: "exercicio" | "jogar" | "tarefinha" | "fim"; sequencia: string; cursor: number; partidas: number; jogadas: Jogada[]; resultado: "derrotado" | "foi-embora" | null };

export const JOGADAS: readonly NomeJogada[];
export function lugarReal(id: string): LugarReal;
export function conferirSenha(idLugar: string, digitado: unknown): boolean;
export function resultadoJogada(crianca: NomeJogada, monstro: NomeJogada): Jogada["resultado"];
export function textoTarefinha(indice: number): string;
export function novoEncontroMonstro(indiceSequencia: number): EstadoMonstro;
export function concluirExercicioMonstro(estado: EstadoMonstro): EstadoMonstro;
export function concluirTarefinha(estado: EstadoMonstro): EstadoMonstro;
export function jogar(estado: EstadoMonstro, escolha: string): { estado: EstadoMonstro; jogada: Jogada | null };
