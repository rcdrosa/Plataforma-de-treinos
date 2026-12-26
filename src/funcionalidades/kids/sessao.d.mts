import type { EstadoMonstro } from "./encontros.mjs";
import type { BlocoTreino } from "./itens-treino.mjs";

export type Praticante = { id: string; nome: string; personagem: string; arquivado?: boolean };
/** Um item do treino lido = um BLOCO (o item plano e o antigo viram bloco de 1 exercício e 1 série). */
export type ItemTreino = BlocoTreino;
export type Treino = { id: string; nome: string; itens: ItemTreino[]; nevoa: number; arquivado?: boolean; biomas?: string[] };
export type Opcoes = { velocidade: number; modoTeste: boolean };
export type TipoParada = "bau" | "monstro" | "figurinha";
export type Parada = { id: string; tipo: TipoParada; bioma: string; n: number; x: number; y: number; lugarReal?: string; bau?: RetratoBau; sequencia?: number; tarefinha?: number };
/** O lugar do mundo real do baú como estava na lista quando a missão foi sorteada. */
export type RetratoBau = { lugar: string; charada: string; senha: string };
export type Missao = { semente: number; dado: number; baus: number; monstros: number; figurinha: number; paradas: Parada[]; posicaoBaus?: number };
/** `exercicio`: o índice do BLOCO da vez em sessao.treino.itens (o nome ficou o de antes dos blocos). */
export type Encontro = { paradaId: string; exercicio: number | null; etapa: string; monstro: EstadoMonstro | null; chegou?: boolean; passo?: number };
export type ResultadoParada = "aberto" | "derrotado" | "foi-embora" | "achada";
export type Evento = { t: number; tipo: string; bioma: string; lugar?: number; resultado?: string; exercicio?: number };
export type Mapa = { cena: string; x: number; y: number; direcao: number; nevoas: Record<string, Uint8Array>; visitadas: Record<string, boolean> };
export type Sessao = {
  id: string; praticante: Praticante; treino: Treino; filaItemId: string | null; opcoes: Opcoes; missao: Missao;
  fase: "dado" | "jogo" | "fim";
  estados: Record<string, { feita: boolean; resultado: ResultadoParada; exercicio: number | null }>;
  proximoExercicio: number; encontro: Encontro | null; eventos: Evento[];
  inicio: string | null; fim: string | null; tempoAtivoMs: number; ativoDesde: number | null;
  mapa: Mapa; salva: boolean;
};
export type Contagem = { feitos: number; total: number };
export type Placar = {
  baus: Contagem; monstros: Contagem & { derrotados: number }; figurinha: Contagem;
  achados: Array<{ tipo: TipoParada; bioma: string; resultado?: string }>;
  faltam: number; ultimoFaltando: { tipo: TipoParada; bioma: string } | null; tudoFeito: boolean;
};
export type ResumoConclusao = { porcentagemTreino: number; bausAbertos: number; bausTotal: number; monstrosDerrotados: number; monstrosTotal: number; figurinha: boolean; tempoTotalMs: number };

export const NOME_BIOMA: Readonly<Record<string, string>>;
export const ORDEM_BIOMAS: readonly string[];
export function criarSessao(entrada: { id: string; praticante: Praticante; treino: Treino | { id: string; nome: string; nevoa: number; itens: unknown[]; biomas?: unknown }; opcoes?: Partial<Opcoes>; semente: number; filaItemId?: string | null; baus?: { lugares?: ReadonlyArray<{ id: string; lugar: string; charada: string; senha: string }>; posicao?: number } }): Sessao;
export function biomasAbertos(sessao: Pick<Sessao, "treino"> | null | undefined): string[];
export function confirmarDado(sessao: Sessao, agora: number): Sessao;
export function pausarRelogio(sessao: Sessao, agora: number): Sessao;
export function retomarRelogio(sessao: Sessao, agora: number): Sessao;
export function tempoAtivoMs(sessao: Sessao, agora: number): number;
export function parada(sessao: Sessao, id: string): Parada | null;
export function paradaFeita(sessao: Sessao, id: string): boolean;
export function paradasPendentes(sessao: Sessao, cena: string): Parada[];
export function bichinhosDaCena(sessao: Sessao, cena: string): Array<{ id: string; x: number; y: number; bioma: string }>;
export function entrarParada(sessao: Sessao, id: string): Sessao;
export function sairDaParada(sessao: Sessao): Sessao;
export function reservarExercicio(sessao: Sessao): Sessao;
export function atualizarEncontro(sessao: Sessao, mudanca: Partial<Encontro>): Sessao;
export function passoAtual(sessao: Sessao): number;
export function avancarPasso(sessao: Sessao): Sessao;
export function terminarParada(sessao: Sessao, resultado: ResultadoParada, agora: number): Sessao;
export function calcularPlacar(sessao: Sessao): Placar;
export function professorVisivel(sessao: Sessao): boolean;
export function concluirSessao(sessao: Sessao, agora: number): Sessao;
export function resumoConclusao(sessao: Sessao): ResumoConclusao;
export function textoDuracao(ms: number): string;
export function sessaoParaJson(sessao: Sessao): unknown;
export function sessaoDoJson(obj: unknown): Sessao | null;
