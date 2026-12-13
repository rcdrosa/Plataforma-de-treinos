// RPG TERRA — adaptadores do motor de sincronização (src/funcionalidades/nuvem/sincronizacao-nuvem.mjs).
//   createSupabaseRemote(client): fala com o Supabase pelo supabase-js, com o login da equipe
//     (chave publicável + sessão; nunca chave de administrador). As regras de acesso ficam no banco (RLS).
//   createSpecialAchievementsAdapter(...): lê e grava as conquistas especiais do IndexedDB no mesmo
//     formato do envio de backup (src/funcionalidades/nuvem/importacao-nuvem.mjs), para que os dois lados comparem igual.
import { especialDocumentsFromDatabase } from "./importacao-nuvem.mjs";
import { valueHash, isNetworkFailure } from "./sincronizacao-nuvem.mjs";

export const ESPECIAL_BUCKET = "special-achievements";
const PAGE = 1000; // o PostgREST do Supabase devolve no máximo 1000 linhas por pedido
const DOCUMENT_COLUMNS = "key,value,version";
const HISTORICO_COLUMNS = "id,practitioner_id,practitioner_name,workout_id,workout_name,letter,completed_date,completed_at,entry,updated_at,deleted_at";

/** Erro do supabase-js -> Error com `offline` quando é falta de rede (o motor guarda e tenta depois). */
function failure(what, error) {
  const wrapped = new Error(`${what}: ${error?.message || error}`);
  wrapped.code = error?.code;
  wrapped.status = error?.status;
  wrapped.offline = isNetworkFailure(error);
  return wrapped;
}
/** O erro do PostgREST não traz o status HTTP; ele vem na resposta (401/403 = sessão/acesso, 0 = rede). */
const withStatus = (result) => ({ name: result.error.name, message: result.error.message, code: result.error.code, status: result.status ?? result.error.status });
async function run(what, query) {
  let result;
  try { result = await query; } catch (error) { throw failure(what, error); }
  if (result.error) throw failure(what, withStatus(result));
  return result.data;
}
const isConflictError = (error) => error?.code === "23505" || error?.code === "40001" || /version_conflict|duplicate key/i.test(error?.message || "");

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function createSupabaseRemote(client) {
  const documents = () => client.from("app_documents");
  const history = () => client.from("workout_history_entries");

  /** Grava com controle de versão: devolve {version} ou {conflict:true} se outra pessoa salvou antes. */
  async function write(what, query) {
    let result;
    try { result = await query; } catch (error) { throw failure(what, error); }
    if (result.error) {
      if (isConflictError(result.error)) return { conflict: true };
      throw failure(what, withStatus(result));
    }
    const row = Array.isArray(result.data) ? result.data[0] : result.data;
    return row ? { version: row.version } : { conflict: true };
  }

  return {
    listDocuments: () => run("ler documentos", documents().select(DOCUMENT_COLUMNS)),
    listVersions: () => run("ler versões", documents().select("key,version")),
    getDocument: (key) => run(`ler ${key}`, documents().select(DOCUMENT_COLUMNS).eq("key", key).maybeSingle()),
    insertDocument: (key, value) => write(`inserir ${key}`, documents().insert({ key, value }).select("version")),
    updateDocument: (key, value, version) =>
      write(`atualizar ${key}`, documents().update({ value, version: version + 1 }).eq("key", key).eq("version", version).select("version")),
    /** Inclui as linhas apagadas (deleted_at), para a máquina saber que deve tirá-las daqui. */
    async listHistory({ since = null } = {}) {
      const rows = [];
      for (let from = 0; ; from += PAGE) {
        let query = history().select(HISTORICO_COLUMNS);
        if (since) query = query.gte("updated_at", since);
        const page = await run("ler histórico", query.order("updated_at", { ascending: true }).order("id", { ascending: true }).range(from, from + PAGE - 1));
        rows.push(...page);
        if (page.length < PAGE) return rows;
      }
    },
    async upsertHistory(rows) {
      if (rows.length) await run("gravar histórico", history().upsert(rows, { onConflict: "id" }));
    },
    /** Nunca apaga de verdade: marca deleted_at (dá para recuperar no banco). */
    async softDeleteHistory(ids) {
      if (ids.length) await run("marcar histórico removido", history().update({ deleted_at: new Date().toISOString() }).in("id", ids));
    },
    async uploadImage(path, base64, mime) {
      await run(`enviar imagem ${path}`, client.storage.from(ESPECIAL_BUCKET).upload(path, base64ToBytes(base64), { contentType: mime, upsert: true }));
    },
    async downloadImage(path) {
      const blob = await run(`baixar imagem ${path}`, client.storage.from(ESPECIAL_BUCKET).download(path));
      return new Uint8Array(await blob.arrayBuffer());
    },
  };
}

