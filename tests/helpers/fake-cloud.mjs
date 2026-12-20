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
 */
export function fakeSupabaseKids({ autenticado = true } = {}) {
  const state = { autenticado, offline: false, tabelas: { kids_praticantes: new Map(), kids_treinos: new Map(), kids_sessoes: new Map() }, objetos: new Map(), chamadas: [] };
  const erroDeAcesso = () => {
    if (state.offline) return { message: "TypeError: Failed to fetch" };
    if (!state.autenticado) return { message: "JWT expired", code: "PGRST301", status: 401 };
    return null;
  };
  const resposta = (dados, extra = {}) => Promise.resolve({ data: dados, error: null, ...extra });
  function consulta(tabela) {
    const filtros = []; let ordem = null;
    const executar = () => {
      state.chamadas.push(`select:${tabela}`);
      const erro = erroDeAcesso(); if (erro) return Promise.resolve({ data: null, error: erro });
      let linhas = [...state.tabelas[tabela].values()].map(clone);
      for (const [c, v] of filtros) linhas = linhas.filter((l) => l[c] === v);
      if (ordem) linhas.sort((a, b) => String(a[ordem]).localeCompare(String(b[ordem])));
      return resposta(linhas);
    };
    const q = {
      eq(c, v) { filtros.push([c, v]); return q; },
      order(c) { ordem = c; return q; },
      limit() { return q; },
      then(ok, falha) { return executar().then(ok, falha); },
    };
    return q;
  }
  const from = (tabela) => {
    if (!state.tabelas[tabela]) throw new Error(`tabela desconhecida: ${tabela}`);
    return {
      select() { return consulta(tabela); },
      upsert(linhas, opcoes = {}) {
        state.chamadas.push(`upsert:${tabela}:${(Array.isArray(linhas) ? linhas : [linhas]).map((l) => l.id).join(",")}:${opcoes.onConflict || ""}:${opcoes.ignoreDuplicates ? "ignora" : "sobrescreve"}`);
        const erro = erroDeAcesso(); if (erro) return Promise.resolve({ data: null, error: erro });
        for (const l of Array.isArray(linhas) ? linhas : [linhas]) {
          if (!l.id) return Promise.resolve({ data: null, error: { message: "null value in column id" } });
          if (state.tabelas[tabela].has(l.id) && opcoes.ignoreDuplicates) continue;
          state.tabelas[tabela].set(l.id, clone(l));
        }
        return resposta(null);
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
  const gravacoes = (tabela) => state.chamadas.filter((c) => c.startsWith(`upsert:${tabela}:`));
  return { state, supabase: { from, storage }, gravacoes };
}

