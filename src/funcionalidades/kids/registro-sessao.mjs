// Jogo Kids: a linha que vai para kids_sessoes quando a criança fala com o Professor Terra, e o resumo da criança
// (somado das sessões dela). Regras puras.
import { resumoConclusao } from "./sessao.mjs";

/** Sessão terminada -> linha de kids_sessoes. Recusa sessão que não terminou. */
export function registroDaSessao(sessao) {
  if (sessao.fase !== "fim" || !sessao.inicio || !sessao.fim) throw new Error("a sessão não terminou (falta falar com o Professor Terra)");
  const r = resumoConclusao(sessao);
  return {
    id: sessao.id,
    praticante_id: sessao.praticante.id,
    treino_id: sessao.treino.id,
    missao: {
      dado: sessao.missao.dado, baus: sessao.missao.baus, monstros: sessao.missao.monstros, figurinha: sessao.missao.figurinha,
      treino: { nome: sessao.treino.nome, itens: sessao.treino.itens },
      paradas: sessao.missao.paradas.map((p) => ({ tipo: p.tipo, bioma: p.bioma, lugar: p.n })),
    },
    inicio: sessao.inicio,
    fim: sessao.fim,
    tempo_total_s: Math.round(r.tempoTotalMs / 1000),
    tempo_ativo_s: Math.round((sessao.tempoAtivoMs || 0) / 1000),
    baus_abertos: r.bausAbertos,
    monstros_derrotados: r.monstrosDerrotados,
    monstros_total: r.monstrosTotal,
    figurinha: r.figurinha,
    eventos: sessao.eventos,
  };
}

/** Resumo da criança: soma das sessões dela (horas = tempo ativo). */
export function resumoDasSessoes(linhas) {
  const r = { sessoes: 0, monstrosDerrotados: 0, bausAbertos: 0, figurinhas: 0, horas: 0 };
  let segundos = 0;
  for (const l of linhas || []) {
    r.sessoes += 1;
    r.monstrosDerrotados += Number(l.monstros_derrotados) || 0;
    r.bausAbertos += Number(l.baus_abertos) || 0;
    r.figurinhas += l.figurinha ? 1 : 0;
    segundos += Number(l.tempo_ativo_s) || 0;
  }
  r.horas = segundos / 3600;
  return r;
}
