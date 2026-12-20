import type { SupabaseClient } from "@supabase/supabase-js";
import type { Praticante, Sessao, Treino } from "./sessao.mjs";
import type { LinhaSessao, Resumo } from "./registro-sessao.mjs";

export type { Resumo };
export type RemotoKids = {
  listarPraticantes(): Promise<Array<Praticante & { temporada?: number }>>;
  inserirPraticante(linha: Praticante & { temporada: number }): Promise<unknown>;
  listarTreinos(): Promise<Treino[]>;
  gravarTreino(linha: Treino): Promise<unknown>;
  listarSessoes(praticanteId: string): Promise<Array<Partial<LinhaSessao>>>;
  inserirSessao(linha: LinhaSessao): Promise<unknown>;
};
export type RepositorioKids = {
  listarPraticantes(): Promise<Praticante[]>;
  criarPraticante(p: Praticante): Promise<Praticante & { temporada: number }>;
  listarTreinos(): Promise<Treino[]>;
  salvarTreino(t: Treino): Promise<Treino>;
  resumoDe(praticanteId: string): Promise<Resumo>;
  salvarSessao(s: Sessao): Promise<{ ok: true; jaSalva?: boolean }>;
};
export const CHAVES_LOCAIS: Readonly<{ praticantes: string; treinos: string; sessoes: string }>;
export function validarNomePraticante(nome: unknown): string;
export function remotoKidsSupabase(supabase: SupabaseClient): RemotoKids;
export function remotoKidsLocal(storage: Pick<Storage, "getItem" | "setItem">): RemotoKids;
export function criarRepositorioKids(remoto: RemotoKids): RepositorioKids;
