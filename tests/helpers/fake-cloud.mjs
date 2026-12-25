// Supabase FALSO em memória e localStorage em memória, para os testes da nuvem (sem rede).
// Segue as regras do banco real: versão otimista nos documentos, histórico com updated_at e
// remoção só por deleted_at (nada é apagado de verdade).
export const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

export function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() { return data.size; },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
    dump: () => Object.fromEntries(data),
  };
}

/** Supabase falso: mesmas regras do banco real (versão otimista, histórico com updated_at, nada é apagado). */
export function fakeCloud({ docs = {}, history = [] } = {}) {
  let clock = 0;
  const tick = () => new Date(Date.UTC(2026, 0, 1, 0, 0, clock++)).toISOString();
  const state = {
    docs: new Map(Object.entries(docs).map(([key, value]) => [key, { key, value: clone(value), version: 1 }])),
    history: new Map(history.map((row) => [row.id, { ...clone(row), deleted_at: row.deleted_at ?? null, updated_at: tick() }])),
    images: new Map(),
    calls: [],
    offline: false,
  };
  const call = (name, detail) => {
    state.calls.push(detail === undefined ? name : `${name}:${detail}`);
    if (state.offline) throw Object.assign(new Error("TypeError: Failed to fetch"), { offline: true });
  };
  const writes = () => state.calls.filter((item) => /^(insert|update|upsert|softDelete|upload)/.test(item));
  const remote = {
    async listDocuments() { call("listDocuments"); return [...state.docs.values()].map(clone); },
    async listVersions() { call("listVersions"); return [...state.docs.values()].map(({ key, version }) => ({ key, version })); },
    async getDocument(key) { call("getDocument", key); return clone(state.docs.get(key) ?? null); },
    async insertDocument(key, value) {
      call("insert", key);
      if (state.docs.has(key)) return { conflict: true };
      state.docs.set(key, { key, value: clone(value), version: 1 });
      return { version: 1 };
    },
    async updateDocument(key, value, version) {
      call("update", key);
      const doc = state.docs.get(key);
      if (!doc || doc.version !== version) return { conflict: true };
      doc.value = clone(value); doc.version += 1;
      return { version: doc.version };
    },
    async listHistory({ since }) {
      call("listHistory");
      return [...state.history.values()].filter((row) => !since || row.updated_at >= since).map(clone);
    },
    async upsertHistory(rows) {
      call("upsert", rows.map((row) => row.id).join(","));
      for (const row of rows) state.history.set(row.id, { ...clone(row), updated_at: tick() });
    },
    async softDeleteHistory(ids) {
      call("softDelete", ids.join(","));
      for (const id of ids) { const row = state.history.get(id); if (row) Object.assign(row, { deleted_at: tick(), updated_at: tick() }); }
    },
    async uploadImage(path, base64) { call("upload", path); state.images.set(path, base64); },
    async downloadImage(path) { call("download", path); return Uint8Array.from(Buffer.from(state.images.get(path) || "", "base64")); },
  };
  /** Outra máquina da equipe gravando direto na nuvem. */
  const other = {
    setDoc(key, value) { const doc = state.docs.get(key); if (doc) { doc.value = clone(value); doc.version += 1; } else state.docs.set(key, { key, value: clone(value), version: 1 }); },
    putHistory(row) { state.history.set(row.id, { ...clone(row), deleted_at: null, updated_at: tick() }); },
    deleteHistory(id) { Object.assign(state.history.get(id), { deleted_at: tick(), updated_at: tick() }); },
  };
  return { state, remote, other, writes };
}

