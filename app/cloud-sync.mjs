// RPG TERRA — sincronização entre o cache local (localStorage/IndexedDB) e o Supabase.
//
// Ideia central: o app continua lendo e gravando o localStorage na hora (cache síncrono).
// Este motor guarda, para cada documento, a VERSÃO e a "impressão digital" (hash) do último
// valor que ele sabe estar igual na nuvem (a "base"). Com isso ele distingue sozinho:
//   - mudou só aqui  -> envia (UPDATE ... WHERE version = base; a nuvem recusa se outra pessoa salvou antes)
//   - mudou só lá    -> baixa e grava no cache
//   - mudou nos dois -> CONFLITO: não sobrescreve a nuvem; guarda o valor local numa fila persistida
// O histórico de treinos é tratado registro a registro (uma linha por treino na tabela própria).
//
// Regras de dado (inegociáveis):
//   * nada do localStorage é apagado por este motor, exceto aplicar na máquina uma mudança
//     que veio da nuvem; e mesmo isso só depois de o valor local estar guardado em
//     rpg-terra-local-before-cloud-v1 (primeiro contato) ou na fila de conflitos;
//   * nada é apagado na nuvem: remover um registro de histórico vira deleted_at (soft delete);
//     remover uma chave do localStorage não apaga o documento da nuvem;
//   * nuvem vazia + dados locais -> não envia nada sozinho: espera o envio inicial confirmado (etapa 4).
import { BACKUP_INCLUDED_KEYS } from "./backup-contract.mjs";
import { HISTORY_KEY, toJsonbValue } from "./cloud-import.mjs";

export { HISTORY_KEY };
export const SYNC_QUEUE_KEY = "rpg-terra-sync-queue-v1";
export const SYNC_BASE_KEY = "rpg-terra-sync-base-v1";
export const LOCAL_BEFORE_CLOUD_KEY = "rpg-terra-local-before-cloud-v1";
export const SPECIAL_DEFINITIONS_KEY = "special-achievements/definitions";
export const SPECIAL_GRANTS_KEY = "special-achievements/grants";
export const SPECIAL_SYNC_KEY = "special-achievements";
/** Documentos sincronizados: exatamente os dados do usuário que o backup já inclui (menos o histórico, que tem tabela). */
export const SYNCED_DOCUMENT_KEYS = Object.freeze(BACKUP_INCLUDED_KEYS.filter((key) => key !== HISTORY_KEY));
const SYNCED_SET = new Set([...SYNCED_DOCUMENT_KEYS, HISTORY_KEY]);
export const isSyncedKey = (key) => SYNCED_SET.has(key);
const HISTORY_BATCH = 200;

