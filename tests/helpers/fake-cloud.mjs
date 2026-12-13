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