/**
 * Supabase FALSO do Jogo Kids, com a mesma cara do cliente supabase-js (from().select/eq/order/upsert e storage), em
 * memória e sem rede. Regras do banco real (supabase/migrations/005_kids.sql): só quem está logado (equipe) lê e
 * grava; upsert com ignoreDuplicates não sobrescreve um id que já existe; não há DELETE.
 * Planeta Terrinha (006_kids_admin.sql): kids_exercicios (nome único sem diferenciar maiúscula/espaço), kids_filas e
 * kids_partidas_salvas (chave crianca_id), insert (recusa chave repetida com 23505), update com filtros (eq) e
 * .select() devolvendo as linhas mudadas. `com006: false` = o banco de hoje: as tabelas novas não existem (PGRST205)
 * e as colunas novas (resultado, fila_item_id, arquivado) também não (PGRST204 ao gravar, 42703 ao pedir no select).
 * «Mapas por treino» e «lugares dos baús» (009_kids_mapas_baus.sql, M-20261225-02): `com009: true` = a tabela
 * kids_lugares_reais e as colunas kids_treinos.biomas e kids_praticantes.bau_pos existem. O padrão é SEM o 009 (o
 * banco de hoje: o 009 ainda não foi aplicado). `state.falharUpdate = "<tabela>"` faz o próximo update dela falhar.
 */
