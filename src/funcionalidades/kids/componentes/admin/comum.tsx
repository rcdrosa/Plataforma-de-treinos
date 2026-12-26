"use client";
// Planeta Terrinha, administração: peças comuns das 4 abas.
//   - useGravacao: TODO clique que grava passa por aqui. Trava SÍNCRONA (useRef: um duplo clique chega antes de a tela
//     redesenhar) e o aviso "Salvando…", depois "Salvo" ou o erro (nada de alert()).
//   - useDadosAdmin: crianças, treinos, exercícios, filas e sessões, lidos juntos; e se o 006, o 007 e o 009 estão
//     aplicados. Com o 009 (M-20261225-02), também a lista dos lugares dos baús (com as senhas: só a equipe lê).
//     As crianças ARQUIVADAS (007) vêm separadas em "arquivadas": "criancas" são só as ativas, e é delas que saem o
//     "Quem vai jogar agora?", os avisos do Início e a lista principal.
//   - Avatar: a bolinha da criança (sem os arquivos do jogo: a administração não baixa nada).
import { useCallback, useEffect, useRef, useState } from "react";
import { PERSONAGENS } from "../../config/temporada-1.mjs";
import type { Fila } from "../../fila.mjs";
import type { LinhaSessao } from "../../registro-sessao.mjs";
import { MENSAGEM_FALTA_007, MENSAGEM_FALTA_009, type ExercicioKids, type LugarBauLido, type PraticanteLido, type RepositorioKids } from "../../repositorio-kids.mjs";
import type { Treino } from "../../sessao.mjs";

export type DadosAdmin = {
  com006: boolean;
  com007: boolean;
  com009: boolean;
  /** os lugares dos baús (ativos, na ordem); `lugaresDemo`: é a lista de demonstração (sem o 009 ou sem lista no modo local) */
  lugares: LugarBauLido[];
  lugaresDemo: boolean;
  criancas: PraticanteLido[];
  arquivadas: PraticanteLido[];
  treinos: Treino[];
  exercicios: ExercicioKids[];
  filas: Fila[];
  sessoes: Array<Partial<LinhaSessao>>;
};

export function useDadosAdmin(repo: RepositorioKids) {
  const [dados, setDados] = useState<DadosAdmin | null>(null);
  const [erro, setErro] = useState("");
  const [versao, setVersao] = useState(0);
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const com006 = await repo.estado006({ recarregar: true });
      const com007 = com006 && (await repo.estado007({ recarregar: true }));
      const com009 = com007 && (await repo.estado009({ recarregar: true }));
      const [todas, treinos, sessoes, baus] = await Promise.all([repo.listarPraticantes(), repo.listarTreinos(), repo.listarSessoes(), repo.lugaresDosBaus()]);
      const [exercicios, filas] = com006 ? await Promise.all([repo.listarExercicios(), repo.listarFilas()]) : [[], []];
      return { com006, com007, com009, lugares: baus.lugares, lugaresDemo: baus.demo, criancas: todas.filter((c) => !c.arquivado), arquivadas: todas.filter((c) => c.arquivado), treinos, exercicios, filas, sessoes };
    })().then((d) => { if (vivo) { setDados(d); setErro(""); } }, (e: Error) => { if (vivo) setErro(e.message); });
    return () => { vivo = false; };
  }, [repo, versao]);
  return { dados, erro, recarregar };
}

export type EstadoGravacao = { estado: "parado" | "salvando" | "salvo" | "erro"; mensagem: string };

/** Trava síncrona + "Salvando…/Salvo/erro". `rodar` devolve true se gravou. */
export function useGravacao() {
  const trava = useRef(false);
  const [g, setG] = useState<EstadoGravacao>({ estado: "parado", mensagem: "" });
  const rodar = useCallback(async (fn: () => Promise<unknown>, salvo = "Salvo") => {
    if (trava.current) return false;
    trava.current = true;
    setG({ estado: "salvando", mensagem: "Salvando…" });
    try {
      await fn();
      setG({ estado: "salvo", mensagem: salvo });
      return true;
    } catch (e) {
      setG({ estado: "erro", mensagem: (e as Error).message || "Não deu para salvar." });
      return false;
    } finally { trava.current = false; }
  }, []);
  const avisar = useCallback((mensagem: string) => setG({ estado: "erro", mensagem }), []);
  // o aviso vermelho sai quando a pessoa mexe no que ia salvar («Circo dos 5 ajustes», item 2); "Salvo" e "Salvando…" ficam
  const limparErro = useCallback(() => setG((atual) => (atual.estado === "erro" ? { estado: "parado", mensagem: "" } : atual)), []);
  return { g, rodar, avisar, limparErro, ocupado: g.estado === "salvando" };
}

export function AvisoGravacao({ g, onde }: { g: EstadoGravacao; onde: string }) {
  if (g.estado === "parado") return null;
  return <p className={`kj-ad-gravacao kj-ad-gravacao-${g.estado}`} role={g.estado === "erro" ? "alert" : "status"} data-kids={`gravacao-${onde}`} data-estado={g.estado}>{g.mensagem}</p>;
}

const CORES = ["#ffe3cc", "#e4ecff", "#fde4ef", "#e2f5e6", "#fff3c4", "#ece6fb"];
/** Bolinha com a inicial, na cor do bichinho (sem baixar arquivo nenhum). */
export function Avatar({ crianca, tamanho = 42 }: { crianca: Pick<PraticanteLido, "nome" | "personagem">; tamanho?: number }) {
  const p = PERSONAGENS.findIndex((x) => x.id === crianca.personagem);
  const cor = p >= 0 ? `hsl(${(300 + PERSONAGENS[p].provisorio.matiz) % 360} 70% 88%)` : CORES[crianca.nome.length % CORES.length];
  return <span className="kj-ad-av" style={{ background: cor, width: tamanho, height: tamanho, fontSize: tamanho * 0.45 }} aria-hidden="true">{crianca.nome.slice(0, 1).toUpperCase()}</span>;
}

/** "21/12 · 17h40" */
export function dataCurta(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0"), mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm} · ${d.getHours()}h${String(d.getMinutes()).padStart(2, "0")}`;
}

export const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O nome do treino de um item da fila (ou o aviso de que ele sumiu). */
export function nomeDoTreino(treinos: Treino[], id: string) {
  return treinos.find((t) => t.id === id)?.nome ?? "(treino não encontrado)";
}

export function FaixaFalta006() {
  return <div className="kj-ad-faixa" role="alert" data-kids="faixa-006">Falta aplicar a atualização 006 do banco. Avise o Claude do projeto.</div>;
}

/** Faixa amarela quando o 007 está e o 009 não: os treinos usam os 4 mapas e os baús, a lista de demonstração. */
export function FaixaFalta009() {
  return <div className="kj-ad-faixa" role="alert" data-kids="faixa-009">{MENSAGEM_FALTA_009}</div>;
}

/** Faixa amarela quando o 006 está e o 007 não: arquivar criança e "Excluir de vez" ficam desligados. */
export function FaixaFalta007() {
  return <div className="kj-ad-faixa" role="alert" data-kids="faixa-007">{MENSAGEM_FALTA_007}</div>;
}
