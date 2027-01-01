// Planeta Terrinha (o jogo Kids): onde ficam as crianças, os exercícios e treinos Kids, as filas, as sessões e as
// partidas salvas.
//   - com a nuvem: tabelas kids_* do Supabase (supabase/migrations/005_kids.sql e 006_kids_admin.sql), com a sessão
//     da equipe e só a chave publicável;
//   - no modo local: appStorage, chaves terra-kids-* (CHAVES_LOCAIS; todas "exclude" no catálogo do backup).
// Ninguém apaga linha: "aposentar", "arquivar", "tirar da fila" e "descartar a partida" são marcações ou atualizações.
// A exceção (007, relatos de 23/12/2026 02:23 e 02:29): "Excluir de vez" um exercício APOSENTADO fora de treino ativo,
// ou uma criança ARQUIVADA (com o histórico, a fila e a partida dela). Na nuvem, só pelas funções do banco
// kids_excluir_exercicio e kids_excluir_crianca (rpc), que conferem a regra de novo; no modo local, o adaptador local
// confere a mesma regra. Sem o 007: o mesmo jeito do 006 (tipo "falta007", e o resto funciona).
// Gravar sessão é idempotente: o id da sessão é a chave; o banco ignora um id repetido (ignoreDuplicates).
//
// Sem o 006 aplicado (D5): o repositório detecta a falta da tabela ou da coluna (42P01, 42703, PGRST204, PGRST205),
// as operações novas recusam com { tipo: "falta006" } e o resto funciona como antes (a sessão concluída grava sem
// resultado e sem fila_item_id; o abandono não grava, porque a coluna nasceria 'concluida' e a fila andaria).
//
// O 009 (M-20261225-02: mapas por treino e lugares dos baús em lista privada), do mesmo jeito: detecta a falta da
// tabela kids_lugares_reais ou das colunas kids_treinos.biomas e kids_praticantes.bau_pos e continua: o treino usa os
// 4 mapas (a coluna não vai na gravação), os baús usam a lista de DEMONSTRAÇÃO e a posição não é gravada.
// A lista real (com as senhas) só é lida pela equipe logada (RLS do 009); importar nunca apaga: aposenta a antiga.
import { TEMPORADA } from "./config/temporada-1.mjs";
import { LUGARES_DEMONSTRACAO } from "./dados/lugares-demonstracao.mjs";
import { biomasLidos, erroDosBiomas } from "./biomas-treino.mjs";
import { embaralharLugares, erroDoLugar, posicaoDepoisDoTreino } from "./lugares-baus.mjs";
import { posicaoLida } from "./missao.mjs";
import { filasComTreinoPendente, pendentes } from "./fila.mjs";
import { chaveDoNome, erroDosBlocos, itensLidos, MEDIDAS, treinoUsaExercicio } from "./itens-treino.mjs";
import { PARTIDA_VERSAO, partidaDoJson, partidaParaJson } from "./partida-salva.mjs";
import { registroDaSessao, registroDoAbandono, resumoDasSessoes } from "./registro-sessao.mjs";

export const CHAVES_LOCAIS = Object.freeze({
  praticantes: "terra-kids-praticantes-v1", treinos: "terra-kids-treinos-v1", sessoes: "terra-kids-sessoes-v1",
  exercicios: "terra-kids-exercicios-v1", filas: "terra-kids-filas-v1", partidas: "terra-kids-partidas-v1",
  lugares: "terra-kids-lugares-v1",
});

export const MENSAGEM_FALTA_006 = "Falta aplicar a atualização 006 do banco. Avise o Claude do projeto.";
export const MENSAGEM_FALTA_007 = "Falta aplicar a atualização 007 do banco (arquivar criança e excluir de vez). Avise o Claude do projeto.";
export const MENSAGEM_FALTA_009 = "Falta aplicar a atualização 009 do banco (mapas por treino e lugares dos baús). Até lá, os treinos usam os 4 mapas e os baús, a lista de demonstração. Avise o Claude do projeto.";

