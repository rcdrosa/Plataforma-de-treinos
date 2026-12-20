// Jogo Kids: onde ficam as crianças, os treinos e as sessões.
//   - com a nuvem: tabelas kids_praticantes, kids_treinos e kids_sessoes do Supabase (supabase/migrations/005_kids.sql),
//     com a sessão da equipe e só a chave publicável;
//   - no modo local: appStorage, chaves terra-kids-praticantes-v1, terra-kids-treinos-v1, terra-kids-sessoes-v1.
// Gravar sessão é idempotente: o id da sessão é a chave; o banco ignora um id repetido (ignoreDuplicates).
import { TEMPORADA } from "./config/temporada-1.mjs";
import { registroDaSessao, resumoDasSessoes } from "./registro-sessao.mjs";

export const CHAVES_LOCAIS = Object.freeze({ praticantes: "terra-kids-praticantes-v1", treinos: "terra-kids-treinos-v1", sessoes: "terra-kids-sessoes-v1" });

/** LGPD: só nome ou apelido (letras, espaço, hífen, apóstrofo; até 30). Devolve o nome limpo ou lança erro. */
export function validarNomePraticante(nome) {
  const limpo = String(nome ?? "").replace(/\s+/g, " ").trim();
  if (!limpo) throw new Error("Escreva o nome ou apelido.");
  if (limpo.length > 30) throw new Error("Nome muito longo: use só o nome ou um apelido (até 30 letras).");
  if (!/^[\p{L}][\p{L}' -]*$/u.test(limpo)) throw new Error("Use só o nome ou apelido, sem números, e-mail ou documento.");
  return limpo;
}

function erroDe(error) {
  const msg = String(error?.message || error || "");
  const status = Number(error?.status) || 0;
  if (status === 401 || status === 403 || /JWT|token|not authenticated|permission denied|row-level security/i.test(msg) || error?.code === "PGRST301" || error?.code === "42501") {
    return Object.assign(new Error("A sessão da equipe caiu. Entre de novo para salvar."), { tipo: "sessao" });
  }
  return Object.assign(new Error(`Não consegui falar com a nuvem: ${msg.slice(0, 160)}`), { tipo: "rede" });
}

/** Adaptador do supabase-js (o mesmo cliente do site, com a sessão da equipe). */
export function remotoKidsSupabase(supabase) {
  const ok = async (promessa) => { const { data, error } = await promessa; if (error) throw erroDe(error); return data; };
  const tentar = async (fn) => { try { return await fn(); } catch (e) { throw e?.tipo ? e : erroDe(e); } };
  return {
    listarPraticantes: () => tentar(() => ok(supabase.from("kids_praticantes").select("id,nome,personagem,temporada,criado_em").order("nome"))),
    inserirPraticante: (linha) => tentar(() => ok(supabase.from("kids_praticantes").upsert(linha, { onConflict: "id", ignoreDuplicates: true }))),
    listarTreinos: () => tentar(() => ok(supabase.from("kids_treinos").select("id,nome,itens,nevoa,criado_em").order("nome"))),
    gravarTreino: (linha) => tentar(() => ok(supabase.from("kids_treinos").upsert(linha, { onConflict: "id" }))),
    listarSessoes: (praticanteId) => tentar(() => ok(supabase.from("kids_sessoes").select("id,praticante_id,tempo_ativo_s,baus_abertos,monstros_derrotados,monstros_total,figurinha").eq("praticante_id", praticanteId))),
    inserirSessao: (linha) => tentar(() => ok(supabase.from("kids_sessoes").upsert(linha, { onConflict: "id", ignoreDuplicates: true }))),
  };
}

/** Adaptador local: appStorage (porta única de gravação do navegador). */
export function remotoKidsLocal(storage) {
  const ler = (chave) => { try { const v = JSON.parse(storage.getItem(chave) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
  const gravar = (chave, lista) => storage.setItem(chave, JSON.stringify(lista));
  const inserirSeNovo = (chave, linha) => { const l = ler(chave); if (!l.some((x) => x.id === linha.id)) gravar(chave, [...l, linha]); };
  return {
    async listarPraticantes() { return ler(CHAVES_LOCAIS.praticantes).sort((a, b) => a.nome.localeCompare(b.nome)); },
    async inserirPraticante(linha) { inserirSeNovo(CHAVES_LOCAIS.praticantes, linha); },
    async listarTreinos() { return ler(CHAVES_LOCAIS.treinos).sort((a, b) => a.nome.localeCompare(b.nome)); },
    async gravarTreino(linha) { gravar(CHAVES_LOCAIS.treinos, [...ler(CHAVES_LOCAIS.treinos).filter((t) => t.id !== linha.id), linha]); },
    async listarSessoes(praticanteId) { return ler(CHAVES_LOCAIS.sessoes).filter((s) => s.praticante_id === praticanteId); },
    async inserirSessao(linha) { inserirSeNovo(CHAVES_LOCAIS.sessoes, linha); },
  };
}

/** Repositório do jogo sobre um dos adaptadores. */
export function criarRepositorioKids(remoto) {
  // Trava por id de sessão: quem chega junto (duplo clique) recebe a MESMA gravação; depois de salva, não grava de novo.
  // Falhou: a trava sai, para "Tentar de novo" funcionar.
  const gravando = new Map();
  const salvas = new Set();
  return {
    listarPraticantes: () => remoto.listarPraticantes(),
    async criarPraticante({ id, nome, personagem }) {
      const linha = { id, nome: validarNomePraticante(nome), personagem, temporada: TEMPORADA };
      await remoto.inserirPraticante(linha);
      return linha;
    },
    listarTreinos: () => remoto.listarTreinos(),
    async salvarTreino(treino) {
      if (!treino || !Array.isArray(treino.itens) || !treino.itens.length) throw new Error("O treino precisa de pelo menos 1 exercício.");
      const nome = String(treino.nome || "").trim();
      if (!nome) throw new Error("Dê um nome ao treino.");
      const linha = { id: treino.id, nome: nome.slice(0, 60), itens: treino.itens, nevoa: treino.nevoa };
      await remoto.gravarTreino(linha);
      return linha;
    },
    async resumoDe(praticanteId) { return resumoDasSessoes(await remoto.listarSessoes(praticanteId)); },
    salvarSessao(sessao) {
      let linha;
      try { linha = registroDaSessao(sessao); } catch (e) { return Promise.reject(e); }
      if (salvas.has(linha.id)) return Promise.resolve({ ok: true, jaSalva: true });
      if (gravando.has(linha.id)) return gravando.get(linha.id);
      const promessa = remoto.inserirSessao(linha).then(
        () => { salvas.add(linha.id); gravando.delete(linha.id); return { ok: true }; },
        (e) => { gravando.delete(linha.id); throw e; },
      );
      gravando.set(linha.id, promessa);
      return promessa;
    },
  };
}