/**
 * "Writer" do envio inicial (src/funcionalidades/nuvem/importacao-nuvem.mjs runImport) pelo supabase-js, com o login da equipe.
 * Sem `overwrite`, NADA que já está na nuvem é trocado: documento existente fica de fora (runImport),
 * registro de histórico com o mesmo id é ignorado e imagem com o mesmo nome é mantida.
 */
export function createSupabaseImportWriter(client, { overwrite = false } = {}) {
  const documents = () => client.from("app_documents");
  const history = () => client.from("workout_history_entries");
  async function ids(table, column) {
    const found = [];
    for (let from = 0; ; from += PAGE) {
      const page = await run(`ler ${table}`, client.from(table).select(column).order(column, { ascending: true }).range(from, from + PAGE - 1));
      found.push(...page.map((item) => item[column]));
      if (page.length < PAGE) return found;
    }
  }
  return {
    async existingVersions() {
      return new Map((await run("ler documentos", documents().select("key,version"))).map((doc) => [doc.key, doc.version]));
    },
    async insertDocument(doc) {
      await run(`inserir ${doc.key}`, documents().insert({ key: doc.key, value: doc.value }));
    },
    async updateDocument(doc, expectedVersion) {
      const rows = await run(`atualizar ${doc.key}`, documents().update({ value: doc.value, version: expectedVersion + 1 }).eq("key", doc.key).eq("version", expectedVersion).select("version"));
      if (!rows?.length) throw new Error(`${doc.key}: outra pessoa salvou durante o envio; nada foi trocado`);
    },
    async upsertHistory(rows) {
      if (rows.length) await run("gravar histórico", history().upsert(rows, { onConflict: "id", ignoreDuplicates: !overwrite }));
    },
    async uploadImage(image) {
      const result = await client.storage.from(ESPECIAL_BUCKET).upload(image.path, base64ToBytes(image.base64), { contentType: image.mime, upsert: overwrite });
      const exists = result.error && (String(result.error.statusCode) === "409" || /already exists|duplicate/i.test(result.error.message || ""));
      if (result.error && !exists) throw failure(`enviar imagem ${image.path}`, result.error);
    },
    /** Para conferir depois do envio: quais chaves e registros a nuvem tem agora. */
    async inventory() {
      return { keys: new Set(await ids("app_documents", "key")), historyIds: new Set(await ids("workout_history_entries", "id")) };
    },
  };
}

async function sha256Hex(bytes, cryptoApi) {
  const digest = await cryptoApi.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * `collect()` devolve a seção do IndexedDB no formato do backup (collectSpecialAchievements);
 * `replace(state)` troca o conteúdo ativo numa transação só (createIndexedDbActiveStore().replace).
 */
export function createConquistasEspeciaisAdapter({ collect, replace, cryptoApi = globalThis.crypto }) {
  return {
    async snapshot() {
      const database = await collect();
      const { definitions, grants: concessoes, images } = especialDocumentsFromDatabase(database);
      return { definitions, grants: concessoes, images, hash: valueHash({ definitions, grants: concessoes }) };
    },
    /** Só troca se TODAS as imagens chegaram e conferem; senão nada muda aqui. */
    async apply({ definitions, grants: concessoes }, loadImage) {
      const registros = [];
      for (const definition of Array.isArray(definitions) ? definitions : []) {
        if (!definition?.imagePath) throw new Error(`conquista especial ${definition?.id} sem imagem na nuvem`);
        const bytes = await loadImage(definition.imagePath);
        if (definition.imageSha256 && (await sha256Hex(bytes, cryptoApi)) !== definition.imageSha256) throw new Error(`imagem de ${definition.id} não confere`);
        const registro = { ...definition, imageBlob: new Blob([bytes], { type: definition.imageMime || "image/png" }) };
        delete registro.imagePath;
        delete registro.imageBinaryId;
        registros.push(registro);
      }
      await replace({ definitions: registros, grants: Array.isArray(concessoes) ? concessoes : [] });
    },
  };
}
