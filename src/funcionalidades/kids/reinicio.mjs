// Planeta Terrinha: "Sair › Reiniciar partida" (depois do PIN do Professor e do "Tem certeza?").
// Volta ao começo: mapa, névoa, baús e monstros recomeçam, e o treino de cada criança continua o mesmo.
// Para cada criança que ainda não terminou: a sessão atual é gravada como ABANDONADA (o mesmo caminho do "Encerrar
// partida": repo.abandonarSessao; o abandono não conclui, então o item da fila continua o da vez), a partida salva dela
// é descartada e uma sessão NOVA é montada com o mesmo treino, o mesmo item da fila, o mesmo bichinho e as mesmas
// opções; dado novo, mapa e névoa do zero.
// Tudo ou nada POR CRIANÇA: se o abandono de uma não grava, ela fica com a sessão de antes (nada muda para ela) e vai
// para `falhas`; as outras reiniciam. A sessão nova só existe depois de a antiga estar gravada: as duas nunca rodam juntas.
// Uma sessão concluída (fase "fim") não reinicia: o treino dela já foi feito.
import { criarSessao } from "./sessao.mjs";

/** As sessões que o reinício troca: as que ainda não terminaram (na tela do dado ou em jogo). */
export function sessoesParaReiniciar(grupo) {
  return grupo.abas.filter((s) => s.fase === "dado" || s.fase === "jogo");
}

/** A sessão nova da mesma criança: mesmo treino, item da fila, bichinho e opções; dado, mapa e névoa do zero. */
export function sessaoReiniciada(antiga, { id, semente }) {
  return criarSessao({
    id, semente,
    praticante: { ...antiga.praticante },
    treino: antiga.treino,
    filaItemId: antiga.filaItemId ?? null,
    opcoes: antiga.opcoes,
  });
}

/**
 * Grava o abandono de cada sessão e monta a nova. Devolve { trocas: [{ antiga, nova }], falhas: [{ sessao, erro }] }.
 * Se a conferência do 006 falha (rede), lança: nada mudou para ninguém.
 */
export async function reiniciarSessoes({ sessoes, repo, agora, novoId, novaSemente }) {
  const com006 = await repo.estado006();
  const trocas = [];
  const falhas = [];
  for (const antiga of sessoes) {
    try {
      await repo.abandonarSessao(antiga, agora);
    } catch (erro) {
      falhas.push({ sessao: antiga, erro });
      continue;
    }
    // o abandono já está gravado: a partida salva que sobrar não volta (lerPartida a recusa) e a sessão nova a troca
    if (com006) { try { await repo.descartarPartida(antiga.praticante.id); } catch { /* ver acima */ } }
    trocas.push({ antiga, nova: sessaoReiniciada(antiga, { id: novoId(), semente: novaSemente() }) });
  }
  return { trocas, falhas };
}

/** Troca no grupo cada sessão antiga pela nova, no mesmo lugar (a aba da frente continua sendo a da frente). */
export function trocarNoGrupo(grupo, trocas) {
  if (!trocas.length) return grupo;
  const nova = new Map(trocas.map((t) => [t.antiga.id, t.nova]));
  const abas = grupo.abas.map((s) => nova.get(s.id) ?? s);
  const ativa = nova.get(grupo.ativa)?.id ?? grupo.ativa;
  // ninguém mais passou do dado: o tempo total do grupo recomeça no próximo OK do dado
  const inicio = abas.some((s) => s.inicio) ? grupo.inicio : null;
  return { ...grupo, abas, ativa, inicio };
}
