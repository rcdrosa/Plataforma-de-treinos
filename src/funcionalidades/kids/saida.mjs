// Planeta Terrinha: "Sair" POR CRIANÇA (relato de 23/12/2026 02:33). Com duas ou mais crianças, a janela pergunta
// "Quem sai?" e só as marcadas saem; as outras continuam jogando, sem PIN. Só quando ninguém sobra o jogo volta à
// administração (com PIN), como antes.
//   - Encerrar: a sessão de cada marcada vira "abandonada" (o treino volta na fila) e a partida salva dela é descartada;
//     a concluída que ainda não foi salva é salva (como antes).
//   - Continuar mais tarde: a partida de cada marcada fica salva (no banco, com o 006); a concluída não salva é salva.
// Tudo ou nada POR CRIANÇA: a que não gravou continua no grupo (a janela mostra o erro e dá para tentar de novo) e as
// outras seguem. A criança sai do grupo LOGO depois de a gravação dela dar certo (aoSair), para um erro numa próxima
// não deixar jogar uma sessão já abandonada. Regras puras sobre o repositório (repositorio-kids.mjs).
import { criarGrupo, retomarAtiva, tirarAba } from "./abas.mjs";

/** As crianças que podem sair: todas, menos a que já terminou E foi salva (essa só fecha a tela da conclusão). */
export function abasQuePodemSair(grupo) {
  return grupo.abas.filter((s) => s.fase !== "fim" || !s.salva);
}

/** As abas escolhidas, na ordem do grupo (id desconhecido é ignorado). */
export function escolherAbas(grupo, ids) {
  const quer = new Set(ids);
  return grupo.abas.filter((s) => quer.has(s.id));
}

/** Ninguém mais para jogar (sobrou só conclusão já salva, ou nada): o grupo fica vazio e o jogo volta à administração. */
export function ninguemSobrou(grupo) {
  return abasQuePodemSair(grupo).length === 0;
}

/**
 * Tira só as escolhidas. A aba da frente passa para uma que ficou (a última, como o tirarAba) e o relógio dela volta a
 * correr. Ninguém sobrando para jogar: grupo vazio.
 */
export function tirarAbas(grupo, ids, agora) {
  const g = ids.reduce((x, id) => tirarAba(x, id, agora), grupo);
  if (ninguemSobrou(g)) return criarGrupo();
  return retomarAtiva(g, agora);
}

const nomesDe = (sessoes) => sessoes.map((s) => s.praticante.nome).join(" e ");

/**
 * O erro que a janela mostra quando alguma criança não gravou (as outras já saíram). `jaSaiu`: a sessão foi gravada e a
 * criança saiu, mas a partida salva não foi descartada (não volta: lerPartida a recusa); avisa do mesmo jeito.
 */
export function erroDasFalhas(falhas) {
  if (!falhas.length) return null;
  const motivo = falhas[0].erro?.message || "erro";
  const naoGravou = falhas.filter((f) => !f.jaSaiu), naoDescartou = falhas.filter((f) => f.jaSaiu);
  const partes = [];
  if (naoGravou.length) partes.push(`a partida de ${nomesDe(naoGravou.map((f) => f.sessao))} não foi gravada`);
  if (naoDescartou.length) partes.push(`a partida salva de ${nomesDe(naoDescartou.map((f) => f.sessao))} não foi descartada`);
  return new Error(`${partes.join("; ")} (${motivo}).`);
}

/**
 * Encerrar a partida de cada escolhida. aoSair(id) é chamado logo depois de a gravação dela dar certo. Devolve
 * { saiu: [ids], falhas: [{ sessao, erro }] }. Se a conferência do 006 falha (rede), lança: ninguém saiu.
 */
export async function encerrarAbas({ sessoes, repo, agora, aoSair = () => {} }) {
  const com006 = await repo.estado006();
  const saiu = [];
  const falhas = [];
  for (const s of sessoes) {
    if (s.fase === "fim" && s.salva) continue;
    try {
      if (s.fase === "jogo") await repo.abandonarSessao(s, agora);
      else if (s.fase === "fim") await repo.salvarSessao(s);
      // na tela do dado não há o que gravar (nada antes do OK do dado)
    } catch (erro) { falhas.push({ sessao: s, erro }); continue; }
    saiu.push(s.id);
    aoSair(s.id);
    // o abandono já está gravado e a criança já saiu: a partida salva que sobrar não volta (lerPartida a recusa), mas a
    // janela avisa (como antes)
    if (com006) { try { await repo.descartarPartida(s.praticante.id); } catch (erro) { falhas.push({ sessao: s, erro, jaSaiu: true }); } }
  }
  return { saiu, falhas };
}

/**
 * Continuar mais tarde: salva a partida de cada escolhida. Sem o 006 não há partida salva no banco: o jogo continua
 * guardado só neste navegador, e por isso só dá para sair com TODAS juntas (devolve { semPartidaSalva: true }).
 */
export async function continuarAbas({ sessoes, todas, repo, agora, aoSair = () => {} }) {
  if (!(await repo.estado006())) {
    if (!todas) throw new Error("sem a atualização 006 do banco, «Continuar mais tarde» só vale para todas as crianças juntas");
    return { saiu: [], falhas: [], semPartidaSalva: true };
  }
  const saiu = [];
  const falhas = [];
  for (const s of sessoes) {
    if (s.fase === "fim" && s.salva) continue;
    try {
      if (s.fase === "jogo") await repo.salvarPartida(s, agora);
      else if (s.fase === "fim") await repo.salvarSessao(s);
      // na tela do dado não há partida a salvar: o treino continua o da vez na fila
    } catch (erro) { falhas.push({ sessao: s, erro }); continue; }
    saiu.push(s.id);
    aoSair(s.id);
    if (s.fase === "fim") { try { await repo.descartarPartida(s.praticante.id); } catch (erro) { falhas.push({ sessao: s, erro, jaSaiu: true }); } }
  }
  return { saiu, falhas };
}
