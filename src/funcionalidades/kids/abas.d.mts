import type { Sessao } from "./sessao.mjs";

export type Grupo = { abas: Sessao[]; ativa: string | null; inicio: string | null };
export const CHAVE_JOGO: string;
export function criarGrupo(): Grupo;
export function adicionarAba(grupo: Grupo, sessao: Sessao, agora: number): Grupo;
export function ativarAba(grupo: Grupo, id: string, agora: number): Grupo;
export function atualizarAba(grupo: Grupo, sessao: Sessao): Grupo;
export function abaAtiva(grupo: Grupo): Sessao | null;
export function tempos(grupo: Grupo, agora: number): { porAba: Record<string, number>; total: number };
export function retomarAtiva(grupo: Grupo, agora: number): Grupo;
export function fecharAba(grupo: Grupo, id: string, agora: number): Grupo;
export function tirarAba(grupo: Grupo, id: string, agora: number): Grupo;
export function pausarTudo(grupo: Grupo, agora: number): Grupo;
export function grupoParaTexto(grupo: Grupo, agora: number): string;
export function grupoDoTexto(texto: string): Grupo;