// ---------- utilitários puros ----------
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** JSON com chaves ordenadas (o jsonb do Postgres reordena chaves; o hash não pode depender disso). */
export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (isObject(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

function cyrb53(text, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
export const valueHash = (value) => `j${cyrb53(stableStringify(value))}`;
/** Hash do texto guardado no localStorage: JSON compara pelo conteúdo; texto puro, pelo texto exato. */
export function documentHash(raw) {
  if (raw === null || raw === undefined) return null;
  const parsed = toJsonbValue(raw);
  return parsed.raw ? `r${cyrb53(String(raw))}` : valueHash(parsed.value);
}
/** Valor jsonb da nuvem -> texto do localStorage ({"__raw": texto} volta ao texto exato). */
export function rawFromCloudValue(value) {
  if (isObject(value) && Object.keys(value).length === 1 && typeof value.__raw === "string") return value.__raw;
  return JSON.stringify(value);
}

function civilDate(entry) {
  const date = typeof entry.date === "string" && /^\d{4}-\d{2}-\d{2}/.test(entry.date) ? entry.date.slice(0, 10) : null;
  if (date) return date;
  const time = Date.parse(entry.completedAt);
  return Number.isNaN(time) ? null : new Date(time).toISOString().slice(0, 10);
}
/** Mesmo mapeamento do envio de backup (app/cloud-import.mjs). Null se o registro não tem id/data válidos. */
export function historyRow(name, entry, nameToId) {
  const date = civilDate(entry || {});
  if (!entry?.id || !date || !entry.completedAt || Number.isNaN(Date.parse(entry.completedAt))) return null;
  const studentName = String(entry.studentName || name);
  return {
    id: String(entry.id),
    practitioner_id: entry.studentId ? String(entry.studentId) : (nameToId.get(studentName) ?? null),
    practitioner_name: studentName,
    workout_id: String(entry.workoutId ?? ""),
    workout_name: String(entry.workoutName ?? ""),
    letter: String(entry.letter ?? ""),
    completed_date: date,
    completed_at: new Date(entry.completedAt).toISOString(),
    entry,
    deleted_at: null,
  };
}
function parseHistory(raw) {
  if (raw === null) return null;
  try { const value = JSON.parse(raw); return isObject(value) ? value : null; } catch { return null; }
}
function historyIndex(history) {
  const byId = new Map();
  for (const [name, entries] of Object.entries(history || {})) {
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) if (entry && typeof entry.id === "string" && !byId.has(entry.id)) byId.set(entry.id, { name, entry, hash: valueHash(entry) });
  }
  return byId;
}
const completedTime = (entry) => { const time = Date.parse(entry?.completedAt); return Number.isNaN(time) ? 0 : time; };

function readJson(storage, key, fallback) {
  try { const raw = storage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
function writeJson(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
const emptyBase = () => ({ v: 1, docs: {}, history: {}, historySince: null, special: null, specialImages: {}, initialUploadDone: false });
const emptyQueue = () => ({ v: 1, pending: [], conflicts: [] });

export function isNetworkFailure(error) {
  if (!error) return false;
  if (error.offline === true || error.status === 0) return true;
  return /failed to fetch|fetch failed|networkerror|network request failed|load failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|offline/i.test(`${error.name || ""} ${error.message || ""}`);
}

export const SYNC_MESSAGES = Object.freeze({
  offline: "Sem internet: as alterações ficam guardadas neste computador e serão enviadas quando a conexão voltar.",
  error: "Não foi possível falar com a nuvem agora. Os dados deste computador continuam salvos aqui; uma nova tentativa é feita sozinha.",
  "initial-upload": "A nuvem ainda está vazia e nada deste computador foi enviado. Para começar, use “Enviar os dados deste computador para a nuvem” em Segurança dos Dados.",
  conflict: "Outra pessoa alterou isto. Recarregue para ver a versão mais nova.",
});
/** Texto do aviso do topo; vazio quando está tudo sincronizado e não há recado. */
export function syncStatusMessage(status) {
  if (!status) return "";
  if (status.state === "offline" || status.state === "error" || status.state === "initial-upload") return SYNC_MESSAGES[status.state];
  if (status.state === "conflict") return status.notices?.find((text) => /Outra pessoa|conquistas especiais/.test(text)) || SYNC_MESSAGES.conflict;
  return status.notices?.[status.notices.length - 1] || "";
}

/**
 * Cria o motor. `storage` é o localStorage CRU (o motor grava nele sem passar pela fachada, para não gerar eco).
 * `remote` é o adaptador da nuvem (supabase-js no app; um falso nos testes). `special` é opcional (IndexedDB).
 */
export function createCloudSync({ storage, remote, special = null, notify = () => {}, onChange = () => {}, debounceMs = 800, timers = { set: setTimeout, clear: clearTimeout }, log = () => {} }) {
  let base = { ...emptyBase(), ...readJson(storage, SYNC_BASE_KEY, {}) };
  let queue = { ...emptyQueue(), ...readJson(storage, SYNC_QUEUE_KEY, {}) };
  const pending = new Set(queue.pending.filter((key) => isSyncedKey(key) || key === SPECIAL_SYNC_KEY));
  const sessionConflicts = new Set();
  let state = "idle"; // idle | synced | pending | offline | conflict | initial-upload | error
  let flushing = null, rerun = false, timer = null, applyingRemote = false;
  const notices = [];

  const saveBase = () => writeJson(storage, SYNC_BASE_KEY, base);
  const saveQueue = () => { queue.pending = [...pending]; return writeJson(storage, SYNC_QUEUE_KEY, queue); };
  function status() {
    return { state, pending: pending.size, conflicts: [...sessionConflicts], savedConflicts: queue.conflicts.length, notices: [...notices] };
  }
  function setState(next) {
    if (next === "synced" || next === "pending") next = sessionConflicts.size ? "conflict" : pending.size ? "pending" : "synced";
    state = next;
    onChange(status());
  }
  function addNotice(text) { if (!notices.includes(text)) notices.push(text); }

  /** Guarda o valor local antes de trocá-lo pelo da nuvem. Sem conseguir guardar, NÃO troca. */
  function archiveConflict(key, localValue, baseVersion, remoteVersion) {
    const entry = { key, localValue, baseVersion, remoteVersion, at: new Date().toISOString() };
    queue.conflicts = [...queue.conflicts.filter((item) => !(item.key === key && item.localValue === localValue)), entry];
    sessionConflicts.add(key);
    return saveQueue();
  }

  function applyRemoteDocument(key, doc) {
    const raw = rawFromCloudValue(doc.value), old = storage.getItem(key);
    applyingRemote = true;
    try { storage.setItem(key, raw); } finally { applyingRemote = false; }
    base.docs[key] = { version: doc.version, hash: documentHash(raw) };
    if (old !== raw) notify(key, old, raw);
  }

  // ---------- envio ----------
  async function pushDocument(key) {
    const raw = storage.getItem(key);
    if (raw === null) return; // remoção local não apaga a nuvem
    const hash = documentHash(raw), known = base.docs[key];
    if (known && known.hash === hash) return;
    const value = toJsonbValue(raw).value;
    const result = known ? await remote.updateDocument(key, value, known.version) : await remote.insertDocument(key, value);
    if (result.conflict) {
      const current = await remote.getDocument(key).catch(() => null);
      archiveConflict(key, raw, known?.version ?? null, current?.version ?? null);
      addNotice("Outra pessoa alterou isto. Recarregue para ver a versão mais nova.");
      log(`conflito em ${key}`);
      return;
    }
    // a base passa a ser o valor ENVIADO; se o local mudou durante o envio, a próxima rodada manda de novo
    base.docs[key] = { version: result.version, hash };
    saveBase();
  }

  function practitionerIds() {
    const map = new Map();
    const practitioners = readJson(storage, "rpg-terra-practitioners", []);
    if (Array.isArray(practitioners)) for (const item of practitioners) if (item?.name && item?.id) map.set(String(item.name), String(item.id));
    return map;
  }

  async function pushHistory() {
    const history = parseHistory(storage.getItem(HISTORY_KEY));
    if (history === null) return;
    const current = historyIndex(history), nameToId = practitionerIds();
    const upserts = [];
    for (const [id, item] of current) {
      if (base.history[id] === item.hash) continue;
      const row = historyRow(item.name, item.entry, nameToId);
      if (row) upserts.push({ row, hash: item.hash });
    }
    const removed = Object.keys(base.history).filter((id) => !current.has(id));
    for (let i = 0; i < upserts.length; i += HISTORY_BATCH) {
      const batch = upserts.slice(i, i + HISTORY_BATCH);
      await remote.upsertHistory(batch.map((item) => item.row));
      for (const item of batch) base.history[item.row.id] = item.hash;
      saveBase();
    }
    for (let i = 0; i < removed.length; i += HISTORY_BATCH) {
      const batch = removed.slice(i, i + HISTORY_BATCH);
      await remote.softDeleteHistory(batch);
      for (const id of batch) delete base.history[id];
      saveBase();
    }
  }

  async function pushSpecial() {
    if (!special) return;
    let local;
    try { local = await special.snapshot(); }
    catch (error) {
      addNotice("As conquistas especiais deste computador não puderam ser lidas para envio; elas continuam aqui.");
      log(`conquistas especiais (leitura): ${error?.message || error}`);
      return;
    }
    const known = base.special;
    if (known && known.hash === local.hash) return;
    for (const image of local.images) {
      if (base.specialImages[image.path] === image.sha256) continue;
      await remote.uploadImage(image.path, image.base64, image.mime);
      base.specialImages[image.path] = image.sha256;
      saveBase();
    }
    const next = { hash: local.hash };
    for (const [key, value, field] of [[SPECIAL_DEFINITIONS_KEY, local.definitions, "definitions"], [SPECIAL_GRANTS_KEY, local.grants, "grants"]]) {
      const knownVersion = known?.[field];
      const result = knownVersion ? await remote.updateDocument(key, value, knownVersion) : await remote.insertDocument(key, value);
      if (result.conflict) {
        sessionConflicts.add(SPECIAL_SYNC_KEY);
        addNotice("Outra pessoa alterou as conquistas especiais. Recarregue para ver a versão mais nova.");
        return; // nada local é trocado; as conquistas daqui continuam no IndexedDB
      }
      next[field] = result.version;
    }
    base.special = next;
    saveBase();
  }

  async function flushNow() {
    if (state === "initial-upload") return;
    const keys = [...pending];
    try {
      for (const key of keys) {
        if (sessionConflicts.has(key)) { pending.delete(key); continue; }
        if (key === HISTORY_KEY) await pushHistory();
        else if (key === SPECIAL_SYNC_KEY) await pushSpecial();
        else await pushDocument(key);
        pending.delete(key);
        saveQueue();
      }
      setState("synced");
    } catch (error) {
      saveQueue();
      setState(isNetworkFailure(error) ? "offline" : "error");
      log(`envio adiado: ${error?.message || error}`);
    }
  }
  /** Um envio por vez; pedidos feitos durante um envio entram na rodada seguinte. */
  function flush() {
    if (flushing) { rerun = true; return flushing; }
    flushing = (async () => {
      do { rerun = false; await flushNow(); } while (rerun && pending.size && state !== "offline" && state !== "error");
    })().finally(() => { flushing = null; });
    return flushing;
  }
  function schedule() {
    if (timer) timers.clear(timer);
    timer = timers.set(() => { timer = null; void flush(); }, debounceMs);
  }

  /** Chamado pela fachada a cada gravação de uma chave sincronizada. */
  function markDirty(key) {
    if (applyingRemote || !isSyncedKey(key)) return;
    pending.add(key);
    saveQueue();
    if (state !== "initial-upload") { setState("pending"); schedule(); }
  }
  function markSpecialDirty() {
    pending.add(SPECIAL_SYNC_KEY);
    saveQueue();
    if (state !== "initial-upload") { setState("pending"); schedule(); }
  }

  // ---------- recebimento ----------
  function localHasData() {
    if (SYNCED_DOCUMENT_KEYS.some((key) => storage.getItem(key) !== null)) return true;
    const history = parseHistory(storage.getItem(HISTORY_KEY));
    return !!history && historyIndex(history).size > 0;
  }

  function saveLocalBeforeCloud() {
    if (storage.getItem(LOCAL_BEFORE_CLOUD_KEY) !== null) return true; // a primeira cópia nunca é sobrescrita
    const documents = {};
    for (const key of [...SYNCED_DOCUMENT_KEYS, HISTORY_KEY]) { const raw = storage.getItem(key); if (raw !== null) documents[key] = raw; }
    return writeJson(storage, LOCAL_BEFORE_CLOUD_KEY, { savedAt: new Date().toISOString(), documents });
  }
  /** A cópia "antes da nuvem" guarda exatamente este texto? (Se ela é de outra vez, não serve de garantia.) */
  function coveredByLocalCopy(key, raw) {
    const copy = readJson(storage, LOCAL_BEFORE_CLOUD_KEY, null);
    return !!copy && isObject(copy.documents) && copy.documents[key] === raw;
  }

  function reconcileDocument(key, doc, firstContact) {
    const local = storage.getItem(key), known = base.docs[key];
    if (!doc) {
      if (known) delete base.docs[key]; // sumiu da nuvem (não deveria): volta a ser inserido
      if (local !== null) pending.add(key);
      return;
    }
    const remoteHash = documentHash(rawFromCloudValue(doc.value)), localHash = documentHash(local);
    if (!known) {
      if (local === null) return applyRemoteDocument(key, doc);
      if (localHash === remoteHash) { base.docs[key] = { version: doc.version, hash: localHash }; return; }
      // nuvem vence; o valor local fica guardado antes
      const covered = firstContact && coveredByLocalCopy(key, local);
      if (covered || archiveConflict(key, local, null, doc.version)) {
        sessionConflicts.delete(key); // o valor daqui está guardado (cópia ou fila); a nuvem é aplicada
        if (!covered) addNotice("Havia uma alteração deste computador que conflitava com a nuvem. Ela foi guardada e a versão mais nova foi carregada.");
        applyRemoteDocument(key, doc);
      } else { sessionConflicts.add(key); addNotice("Não foi possível guardar uma cópia local; a versão deste computador foi mantida."); }
      return;
    }
    const localDirty = localHash !== known.hash;
    if (!localDirty) { if (doc.version !== known.version) applyRemoteDocument(key, doc); return; }
    if (local === null) return applyRemoteDocument(key, doc); // removido aqui: a nuvem não apaga, então volta
    if (doc.version === known.version) { pending.add(key); return; }
    // mudou aqui e lá: guarda o local na fila e mostra a versão mais nova
    if (archiveConflict(key, local, known.version, doc.version)) {
      sessionConflicts.delete(key); // resolvido nesta abertura: a versão local está guardada na fila
      applyRemoteDocument(key, doc);
      addNotice("Havia uma alteração deste computador que conflitava com a nuvem. Ela foi guardada e a versão mais nova foi carregada.");
    } else sessionConflicts.add(key);
  }

  function reconcileHistory(rows, { full, firstContact }) {
    const raw = storage.getItem(HISTORY_KEY);
    if (raw !== null && parseHistory(raw) === null) { log("histórico local ilegível: mantido como está"); return; }
    const history = parseHistory(raw) ?? {};
    const local = historyIndex(history);
    // um registro daqui só é trocado pelo da nuvem se estava igual à base, ou se está guardado na cópia do primeiro contato
    const localCopyCovers = firstContact && (raw === null || coveredByLocalCopy(HISTORY_KEY, raw));
    const changes = { add: [], replace: new Map(), remove: new Set() };
    let uploads = false;
    const seen = new Set();
    for (const row of rows) {
      seen.add(row.id);
      const item = local.get(row.id), known = base.history[row.id];
      if (!row.deleted_at) {
        const remoteHash = valueHash(row.entry);
        if (item) {
          if (item.hash === remoteHash) base.history[row.id] = remoteHash;
          else if (known !== undefined && item.hash !== known) uploads = true; // editado aqui: manda o daqui
          else if (known === undefined && !localCopyCovers) log(`registro ${row.id} difere da nuvem e não tem cópia: mantido como está nos dois lados`);
          else { changes.replace.set(row.id, row.entry); base.history[row.id] = remoteHash; }
        } else if (known !== undefined && !firstContact) uploads = true; // apagado aqui: vira soft delete na nuvem
        else { changes.add.push(row); base.history[row.id] = remoteHash; }
      } else if (item) {
        if (known !== undefined && item.hash !== known) uploads = true; // editado aqui depois de apagado lá
        else if (known === undefined && !localCopyCovers) uploads = true; // nunca sincronizado e sem cópia: o daqui volta para a nuvem
        else { changes.remove.add(row.id); delete base.history[row.id]; }
      } else delete base.history[row.id];
    }
    if (full) for (const [id] of local) if (!seen.has(id)) uploads = true; // só existe aqui: sobe
    if (uploads) pending.add(HISTORY_KEY);
    if (!changes.add.length && !changes.replace.size && !changes.remove.size) return;
    const next = {};
    const touched = new Set();
    for (const [name, entries] of Object.entries(history)) {
      if (!Array.isArray(entries)) { next[name] = entries; continue; }
      next[name] = entries.filter((entry) => !(entry && changes.remove.has(entry.id))).map((entry) => {
        if (entry && changes.replace.has(entry.id)) { touched.add(name); return changes.replace.get(entry.id); }
        return entry;
      });
      if (next[name].length !== entries.length) touched.add(name);
    }
    for (const row of changes.add) {
      const name = row.practitioner_name;
      next[name] = [...(Array.isArray(next[name]) ? next[name] : []), row.entry];
      touched.add(name);
    }
    for (const name of touched) next[name] = [...next[name]].sort((a, b) => completedTime(a) - completedTime(b));
    const nextRaw = JSON.stringify(next);
    applyingRemote = true;
    try { storage.setItem(HISTORY_KEY, nextRaw); } finally { applyingRemote = false; }
    notify(HISTORY_KEY, raw, nextRaw);
  }

  async function reconcileSpecial(remoteDocs) {
    if (!special) return;
    const definitions = remoteDocs.get(SPECIAL_DEFINITIONS_KEY), grants = remoteDocs.get(SPECIAL_GRANTS_KEY);
    const local = await special.snapshot();
    const localEmpty = !local.definitions.length && !local.grants.length;
    if (!definitions || !grants) { if (!localEmpty && local.hash !== base.special?.hash) pending.add(SPECIAL_SYNC_KEY); return; }
    const remoteHash = valueHash({ definitions: definitions.value, grants: grants.value });
    const known = base.special;
    const apply = async () => {
      await special.apply({ definitions: definitions.value, grants: grants.value }, (path) => remote.downloadImage(path));
      base.special = { hash: remoteHash, definitions: definitions.version, grants: grants.version };
      for (const item of definitions.value || []) if (item?.imagePath && item?.imageSha256) base.specialImages[item.imagePath] = item.imageSha256;
      notify(SPECIAL_SYNC_KEY, null, null);
    };
    if (local.hash === remoteHash) { base.special = { hash: remoteHash, definitions: definitions.version, grants: grants.version }; return; }
    const remoteNewer = !known || known.definitions !== definitions.version || known.grants !== grants.version;
    const localDirty = !known ? !localEmpty : local.hash !== known.hash;
    if (!localDirty) { if (remoteNewer) await apply(); return; }
    if (known && !remoteNewer) { pending.add(SPECIAL_SYNC_KEY); return; }
    // diferentes nos dois lados: as conquistas daqui ficam como estão (imagens não cabem na fila)
    sessionConflicts.add(SPECIAL_SYNC_KEY);
    addNotice("As conquistas especiais deste computador são diferentes das da nuvem e não foram trocadas. Use o envio inicial ou o backup para decidir qual manter.");
  }

  /** Primeira leitura (no portão, antes de abrir o app). */
  async function hydrate() {
    let docs, rows;
    try {
      [docs, rows] = await Promise.all([remote.listDocuments(), remote.listHistory({ since: null })]);
    } catch (error) {
      setState(isNetworkFailure(error) ? "offline" : "error");
      return { status: isNetworkFailure(error) ? "offline" : "error", error };
    }
    const remoteEmpty = docs.length === 0 && rows.length === 0;
    // nuvem vazia: nada sobe sozinho (nem dados de demonstração de um navegador novo) até o envio confirmado
    if (remoteEmpty && !base.initialUploadDone) {
      setState("initial-upload");
      return { status: "needs-initial-upload" };
    }
    const firstContact = !Object.keys(base.docs).length && !Object.keys(base.history).length && !base.special;
    if (firstContact && !remoteEmpty && localHasData()) {
      // sem espaço para a cópia: segue, mas nada daqui é trocado sem antes caber na fila de conflitos
      if (saveLocalBeforeCloud()) addNotice("Os dados deste computador foram guardados numa cópia de segurança local antes de carregar os da nuvem.");
      else log("cópia local antes da nuvem não coube no navegador; valores daqui só são trocados se couberem na fila");
    }
    const remoteDocs = new Map(docs.map((doc) => [doc.key, doc]));
    for (const key of SYNCED_DOCUMENT_KEYS) reconcileDocument(key, remoteDocs.get(key), firstContact);
    reconcileHistory(rows, { full: true, firstContact });
    base.historySince = rows.reduce((max, row) => (!max || row.updated_at > max ? row.updated_at : max), base.historySince);
    try { await reconcileSpecial(remoteDocs); } catch (error) { log(`conquistas especiais: ${error?.message || error}`); }
    base.initialUploadDone = base.initialUploadDone || !remoteEmpty;
    saveBase();
    saveQueue();
    setState("synced");
    if (pending.size) await flush();
    return { status: "ok", notices: [...notices] };
  }

  /** Atualização periódica: baixa só o que mudou em outra máquina. */
  async function refresh() {
    if (state === "initial-upload") return;
    if (pending.size) await flush(); // primeiro envia o que é daqui; depois baixa
    if (state === "offline" || state === "error") { if (pending.size) return; }
    try {
      const versions = await remote.listVersions();
      const changed = versions.filter(({ key, version }) => SYNCED_SET.has(key) && key !== HISTORY_KEY && base.docs[key]?.version !== version && !pending.has(key) && !sessionConflicts.has(key));
      for (const { key } of changed) reconcileDocument(key, await remote.getDocument(key), false);
      const specialChanged = versions.some(({ key, version }) => (key === SPECIAL_DEFINITIONS_KEY && base.special?.definitions !== version) || (key === SPECIAL_GRANTS_KEY && base.special?.grants !== version));
      if (specialChanged && special && !pending.has(SPECIAL_SYNC_KEY) && !sessionConflicts.has(SPECIAL_SYNC_KEY)) {
        const remoteDocs = new Map();
        for (const key of [SPECIAL_DEFINITIONS_KEY, SPECIAL_GRANTS_KEY]) { const doc = await remote.getDocument(key); if (doc) remoteDocs.set(key, doc); }
        try { await reconcileSpecial(remoteDocs); }
        catch (error) { if (isNetworkFailure(error)) throw error; log(`conquistas especiais: ${error?.message || error}`); }
      }
      const rows = await remote.listHistory({ since: base.historySince });
      if (rows.length) {
        reconcileHistory(rows, { full: false, firstContact: false });
        base.historySince = rows.reduce((max, row) => (!max || row.updated_at > max ? row.updated_at : max), base.historySince);
      }
      saveBase();
      saveQueue();
      setState("synced");
      if (pending.size) await flush();
    } catch (error) {
      setState(isNetworkFailure(error) ? "offline" : "error");
    }
  }

  /** Depois do envio inicial confirmado (etapa 4): passa a sincronizar normalmente. */
  async function afterInitialUpload() {
    base.initialUploadDone = true;
    saveBase();
    state = "idle";
    return hydrate();
  }

  return { hydrate, refresh, flush, markDirty, markSpecialDirty, status, afterInitialUpload, isApplyingRemote: () => applyingRemote };
}
