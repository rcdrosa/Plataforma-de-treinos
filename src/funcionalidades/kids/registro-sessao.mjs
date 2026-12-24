// Jogo Kids (Planeta Terrinha): a linha que vai para kids_sessoes e o resumo da criança (somado das sessões dela).
// Regras puras.
//   - concluída: quando a criança fala com o Professor Terrinha (registroDaSessao), resultado 'concluida';
//   - abandonada: "Encerrar partida" ou "Começar nova" (registroDoAbandono), resultado 'abandonada', UMA linha normal
//     com fim = hora do abandono e os tempos e contadores até ali. Antes do OK do dado não há o que gravar.
// O item da fila (fila_item_id) vai nas duas: a fila só anda com a concluída (fila.mjs).
import { pausarRelogio, resumoConclusao } from "./sessao.mjs";

function linhaDa(sessao, resultado) {
  const r = resumoConclusao(sessao);
  return {
    id: sessao.id,
    praticante_id: sessao.praticante.id,
    treino_id: sessao.treino.id,
    resultado,
    fila_item_id: typeof sessao.filaItemId === "string" && sessao.filaItemId ? sessao.filaItemId : null,
    missao: {
      dado: sessao.missao.dado, baus: sessao.missao.baus, monstros: sessao.missao.monstros, figurinha: sessao.missao.figurinha,
      treino: { nome: sessao.treino.nome, itens: sessao.treino.itens },
      paradas: sessao.missao.paradas.map((p) => ({ tipo: p.tipo, bioma: p.bioma, lugar: p.n })),
      personagem: sessao.praticante.personagem,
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

/** Sessão terminada -> linha de kids_sessoes (resultado 'concluida'). Recusa sessão que não terminou. */
export function registroDaSessao(sessao) {
  if (sessao.fase !== "fim" || !sessao.inicio || !sessao.fim) throw new Error("a sessão não terminou (falta falar com o Professor Terrinha)");
  return linhaDa(sessao, "concluida");
}

/**
 * Sessão abandonada -> linha de kids_sessoes (resultado 'abandonada'), com fim = agora e o tempo ativo até agora.
 * null quando não há o que gravar: antes do OK do dado, ou sessão já terminada (essa grava como concluída).
 */
export function registroDoAbandono(sessao, agora) {
  if (!sessao || sessao.fase !== "jogo" || !sessao.inicio) return null;
  const fim = new Date(Math.max(Date.parse(sessao.inicio), Number(agora))).toISOString();
  return linhaDa({ ...pausarRelogio(sessao, agora), fim }, "abandonada");
}

/** Resumo da criança: soma das sessões CONCLUÍDAS dela (horas = tempo ativo de todas, inclusive as abandonadas). */
export function resumoDasSessoes(linhas) {
  const r = { sessoes: 0, monstrosDerrotados: 0, bausAbertos: 0, figurinhas: 0, horas: 0 };
  let segundos = 0;
  for (const l of linhas || []) {
    segundos += Number(l.tempo_ativo_s) || 0;
    if (l.resultado === "abandonada") continue;
    r.sessoes += 1;
    r.monstrosDerrotados += Number(l.monstros_derrotados) || 0;
    r.bausAbertos += Number(l.baus_abertos) || 0;
    r.figurinhas += l.figurinha ? 1 : 0;
  }
  r.horas = segundos / 3600;
  return r;
}

/** Tempo de aventura: "45 min" abaixo de 1 hora; "2 h 15 min" (ou "1 h") a partir dela. */
export function textoTempoAventura(segundos) {
  const min = Math.max(0, Math.round((Number(segundos) || 0) / 60));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * O cartão "Resumo de <nome>" da administração › Crianças (relato de 23/12/2026 02:53), das MESMAS linhas do histórico
 * (sem consulta nova): treinos concluídos, tempo de aventura (tempo ativo de todas as sessões), monstros derrotados,
 * baús abertos e figurinhas achadas. A regra é a do resumoDasSessoes: a sessão ABANDONADA só conta o tempo.
 */
export function resumoParaTela(linhas) {
  const lista = Array.isArray(linhas) ? linhas : [];
  const r = resumoDasSessoes(lista);
  const segundos = lista.reduce((s, l) => s + (Number(l.tempo_ativo_s) || 0), 0);
  return { jogou: lista.length > 0, treinos: r.sessoes, segundos, monstros: r.monstrosDerrotados, baus: r.bausAbertos, figurinhas: r.figurinhas, tempo: textoTempoAventura(segundos) };
}