/** LGPD: só nome ou apelido (letras, espaço, hífen, apóstrofo; até 30). Devolve o nome limpo ou lança erro. */
export function validarNomePraticante(nome) {
  const limpo = String(nome ?? "").replace(/\s+/g, " ").trim();
  if (!limpo) throw new Error("Escreva o nome ou apelido.");
  if (limpo.length > 30) throw new Error("Nome muito longo: use só o nome ou um apelido (até 30 letras).");
  if (!/^[\p{L}][\p{L}' -]*$/u.test(limpo)) throw new Error("Use só o nome ou apelido, sem números, e-mail ou documento.");
  return limpo;
}

/** O erro do banco quer dizer "falta o 006" (tabela ou coluna nova que não existe)? Na dúvida entre esses, sim. */
export function faltaO006(erro) {
  if (!erro) return false;
  if (["42P01", "42703", "PGRST204", "PGRST205"].includes(erro.code)) return true;
  return /could not find the (table|'[^']*' column)|relation .* does not exist|column .* does not exist/i.test(String(erro.message || ""));
}

const erroTipado = (mensagem, tipo) => Object.assign(new Error(mensagem), { tipo });
const falta006 = () => erroTipado(MENSAGEM_FALTA_006, "falta006");
const falta007 = () => erroTipado(MENSAGEM_FALTA_007, "falta007");
const falta009 = () => erroTipado(MENSAGEM_FALTA_009, "falta009");
/** A recusa de uma regra (do banco ou do adaptador local): a frase com maiúscula e ponto. */
const recusado = (msg) => { const t = String(msg || "recusado").trim(); return erroTipado(`${t[0].toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}`, "recusado"); };

function erroDe(error) {
  const msg = String(error?.message || error || "");
  const status = Number(error?.status) || 0;
  // a função do 007 não existe (PostgREST: PGRST202)
  if (error?.code === "PGRST202" || /could not find the function/i.test(msg)) return falta007();
  if (error?.code === "P0001") return recusado(msg);
  if (faltaO006(error)) return falta006();
  if (error?.code === "23505") return erroTipado("Já existe com esse nome (ou foi gravado em outro aparelho).", "repetido");
  if (status === 401 || status === 403 || /JWT|token|not authenticated|permission denied|row-level security/i.test(msg) || error?.code === "PGRST301" || error?.code === "42501") {
    return erroTipado("A sessão da equipe caiu. Entre de novo para salvar.", "sessao");
  }
  return erroTipado(`Não consegui falar com a nuvem: ${msg.slice(0, 160)}`, "rede");
}

/** Adaptador do supabase-js (o mesmo cliente do site, com a sessão da equipe). */
export function remotoKidsSupabase(supabase) {
  const ok = async (promessa) => { const { data, error } = await promessa; if (error) throw erroDe(error); return data; };
  const tentar = async (fn) => { try { return await fn(); } catch (e) { throw e?.tipo ? e : erroDe(e); } };
  return {
    async tem006() {
      try { await ok(supabase.from("kids_filas").select("crianca_id").limit(1)); return true; }
      catch (e) { if (e?.tipo === "falta006") return false; throw e?.tipo ? e : erroDe(e); }
    },
    /** O 007 está aplicado? (a coluna kids_praticantes.arquivado existe) */
    async tem007() {
      try { await ok(supabase.from("kids_praticantes").select("arquivado").limit(1)); return true; }
      catch (e) { if (e?.tipo === "falta006") return false; throw e?.tipo ? e : erroDe(e); }
    },
    /** O 009 está aplicado? (a tabela kids_lugares_reais e as colunas biomas e bau_pos existem) */
    async tem009() {
      try {
        await ok(supabase.from("kids_lugares_reais").select("id").limit(1));
        await ok(supabase.from("kids_treinos").select("biomas").limit(1));
        await ok(supabase.from("kids_praticantes").select("bau_pos").limit(1));
        return true;
      } catch (e) { if (e?.tipo === "falta006") return false; throw e?.tipo ? e : erroDe(e); }
    },
    listarLugares: () => tentar(() => ok(supabase.from("kids_lugares_reais").select("id,lugar,charada,senha,ordem").eq("ativo", true).order("ordem"))),
    /** Aposenta a lista ativa (ativo = false; nada é apagado). Devolve os ids aposentados. */
    async aposentarLugares() {
      const linhas = await tentar(() => ok(supabase.from("kids_lugares_reais").update({ ativo: false }).eq("ativo", true).select("id")));
      return Array.isArray(linhas) ? linhas.map((l) => l.id) : [];
    },
    reativarLugares: (ids) => tentar(() => ok(supabase.from("kids_lugares_reais").update({ ativo: true }).in("id", ids))),
    inserirLugares: (linhas) => tentar(() => ok(supabase.from("kids_lugares_reais").insert(linhas))),
    async lerPosicao(criancaId) {
      const linhas = await tentar(() => ok(supabase.from("kids_praticantes").select("bau_pos").eq("id", criancaId)));
      return Array.isArray(linhas) && linhas.length ? linhas[0].bau_pos : 0;
    },
    gravarPosicao: (criancaId, posicao) => tentar(() => ok(supabase.from("kids_praticantes").update({ bau_pos: posicao }).eq("id", criancaId))),
    // "*": funciona com e sem a coluna arquivado (o 007)
    listarPraticantes: () => tentar(() => ok(supabase.from("kids_praticantes").select("*").order("nome"))),
    inserirPraticante: (linha) => tentar(() => ok(supabase.from("kids_praticantes").upsert(linha, { onConflict: "id", ignoreDuplicates: true }))),
    atualizarPraticante: (id, mudanca) => tentar(() => ok(supabase.from("kids_praticantes").update(mudanca).eq("id", id))),
    excluirCrianca: (id) => tentar(() => ok(supabase.rpc("kids_excluir_crianca", { p_id: id }))),
    excluirExercicio: (id) => tentar(() => ok(supabase.rpc("kids_excluir_exercicio", { p_id: id }))),
    listarExercicios: () => tentar(() => ok(supabase.from("kids_exercicios").select("id,nome,medida,aposentado,criado_em").order("nome"))),
    inserirExercicio: (linha) => tentar(() => ok(supabase.from("kids_exercicios").insert(linha))),
    atualizarExercicio: (id, mudanca) => tentar(() => ok(supabase.from("kids_exercicios").update(mudanca).eq("id", id))),
    // "*": funciona com e sem a coluna arquivado (o 006)
    listarTreinos: () => tentar(() => ok(supabase.from("kids_treinos").select("*").order("nome"))),
    gravarTreino: (linha) => tentar(() => ok(supabase.from("kids_treinos").upsert(linha, { onConflict: "id" }))),
    atualizarTreino: (id, mudanca) => tentar(() => ok(supabase.from("kids_treinos").update(mudanca).eq("id", id))),
    listarFilas: () => tentar(() => ok(supabase.from("kids_filas").select("crianca_id,itens,versao,atualizado_em"))),
    inserirFila: (linha) => tentar(() => ok(supabase.from("kids_filas").insert(linha))),
    /** update ... where crianca_id = $1 and versao = $2; devolve quantas linhas mudaram (0 = a versão mudou). */
    async atualizarFila(criancaId, versaoLida, mudanca) {
      const linhas = await tentar(() => ok(supabase.from("kids_filas").update(mudanca).eq("crianca_id", criancaId).eq("versao", versaoLida).select("crianca_id,versao")));
      return Array.isArray(linhas) ? linhas.length : 0;
    },
    listarSessoes: (praticanteId) => tentar(() => {
      const q = supabase.from("kids_sessoes").select("*");
      return ok(praticanteId ? q.eq("praticante_id", praticanteId) : q);
    }),
    inserirSessao: (linha) => tentar(() => ok(supabase.from("kids_sessoes").upsert(linha, { onConflict: "id", ignoreDuplicates: true }))),
    async lerPartida(criancaId) {
      const linhas = await tentar(() => ok(supabase.from("kids_partidas_salvas").select("crianca_id,estado,fila_item_id,versao,atualizado_em").eq("crianca_id", criancaId)));
      return Array.isArray(linhas) && linhas.length ? linhas[0] : null;
    },
    gravarPartida: (linha) => tentar(() => ok(supabase.from("kids_partidas_salvas").upsert(linha, { onConflict: "crianca_id" }))),
    atualizarPartida: (criancaId, mudanca) => tentar(() => ok(supabase.from("kids_partidas_salvas").update(mudanca).eq("crianca_id", criancaId))),
  };
}

/** Adaptador local: appStorage (porta única de gravação do navegador). Tem sempre "o 006". */
export function remotoKidsLocal(storage) {
  const ler = (chave) => { try { const v = JSON.parse(storage.getItem(chave) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
  const gravar = (chave, lista) => storage.setItem(chave, JSON.stringify(lista));
  const inserirSeNovo = (chave, linha) => { const l = ler(chave); if (!l.some((x) => x.id === linha.id)) gravar(chave, [...l, linha]); };
  const porNome = (a, b) => String(a.nome).localeCompare(String(b.nome));
  const atualizar = (chave, campo, valor, mudanca, condicao = () => true) => {
    let n = 0;
    gravar(chave, ler(chave).map((x) => { if (x[campo] !== valor || !condicao(x)) return x; n += 1; return { ...x, ...mudanca }; }));
    return n;
  };
  return {
    async tem006() { return true; },
    async tem007() { return true; },
    async tem009() { return true; },
    // sem a chave (nunca recebeu uma lista): null, e o repositório usa a de demonstração
    async listarLugares() {
      if (storage.getItem(CHAVES_LOCAIS.lugares) === null) return null;
      return ler(CHAVES_LOCAIS.lugares).filter((l) => l && l.ativo !== false).sort((a, b) => Number(a.ordem) - Number(b.ordem));
    },
    async aposentarLugares() {
      const ids = [];
      gravar(CHAVES_LOCAIS.lugares, ler(CHAVES_LOCAIS.lugares).map((l) => { if (l.ativo === false) return l; ids.push(l.id); return { ...l, ativo: false }; }));
      return ids;
    },
    async reativarLugares(ids) { gravar(CHAVES_LOCAIS.lugares, ler(CHAVES_LOCAIS.lugares).map((l) => (ids.includes(l.id) ? { ...l, ativo: true } : l))); },
    async inserirLugares(linhas) { gravar(CHAVES_LOCAIS.lugares, [...ler(CHAVES_LOCAIS.lugares), ...linhas]); },
    async lerPosicao(criancaId) { return ler(CHAVES_LOCAIS.praticantes).find((p) => p.id === criancaId)?.bau_pos ?? 0; },
    async gravarPosicao(criancaId, posicao) { atualizar(CHAVES_LOCAIS.praticantes, "id", criancaId, { bau_pos: posicao }); },
    async listarPraticantes() { return ler(CHAVES_LOCAIS.praticantes).sort(porNome); },
    async inserirPraticante(linha) { inserirSeNovo(CHAVES_LOCAIS.praticantes, linha); },
    async atualizarPraticante(id, mudanca) { atualizar(CHAVES_LOCAIS.praticantes, "id", id, mudanca); },
    // as MESMAS recusas das funções do 007 (supabase/migrations/007_kids_arquivar_excluir.sql)
    async excluirCrianca(id) {
      if (!ler(CHAVES_LOCAIS.praticantes).some((p) => p.id === id && p.arquivado === true)) throw recusado("a criança não existe ou não está arquivada");
      gravar(CHAVES_LOCAIS.sessoes, ler(CHAVES_LOCAIS.sessoes).filter((s) => s.praticante_id !== id));
      gravar(CHAVES_LOCAIS.filas, ler(CHAVES_LOCAIS.filas).filter((f) => f.crianca_id !== id));
      gravar(CHAVES_LOCAIS.partidas, ler(CHAVES_LOCAIS.partidas).filter((p) => p.crianca_id !== id));
      gravar(CHAVES_LOCAIS.praticantes, ler(CHAVES_LOCAIS.praticantes).filter((p) => p.id !== id));
    },
    async excluirExercicio(id) {
      const ex = ler(CHAVES_LOCAIS.exercicios).find((e) => e.id === id && e.aposentado === true);
      if (!ex) throw recusado("o exercício não existe ou não está aposentado");
      // também DENTRO dos blocos (o mesmo que a função do 008 confere no banco)
      if (ler(CHAVES_LOCAIS.treinos).some((t) => !t.arquivado && treinoUsaExercicio(t.itens, ex))) throw recusado("o exercício está num treino que não foi excluído");
      gravar(CHAVES_LOCAIS.exercicios, ler(CHAVES_LOCAIS.exercicios).filter((e) => e.id !== id));
    },
    async listarExercicios() { return ler(CHAVES_LOCAIS.exercicios).sort(porNome); },
    async inserirExercicio(linha) {
      const l = ler(CHAVES_LOCAIS.exercicios);
      if (l.some((x) => x.id === linha.id || chaveDoNome(x.nome) === chaveDoNome(linha.nome))) throw erroDe({ code: "23505" });
      gravar(CHAVES_LOCAIS.exercicios, [...l, linha]);
    },
    async atualizarExercicio(id, mudanca) { atualizar(CHAVES_LOCAIS.exercicios, "id", id, mudanca); },
    async listarTreinos() { return ler(CHAVES_LOCAIS.treinos).sort(porNome); },
    async gravarTreino(linha) {
      const antes = ler(CHAVES_LOCAIS.treinos).find((t) => t.id === linha.id);
      gravar(CHAVES_LOCAIS.treinos, [...ler(CHAVES_LOCAIS.treinos).filter((t) => t.id !== linha.id), { ...(antes || {}), ...linha }]);
    },
    async atualizarTreino(id, mudanca) { atualizar(CHAVES_LOCAIS.treinos, "id", id, mudanca); },
    async listarFilas() { return ler(CHAVES_LOCAIS.filas); },
    async inserirFila(linha) {
      const l = ler(CHAVES_LOCAIS.filas);
      if (l.some((x) => x.crianca_id === linha.crianca_id)) throw erroDe({ code: "23505" });
      gravar(CHAVES_LOCAIS.filas, [...l, linha]);
    },
    async atualizarFila(criancaId, versaoLida, mudanca) { return atualizar(CHAVES_LOCAIS.filas, "crianca_id", criancaId, mudanca, (x) => x.versao === versaoLida); },
    async listarSessoes(praticanteId) { const l = ler(CHAVES_LOCAIS.sessoes); return praticanteId ? l.filter((s) => s.praticante_id === praticanteId) : l; },
    async inserirSessao(linha) { inserirSeNovo(CHAVES_LOCAIS.sessoes, linha); },
    async lerPartida(criancaId) { return ler(CHAVES_LOCAIS.partidas).find((p) => p.crianca_id === criancaId) ?? null; },
    async gravarPartida(linha) { gravar(CHAVES_LOCAIS.partidas, [...ler(CHAVES_LOCAIS.partidas).filter((p) => p.crianca_id !== linha.crianca_id), linha]); },
    async atualizarPartida(criancaId, mudanca) { atualizar(CHAVES_LOCAIS.partidas, "crianca_id", criancaId, mudanca); },
  };
}

const SEM_006 = ["resultado", "fila_item_id"];
/** A linha da sessão como o banco SEM o 006 aceita (sem as colunas novas). */
export function linhaSem006(linha) {
  const copia = { ...linha };
  for (const c of SEM_006) delete copia[c];
  return copia;
}

/** Repositório do jogo e da administração sobre um dos adaptadores. */
export function criarRepositorioKids(remoto) {
  let tem006 = null;
  async function estado006({ recarregar = false } = {}) {
    if (tem006 === null || recarregar) tem006 = await remoto.tem006();
    return tem006;
  }
  async function exige006() { if (!(await estado006())) throw falta006(); }
  let tem007 = null;
  async function estado007({ recarregar = false } = {}) {
    if (tem007 === null || recarregar) tem007 = (await estado006({ recarregar })) && (await remoto.tem007());
    return tem007;
  }
  async function exige007() { if (!(await estado007())) throw falta007(); }
  let tem009 = null;
  async function estado009({ recarregar = false } = {}) {
    if (tem009 === null || recarregar) tem009 = (await estado007({ recarregar })) && (await remoto.tem009());
    return tem009;
  }
  async function exige009() { if (!(await estado009())) throw falta009(); }

  // Trava por id de sessão E resultado: quem chega junto (duplo clique) recebe a MESMA gravação; depois de salva, a
  // mesma sessão com o mesmo resultado não grava de novo. Uma sessão gravada como abandonada não bloqueia a gravação
  // posterior de outro resultado (achado do revisor 1, 22/12/2026). Falhou: a trava sai, para "Tentar de novo" funcionar.
  const gravando = new Map();
  const salvas = new Set();
  function gravarUmaVez(linha) {
    const chave = `${linha.id}|${linha.resultado ?? ""}`;
    if (salvas.has(chave)) return Promise.resolve({ ok: true, jaSalva: true });
    if (gravando.has(chave)) return gravando.get(chave);
    const promessa = remoto.inserirSessao(linha).then(
      () => { salvas.add(chave); gravando.delete(chave); return { ok: true }; },
      (e) => { gravando.delete(chave); throw e; },
    );
    gravando.set(chave, promessa);
    return promessa;
  }

  // Partida salva: as gravações de uma criança vão em ordem (a automática e o "Continuar mais tarde" não se atropelam,
  // e o "descartar" nunca chega antes de uma gravação que saiu antes dele).
  const filaDaPartida = new Map();
  function emOrdem(criancaId, fn) {
    const anterior = filaDaPartida.get(criancaId) || Promise.resolve();
    const proxima = anterior.catch(() => {}).then(fn);
    filaDaPartida.set(criancaId, proxima);
    return proxima;
  }

  const listarExercicios = async () => {
    await exige006();
    return (await remoto.listarExercicios()).map((e) => ({ id: e.id, nome: e.nome, medida: e.medida, aposentado: Boolean(e.aposentado) }));
  };
  const listarFilas = async () => {
    await exige006();
    return (await remoto.listarFilas()).map((f) => ({ crianca_id: f.crianca_id, itens: Array.isArray(f.itens) ? f.itens : [], versao: Number(f.versao) || 1 }));
  };
  const listarSessoes = (praticanteId) => remoto.listarSessoes(praticanteId);

  /** Os treinos NÃO arquivados que usam o exercício (pelo id ou pelo nome; no item plano, no antigo e dentro dos blocos). */
  async function treinosQueUsam(id) {
    const ex = (await listarExercicios()).find((e) => e.id === id);
    if (!ex) return [];
    return (await remoto.listarTreinos()).filter((t) => !t.arquivado && treinoUsaExercicio(t.itens, ex)).map((t) => String(t.nome));
  }
  const listarPraticantes = async () => (await remoto.listarPraticantes()).map((p) => ({ ...p, arquivado: p.arquivado === true }));

  /**
   * Concluiu o treino: a posição da criança na lista dos baús vai para (posição usada + baús). Grava só para a frente
   * (uma conclusão antiga que chega depois não volta a posição; gravar de novo a mesma não anda outra vez). Falhou: o
   * registro da conclusão já está gravado; devolve o aviso (não lança).
   */
  async function avancarBaus(sessao) {
    const nova = posicaoDepoisDoTreino(sessao);
    if (nova === null) return null;
    try {
      if (!(await estado009())) return null;
      const id = sessao.praticante.id;
      if (nova > posicaoLida(await remoto.lerPosicao(id))) await remoto.gravarPosicao(id, nova);
      return null;
    } catch (e) {
      return `O treino foi registrado, mas não consegui guardar a posição dos baús (${String(e?.message || e).replace(/\.$/, "")}). Na próxima vez, os baús podem repetir.`;
    }
  }
  const lugarLido = (l) => ({ id: String(l.id), lugar: String(l.lugar), charada: String(l.charada), senha: String(l.senha), ordem: Number(l.ordem) || 0 });
  /** A lista dos baús: { lugares (ativos, na ordem), demo }. Sem o 009 ou (modo local) sem lista: a de demonstração. */
  async function lugaresDosBaus() {
    const demo = () => ({ lugares: LUGARES_DEMONSTRACAO.map((l, i) => ({ ...l, ordem: i + 1 })), demo: true });
    if (!(await estado009())) return demo();
    const linhas = await remoto.listarLugares();
    if (linhas === null) return demo();
    return { lugares: (Array.isArray(linhas) ? linhas : []).map(lugarLido).sort((a, b) => a.ordem - b.ordem), demo: false };
  }

  return {
    estado006,
    estado007,
    estado009,
    // ---- lugares dos baús (009)
    lugaresDosBaus,
    async listarLugares() { return (await lugaresDosBaus()).lugares; },
    /**
     * «Trocar a lista»: embaralha UMA vez (gerador criptográfico) e grava com ordem 1..M; a lista antiga fica
     * aposentada (ativo = false, nunca apagada). As posições das crianças ficam como estão. Se a nova não gravar, a
     * antiga volta a valer. Devolve { importados, aposentados }.
     */
    async importarLugares(linhas, cripto = globalThis.crypto) {
      await exige009();
      const lista = Array.isArray(linhas) ? linhas : [];
      if (!lista.length) throw erroTipado("Cole pelo menos 1 lugar.", "invalido");
      for (const [i, l] of lista.entries()) { const e = erroDoLugar(l); if (e) throw erroTipado(`Lugar ${i + 1}: ${e}`, "invalido"); }
      const novas = embaralharLugares(lista, cripto).map((l, i) => ({ id: cripto.randomUUID(), lugar: String(l.lugar).trim(), charada: String(l.charada).trim(), senha: String(l.senha).trim(), ordem: i + 1, ativo: true }));
      const antigas = await remoto.aposentarLugares();
      try { await remoto.inserirLugares(novas); }
      catch (e) { if (antigas.length) { try { await remoto.reativarLugares(antigas); } catch { /* fica sem lista: o jogo pede para cadastrar */ } } throw e; }
      return { importados: novas.length, aposentados: antigas.length };
    },
    /** Onde a criança está na lista dos baús (0 sem o 009). */
    async lerPosicao(criancaId) { return (await estado009()) ? posicaoLida(await remoto.lerPosicao(criancaId)) : 0; },
    async gravarPosicao(criancaId, posicao) { await exige009(); await remoto.gravarPosicao(criancaId, posicaoLida(posicao)); },
    listarPraticantes,
    async criarPraticante({ id, nome, personagem }) {
      const linha = { id, nome: validarNomePraticante(nome), personagem, temporada: TEMPORADA };
      await remoto.inserirPraticante(linha);
      return linha;
    },
    // ---- arquivar e excluir de vez (007)
    /**
     * Item 5 (M-20261231-01, decisão D4): antes de arquivar, confere no banco se a criança tem partida salva (a de
     * "Continuar mais tarde" e a gravação automática de uma partida em andamento, neste ou em outro aparelho). Tem:
     * recusa com o nome. Não deu para conferir (sem a 006, sem internet): recusa dizendo isso. Só leituras que já existem.
     */
    async arquivarCrianca(id, nome = "") {
      const quem = String(nome || "").trim() || "esta criança";
      const naoConferiu = (motivo, tipo) => erroTipado(`Não deu para conferir se há uma partida salva de ${quem} (${motivo}). Nada foi arquivado. Tente de novo.`, tipo);
      let com006;
      try { com006 = await estado006(); } catch (e) { throw naoConferiu("sem resposta do banco", e?.tipo || "rede"); }
      if (!com006) throw naoConferiu("falta a atualização 006 do banco", "falta006");
      await exige007();
      let partida;
      try { partida = await remoto.lerPartida(id); } catch (e) { throw naoConferiu(e?.tipo === "sessao" ? "a sessão da equipe caiu" : "sem internet ou sem resposta do banco", e?.tipo || "rede"); }
      if (partida?.estado) throw erroTipado(`Há uma partida salva de ${quem}. Termine ou encerre essa partida antes de arquivar.`, "recusado");
      await remoto.atualizarPraticante(id, { arquivado: true });
    },
    async desarquivarCrianca(id) { await exige007(); await remoto.atualizarPraticante(id, { arquivado: false }); },
    /** O que "Excluir de vez" apaga, para a tela mostrar antes: sessões, itens ainda na fila e se há partida salva. */
    async contagemDe(id) {
      const sessoes = await listarSessoes(id);
      if (!(await estado006())) return { sessoes: sessoes.length, itensNaFila: 0, partidaSalva: false };
      const fila = (await listarFilas()).find((f) => f.crianca_id === id);
      const partida = await remoto.lerPartida(id);
      return { sessoes: sessoes.length, itensNaFila: fila ? pendentes(fila, sessoes) : 0, partidaSalva: Boolean(partida?.estado) };
    },
    /** Só a criança ARQUIVADA (a regra está na função do banco e no adaptador local). Apaga histórico, fila e partida. */
    async excluirCrianca(id) { await exige007(); await remoto.excluirCrianca(id); },

    // ---- exercícios Kids
    listarExercicios,
    treinosQueUsam,
    async criarExercicio({ id, nome, medida }) {
      const limpo = String(nome ?? "").replace(/\s+/g, " ").trim();
      if (!limpo) throw erroTipado("Escreva o nome do exercício.", "invalido");
      if (limpo.length > 40) throw erroTipado("Nome do exercício muito longo (até 40 letras).", "invalido");
      if (!MEDIDAS.includes(medida)) throw erroTipado("Escolha como se mede: repetições ou segundos.", "invalido");
      const existentes = await listarExercicios();
      if (existentes.some((e) => chaveDoNome(e.nome) === chaveDoNome(limpo))) throw erroTipado(`Já existe um exercício chamado "${limpo}".`, "repetido");
      const linha = { id, nome: limpo, medida, aposentado: false };
      try { await remoto.inserirExercicio(linha); }
      catch (e) { if (e?.tipo === "repetido") throw erroTipado(`Já existe um exercício chamado "${limpo}".`, "repetido"); throw e; }
      return linha;
    },
    async aposentarExercicio(id) { await exige006(); await remoto.atualizarExercicio(id, { aposentado: true }); },
    async reativarExercicio(id) { await exige006(); await remoto.atualizarExercicio(id, { aposentado: false }); },
    /** "Excluir de vez": só aposentado e fora de treino ativo (diz quais). Os treinos antigos guardam nome e medida. */
    async excluirExercicio(id) {
      await exige007();
      const ex = (await listarExercicios()).find((e) => e.id === id);
      if (!ex) throw recusado("esse exercício não existe mais (recarregue a lista)");
      if (!ex.aposentado) throw recusado("só dá para excluir de vez um exercício aposentado");
      const usam = await treinosQueUsam(id);
      if (usam.length) throw erroTipado(`Não dá para excluir de vez: ${ex.nome} está ${usam.length === 1 ? "no treino" : "nos treinos"} ${usam.join(", ")}. Exclua ${usam.length === 1 ? "esse treino" : "esses treinos"} ou tire o exercício ${usam.length === 1 ? "dele" : "deles"} antes.`, "em-uso");
      await remoto.excluirExercicio(id);
    },

    // ---- treinos Kids
    async listarTreinos() {
      const com006 = await estado006();
      const exercicios = com006 ? await listarExercicios() : [];
      return (await remoto.listarTreinos()).map((t) => ({ id: t.id, nome: t.nome, nevoa: t.nevoa, arquivado: Boolean(t.arquivado), itens: itensLidos(t.itens, exercicios), biomas: biomasLidos(t.biomas) }));
    },
    /** Grava só BLOCOS (item plano ou antigo vira bloco de 1 exercício e 1 série); recusa o que não cabe nos limites. */
    async salvarTreino(treino) {
      const erro = erroDosBlocos(treino?.itens);
      if (!treino || erro) throw erroTipado(erro || "O treino precisa de pelo menos 1 bloco.", "invalido");
      const com006 = await estado006();
      const itens = itensLidos(treino.itens, com006 ? await listarExercicios() : []);
      const nome = String(treino.nome || "").trim();
      if (!nome) throw erroTipado("Dê um nome ao treino.", "invalido");
      const linha = { id: treino.id, nome: nome.slice(0, 60), itens, nevoa: treino.nevoa };
      if (com006) linha.arquivado = Boolean(treino.arquivado);
      // os mapas do treino (009): sem a coluna, não vão (o treino usa os 4)
      if (await estado009()) {
        const erroMapas = erroDosBiomas(treino.biomas, itens.length);
        if (erroMapas) throw erroTipado(erroMapas, "invalido");
        linha.biomas = biomasLidos(treino.biomas);
      }
      await remoto.gravarTreino(linha);
      return { ...linha, arquivado: Boolean(linha.arquivado), biomas: biomasLidos(linha.biomas) };
    },
    /** "Excluir" = arquivar; recusado se o treino estiver em alguma fila pendente (diz em qual criança). */
    async arquivarTreino(id) {
      await exige006();
      const [filas, sessoes, criancas] = await Promise.all([listarFilas(), listarSessoes(), remoto.listarPraticantes()]);
      const nomes = filasComTreinoPendente(id, filas, sessoes, criancas);
      if (nomes.length) throw erroTipado(`Não dá para excluir: está na fila de ${nomes.join(", ")}. Tire da fila antes.`, "em-fila");
      await remoto.atualizarTreino(id, { arquivado: true });
    },

    // ---- filas
    listarFilas,
    /**
     * Grava a fila da criança. versao null = a fila ainda não existe (cria com versão 1); senão grava só se a versão
     * no banco ainda for a lida (e sobe). Mudou no meio: { tipo: "conflito" } (recarregue e avise).
     */
    async gravarFila({ crianca_id, itens, versao }) {
      await exige006();
      const limpos = (Array.isArray(itens) ? itens : []).map((i) => ({ id: String(i.id), treino_id: String(i.treino_id) }));
      const conflito = () => erroTipado("A fila mudou em outro aparelho. Recarreguei a fila: confira e tente de novo.", "conflito");
      const agora = new Date().toISOString();
      if (versao === null || versao === undefined) {
        try { await remoto.inserirFila({ crianca_id, itens: limpos, versao: 1, atualizado_em: agora }); }
        catch (e) { if (e?.tipo === "repetido") throw conflito(); throw e; }
        return { crianca_id, itens: limpos, versao: 1 };
      }
      const mudou = await remoto.atualizarFila(crianca_id, versao, { itens: limpos, versao: versao + 1, atualizado_em: agora });
      if (!mudou) throw conflito();
      return { crianca_id, itens: limpos, versao: versao + 1 };
    },

    // ---- sessões
    listarSessoes,
    async resumoDe(praticanteId) { return resumoDasSessoes(await listarSessoes(praticanteId)); },
    async salvarSessao(sessao) {
      let linha;
      try { linha = registroDaSessao(sessao); } catch (e) { throw e; }
      let r;
      if (!(await estado006())) r = await gravarUmaVez(linhaSem006(linha));
      else {
        // 006 aplicado pela metade (kids_filas já existe, as colunas de kids_sessoes ainda não): grava sem elas, para a
        // conclusão não se perder nem prender a criança na tela (a fila só anda quando a coluna existir)
        try { r = await gravarUmaVez(linha); }
        catch (e) { if (e?.tipo === "falta006") r = await gravarUmaVez(linhaSem006(linha)); else throw e; }
      }
      // só DEPOIS do registro gravado: a posição dos baús anda (falhar aqui não desfaz nem impede a conclusão)
      const avisoBaus = await avancarBaus(sessao);
      return avisoBaus ? { ...r, avisoBaus } : r;
    },
    /** Encerrar partida / Começar nova: grava a sessão como 'abandonada' (nada antes do OK do dado; nada sem o 006). */
    async abandonarSessao(sessao, agora) {
      const linha = registroDoAbandono(sessao, agora);
      if (!linha || !(await estado006())) return { ok: true, nadaAGravar: true };
      return gravarUmaVez(linha);
    },

    // ---- partida salva (uma por criança)
    async lerPartida(criancaId) {
      await exige006();
      const linha = await remoto.lerPartida(criancaId);
      if (!linha || !linha.estado) return null;
      const sessao = partidaDoJson(linha.estado);
      if (!sessao) return null;
      // a sessão desta partida já tem linha (abandonada ou concluída: o "descartar" falhou depois do abandono, ou outro
      // aparelho encerrou): ela não volta; a linha da partida fica como está e a próxima gravação a troca
      if ((await listarSessoes(criancaId)).some((r) => r.id === sessao.id)) return null;
      return { sessao, filaItemId: typeof linha.fila_item_id === "string" ? linha.fila_item_id : sessao.filaItemId, atualizadoEm: linha.atualizado_em ?? null };
    },
    async salvarPartida(sessao, agora) {
      await exige006();
      const linha = { crianca_id: sessao.praticante.id, estado: partidaParaJson(sessao, agora), fila_item_id: sessao.filaItemId ?? null, versao: PARTIDA_VERSAO, atualizado_em: new Date(agora).toISOString() };
      return emOrdem(linha.crianca_id, () => remoto.gravarPartida(linha));
    },
    async descartarPartida(criancaId) {
      await exige006();
      return emOrdem(criancaId, () => remoto.atualizarPartida(criancaId, { estado: null, atualizado_em: new Date().toISOString() }));
    },
  };
}