const TABELAS_006 = ["kids_exercicios", "kids_filas", "kids_partidas_salvas"];
const COLUNAS_009 = { kids_treinos: ["biomas"], kids_praticantes: ["bau_pos"] };
const COLUNAS_006 = ["resultado", "fila_item_id", "arquivado"];
const CHAVE_DA_TABELA = { kids_filas: "crianca_id", kids_partidas_salvas: "crianca_id" };
export function fakeSupabaseKids({ autenticado = true, com006 = true, com007 = com006, com009 = false } = {}) {
  const state = { autenticado, offline: false, com006, com007, com009, falharUpdate: null, tabelas: { kids_praticantes: new Map(), kids_treinos: new Map(), kids_sessoes: new Map(), kids_exercicios: new Map(), kids_filas: new Map(), kids_partidas_salvas: new Map(), kids_lugares_reais: new Map() }, objetos: new Map(), chamadas: [] };
  const erroDeAcesso = () => {
    if (state.offline) return { message: "TypeError: Failed to fetch" };
    if (!state.autenticado) return { message: "JWT expired", code: "PGRST301", status: 401 };
    return null;
  };
  const faltaTabela = (tabela) => ((!state.com006 && TABELAS_006.includes(tabela)) || (!state.com009 && tabela === "kids_lugares_reais") ? { code: "PGRST205", message: `Could not find the table 'public.${tabela}' in the schema cache` } : null);
  const faltaColuna = (tabela, linhas) => {
    if (!state.com009) for (const c of COLUNAS_009[tabela] || []) if (linhas.some((l) => l && Object.prototype.hasOwnProperty.call(l, c))) return { code: "PGRST204", message: `Could not find the '${c}' column of '${tabela}' in the schema cache` };
    if (!state.com007 && tabela === "kids_praticantes" && linhas.some((l) => l && Object.prototype.hasOwnProperty.call(l, "arquivado"))) return { code: "PGRST204", message: "Could not find the 'arquivado' column of 'kids_praticantes' in the schema cache" };
    if (state.com006) return null;
    for (const l of linhas) for (const c of COLUNAS_006) if (l && Object.prototype.hasOwnProperty.call(l, c)) return { code: "PGRST204", message: `Could not find the '${c}' column of '${tabela}' in the schema cache` };
    return null;
  };
  const chave = (tabela) => CHAVE_DA_TABELA[tabela] || "id";
  const nomeRepetido = (tabela, l) => tabela === "kids_exercicios" && [...state.tabelas[tabela].values()].some((x) => x.id !== l.id && String(x.nome).trim().toLowerCase() === String(l.nome).trim().toLowerCase());
  const resposta = (dados, extra = {}) => Promise.resolve({ data: dados, error: null, ...extra });
  function filtravel(executar) {
    const filtros = []; let ordem = null;
    const q = {
      eq(c, v) { filtros.push([c, v]); return q; },
      in(c, vs) { filtros.push([c, (v) => vs.includes(v)]); return q; },
      order(c) { ordem = c; return q; },
      limit() { return q; },
      select() { q.devolver = true; return q; },
      then(ok, falha) { return executar(filtros, ordem, q.devolver).then(ok, falha); },
    };
    return q;
  }
  function consulta(tabela, colunas = "*") {
    return filtravel((filtros, ordem) => {
      state.chamadas.push(`select:${tabela}`);
      const erro = erroDeAcesso() || faltaTabela(tabela); if (erro) return Promise.resolve({ data: null, error: erro });
      const pedida = !state.com006 && String(colunas).split(",").map((c) => c.trim()).find((c) => COLUNAS_006.includes(c));
      if (pedida) return Promise.resolve({ data: null, error: { code: "42703", message: `column ${tabela}.${pedida} does not exist` } });
      if (!state.com007 && tabela === "kids_praticantes" && String(colunas).split(",").map((c) => c.trim()).includes("arquivado")) return Promise.resolve({ data: null, error: { code: "42703", message: "column kids_praticantes.arquivado does not exist" } });
      const sem009 = !state.com009 && String(colunas).split(",").map((c) => c.trim()).find((c) => (COLUNAS_009[tabela] || []).includes(c));
      if (sem009) return Promise.resolve({ data: null, error: { code: "42703", message: `column ${tabela}.${sem009} does not exist` } });
      let linhas = [...state.tabelas[tabela].values()].map(clone);
      for (const [c, v] of filtros) linhas = linhas.filter((l) => (typeof v === "function" ? v(l[c]) : l[c] === v));
      if (ordem) linhas.sort((a, b) => (typeof a[ordem] === "number" && typeof b[ordem] === "number" ? a[ordem] - b[ordem] : String(a[ordem]).localeCompare(String(b[ordem]))));
      return resposta(linhas);
    });
  }
  const from = (tabela) => {
    if (!state.tabelas[tabela]) throw new Error(`tabela desconhecida: ${tabela}`);
    const k = chave(tabela);
    return {
      select(colunas) { return consulta(tabela, colunas); },
      upsert(linhas, opcoes = {}) {
        const lista = Array.isArray(linhas) ? linhas : [linhas];
        state.chamadas.push(`upsert:${tabela}:${lista.map((l) => l[k]).join(",")}:${opcoes.onConflict || ""}:${opcoes.ignoreDuplicates ? "ignora" : "sobrescreve"}`);
        const erro = erroDeAcesso() || faltaTabela(tabela) || faltaColuna(tabela, lista); if (erro) return Promise.resolve({ data: null, error: erro });
        for (const l of lista) {
          if (!l[k]) return Promise.resolve({ data: null, error: { message: `null value in column ${k}` } });
          if (state.tabelas[tabela].has(l[k]) && opcoes.ignoreDuplicates) continue;
          if (nomeRepetido(tabela, l)) return Promise.resolve({ data: null, error: { code: "23505", message: "duplicate key value violates unique constraint \"kids_exercicios_nome_unico\"" } });
          state.tabelas[tabela].set(l[k], { ...(state.tabelas[tabela].get(l[k]) || {}), ...clone(l) });
        }
        return resposta(null);
      },
      insert(linhas) {
        const lista = Array.isArray(linhas) ? linhas : [linhas];
        state.chamadas.push(`insert:${tabela}:${lista.map((l) => l[k]).join(",")}`);
        const erro = erroDeAcesso() || faltaTabela(tabela) || faltaColuna(tabela, lista); if (erro) return Promise.resolve({ data: null, error: erro });
        for (const l of lista) {
          if (state.tabelas[tabela].has(l[k]) || nomeRepetido(tabela, l)) return Promise.resolve({ data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } });
        }
        for (const l of lista) state.tabelas[tabela].set(l[k], clone(l));
        return resposta(null);
      },
      update(mudanca) {
        return filtravel((filtros, _ordem, devolver) => {
          state.chamadas.push(`update:${tabela}:${filtros.map(([c, v]) => `${c}=${v}`).join("&")}`);
          const erro = erroDeAcesso() || faltaTabela(tabela) || faltaColuna(tabela, [mudanca]); if (erro) return Promise.resolve({ data: null, error: erro });
          if (state.falharUpdate === tabela) { state.falharUpdate = null; return Promise.resolve({ data: null, error: { message: "TypeError: Failed to fetch" } }); }
          const mudadas = [];
          for (const [id, l] of state.tabelas[tabela]) {
            if (!filtros.every(([c, v]) => (typeof v === "function" ? v(l[c]) : l[c] === v))) continue;
            const nova = { ...l, ...clone(mudanca) };
            if (nomeRepetido(tabela, nova)) return Promise.resolve({ data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } });
            state.tabelas[tabela].set(id, nova);
            mudadas.push(clone(nova));
          }
          return resposta(devolver ? mudadas : null);
        });
      },
    };
  };
  const storage = {
    from(deposito) {
      return {
        async upload(caminho, corpo, opcoes = {}) {
          state.chamadas.push(`upload:${deposito}/${caminho}:${opcoes.contentType || ""}:${opcoes.upsert ? "upsert" : ""}`);
          const erro = erroDeAcesso(); if (erro) return { data: null, error: erro };
          const chave = `${deposito}/${caminho}`;
          if (state.objetos.has(chave) && !opcoes.upsert) return { data: null, error: { message: "The resource already exists" } };
          const bytes = Buffer.from(corpo instanceof Uint8Array ? corpo : await new Response(corpo).arrayBuffer());
          state.objetos.set(chave, { bytes, tipo: opcoes.contentType || "application/octet-stream" });
          return { data: { path: caminho }, error: null };
        },
        async list(pasta) {
          state.chamadas.push(`list:${deposito}/${pasta}`);
          const erro = erroDeAcesso(); if (erro) return { data: null, error: erro };
          const prefixo = `${deposito}/${pasta}/`;
          return { data: [...state.objetos.entries()].filter(([k]) => k.startsWith(prefixo)).map(([k, o]) => ({ name: k.slice(prefixo.length), id: k, metadata: { size: o.bytes.length, mimetype: o.tipo } })), error: null };
        },
        async download(caminho) {
          state.chamadas.push(`download:${deposito}/${caminho}`);
          const erro = erroDeAcesso(); if (erro) return { data: null, error: erro };
          const o = state.objetos.get(`${deposito}/${caminho}`);
          if (!o) return { data: null, error: { message: "Object not found", status: 400 } };
          return { data: new Blob([o.bytes], { type: o.tipo }), error: null };
        },
      };
    },
  };
  // 007 (supabase/migrations/007_kids_arquivar_excluir.sql): as duas funções que apagam, com as MESMAS recusas do SQL.
  // Sem o 007, a função não existe (PGRST202, como o PostgREST responde).
  const recusa = (message) => ({ data: null, error: { code: "P0001", message } });
  function emTreinoAtivo(ex) {
    return [...state.tabelas.kids_treinos.values()].some((t) => !t.arquivado && (Array.isArray(t.itens) ? t.itens : []).some((i) => i && (i.exercicio_id === ex.id || String(i.exercicio ?? "").trim().toLowerCase() === String(ex.nome).trim().toLowerCase())));
  }
  async function rpc(nome, args = {}) {
    state.chamadas.push(`rpc:${nome}:${args.p_id}`);
    const erro = erroDeAcesso(); if (erro) return { data: null, error: erro };
    if (!state.com007 || !["kids_excluir_exercicio", "kids_excluir_crianca"].includes(nome)) return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${nome}(p_id) in the schema cache` } };
    if (nome === "kids_excluir_exercicio") {
      const ex = state.tabelas.kids_exercicios.get(args.p_id);
      if (!ex || !ex.aposentado) return recusa("o exercício não existe ou não está aposentado");
      if (emTreinoAtivo(ex)) return recusa("o exercício está num treino que não foi excluído");
      state.tabelas.kids_exercicios.delete(args.p_id);
      return { data: null, error: null };
    }
    const p = state.tabelas.kids_praticantes.get(args.p_id);
    if (!p || !p.arquivado) return recusa("a criança não existe ou não está arquivada");
    for (const [id, s] of state.tabelas.kids_sessoes) if (s.praticante_id === args.p_id) state.tabelas.kids_sessoes.delete(id);
    state.tabelas.kids_filas.delete(args.p_id);
    state.tabelas.kids_partidas_salvas.delete(args.p_id);
    state.tabelas.kids_praticantes.delete(args.p_id);
    return { data: null, error: null };
  }
  const gravacoes = (tabela) => state.chamadas.filter((c) => c.startsWith(`upsert:${tabela}:`));
  return { state, supabase: { from, storage, rpc }, gravacoes };
}

