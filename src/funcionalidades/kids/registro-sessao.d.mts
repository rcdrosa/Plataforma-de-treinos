import type { Evento, Sessao } from "./sessao.mjs";

export type LinhaSessao = {
  id: string; praticante_id: string; treino_id: string; missao: unknown; inicio: string; fim: string;
  tempo_total_s: number; tempo_ativo_s: number; baus_abertos: number; monstros_derrotados: number; monstros_total: number;
  figurinha: boolean; eventos: Evento[];
};
export type Resumo = { sessoes: number; monstrosDerrotados: number; bausAbertos: number; figurinhas: number; horas: number };
export function registroDaSessao(sessao: Sessao): LinhaSessao;
export function resumoDasSessoes(linhas: Array<Partial<LinhaSessao>>): Resumo;
