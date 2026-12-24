import type { Evento, Sessao } from "./sessao.mjs";

export type LinhaSessao = {
  id: string; praticante_id: string; treino_id: string; resultado?: "concluida" | "abandonada"; fila_item_id?: string | null;
  missao: unknown; inicio: string; fim: string;
  tempo_total_s: number; tempo_ativo_s: number; baus_abertos: number; monstros_derrotados: number; monstros_total: number;
  figurinha: boolean; eventos: Evento[];
};
export type Resumo = { sessoes: number; monstrosDerrotados: number; bausAbertos: number; figurinhas: number; horas: number };
export function registroDaSessao(sessao: Sessao): LinhaSessao;
export function registroDoAbandono(sessao: Sessao, agora: number): LinhaSessao | null;
export function resumoDasSessoes(linhas: Array<Partial<LinhaSessao>>): Resumo;
export type ResumoTela = { jogou: boolean; treinos: number; segundos: number; monstros: number; baus: number; figurinhas: number; tempo: string };
export function textoTempoAventura(segundos: number): string;
export function resumoParaTela(linhas: Array<Partial<LinhaSessao>> | null | undefined): ResumoTela;
