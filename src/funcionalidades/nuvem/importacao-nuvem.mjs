// RPG TERRA — parte pura do envio de um backup para o Supabase.
// Usada pelo script de linha de comando (scripts/import-backup.mjs) e pelo envio inicial
// feito dentro do app (Segurança dos Dados). Não lê arquivo, não pede senha e não usa chave de administrador:
// recebe o payload já validado do backup e um "writer" (REST com o login da equipe, ou supabase-js).

import { chaveNova, migrarLegado } from "../../compartilhado/armazenamento/mapa-legado.mjs";
import { PENDENTES_POR_NOME, indiceAlunos, resolverAlunoIdRegistro } from "../alunos/chave-aluno.mjs";

export const HISTORICO_KEY = "terra-historico-treinos";
const BATCH = 200;

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Converte o texto guardado no localStorage em valor jsonb. Texto que não é JSON vai embrulhado, sem perda. */
export function toJsonbValue(raw) {
  try { return { value: JSON.parse(raw), raw: false }; }
  catch { return { value: { __raw: String(raw) }, raw: true }; }
}

/** O dia existe no calendário? ("2026-02-31" não existe e o Postgres recusaria o lote inteiro.) */
function realDay(day) {
  const time = Date.parse(`${day}T00:00:00.000Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === day;
}
/** Dia do treino para a coluna completed_date: `date` se for um dia real; senão, o dia de `completedAt`. */
export function civilDate(entry) {
  const d = typeof entry.date === "string" && /^\d{4}-\d{2}-\d{2}/.test(entry.date) ? entry.date.slice(0, 10) : null;
  if (d && realDay(d)) return d;
  const t = Date.parse(entry.completedAt);
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
}

/** Caminho da imagem de uma conquista especial no bucket special-achievements. */
export const especialImagePath = (id) => `${encodeURIComponent(String(id)).replace(/%/g, "_")}.png`;

/**
 * Pura: seção do IndexedDB no formato do backup (definições sem o Blob + binários em base64)
 * -> documentos da nuvem. Usada pelo envio de backup e pela sincronização contínua, para que os dois
 * produzam exatamente o mesmo conteúdo.
 */
export function especialDocumentsFromDatabase(database) {
  const warnings = [], images = [];
  const binaries = new Map((database?.binaries || []).map((b) => [b.id, b]));
  const definitions = (database?.stores?.definitions || []).map((definition) => {
    const binary = binaries.get(definition.imageBinaryId);
    if (!binary) { warnings.push(`conquista especial ${definition.id}: imagem ausente no backup`); return definition; }
    const objectPath = especialImagePath(definition.id);
    images.push({ path: objectPath, mime: binary.mime || "image/png", base64: binary.data, sha256: binary.sha256 });
    return { ...definition, imagePath: objectPath };
  });
  return { definitions, grants: database?.stores?.grants || [], images, warnings };
}

/**
 * Pura: documentos com nomes antigos (rpg-terra-*) passam por migrarLegado e sobem SÓ com o nome novo.
 * Se o mesmo documento vier com os dois nomes, vale o nome novo (é o que o app novo lê e grava).
 * Chave antiga sem nome novo nunca sobe (fica um aviso).
 */
export function documentosComNomesNovos(documents, warnings = []) {
  const novos = new Set(documents.filter((d) => typeof d?.key === "string" && !d.key.startsWith("rpg-terra-")).map((d) => d.key));
  const saida = [];
  for (const doc of documents) {
    if (typeof doc?.key !== "string" || !doc.key.startsWith("rpg-terra-")) { saida.push(doc); continue; }
    const nova = chaveNova(doc.key);
    if (!nova) { warnings.push(`documento com nome antigo sem correspondente novo não enviado: ${doc.key}`); continue; }
    if (novos.has(nova)) continue;
    const migrado = migrarLegado({ [doc.key]: doc.value }).documentos[nova];
    if (typeof migrado !== "string") { warnings.push(`documento com nome antigo não enviado: ${doc.key}`); continue; }
    saida.push({ ...doc, key: nova, value: migrado });
    novos.add(nova);
  }
  return saida;
}

/** Pura: transforma o payload validado do backup nas linhas que vão para o Supabase. */
export function planImport(payload) {
  const warnings = [];
  const original = payload?.localStorage?.documents;
  if (!Array.isArray(original)) throw new Error("O backup não tem a seção de documentos esperada.");
  const documents = documentosComNomesNovos(original, warnings);
  const docs = [];            // { key, value, raw }
  let history = [];           // linhas de workout_history_entries
  // id do aluno de cada registro: resolvido sem adivinhar (nome repetido -> sem id), igual ao motor da nuvem
  let alunos = [];
  const alunosDoc = documents.find((d) => d.key === "terra-alunos");
  if (alunosDoc) {
    const parsed = toJsonbValue(alunosDoc.value).value;
    if (Array.isArray(parsed)) alunos = parsed;
  }
  const indice = indiceAlunos(alunos);

  for (const doc of documents) {
    if (typeof doc?.key !== "string" || typeof doc?.value !== "string") { warnings.push(`documento ignorado (formato inesperado): ${String(doc?.key)}`); continue; }
    const parsed = toJsonbValue(doc.value);
    if (doc.key === HISTORICO_KEY) {
      if (!isObject(parsed.value)) { warnings.push("histórico de treinos não é um objeto; não importado"); continue; }
      const seen = new Set();
      const pendentes = Object.hasOwn(parsed.value, PENDENTES_POR_NOME) && isObject(parsed.value[PENDENTES_POR_NOME]) ? Object.entries(parsed.value[PENDENTES_POR_NOME]) : [];
      const grupos = [...Object.entries(parsed.value).filter(([name]) => name !== PENDENTES_POR_NOME), ...pendentes];
      for (const [name, entries] of grupos) {
        if (!Array.isArray(entries)) continue;
        for (const entry of entries) {
          const date = civilDate(entry || {});
          if (!entry?.id || !date || !entry.completedAt || Number.isNaN(Date.parse(entry.completedAt))) { warnings.push(`registro de histórico sem id/data válidos (pessoa: ${name}); ignorado`); continue; }
          if (seen.has(entry.id)) { warnings.push(`id de histórico repetido: ${entry.id}; mantido o primeiro`); continue; }
          seen.add(entry.id);
          const studentName = String(entry.studentName || name);
          history.push({
            id: String(entry.id),
            practitioner_id: resolverAlunoIdRegistro(name, entry, indice),
            practitioner_name: studentName,
            workout_id: String(entry.workoutId ?? ""),
            workout_name: String(entry.workoutName ?? ""),
            letter: String(entry.letter ?? ""),
            completed_date: date,
            completed_at: new Date(entry.completedAt).toISOString(),
            entry,
          });
        }
      }
      continue;
    }
    docs.push({ key: doc.key, value: parsed.value, raw: parsed.raw });
  }

  // conquistas especiais (IndexedDB): definições e concessões viram documentos; imagens vão para o Storage
  let images = [];
  const database = payload?.indexedDB?.databases?.[0];
  if (database?.stores) {
    const especial = especialDocumentsFromDatabase(database);
    warnings.push(...especial.warnings);
    images = especial.images;
    if (especial.definitions.length || especial.grants.length) {
      docs.push({ key: "special-achievements/definitions", value: especial.definitions, raw: false });
      docs.push({ key: "special-achievements/grants", value: especial.grants, raw: false });
    }
  }

  const unnamed = history.filter((h) => !h.practitioner_id).length;
  if (unnamed) warnings.push(`${unnamed} registro(s) de histórico sem praticante identificado pelo id (ficam só com o nome)`);
  return { docs, history, images, warnings };
}

export function summarize(plan) {
  return {
    documentos: plan.docs.length,
    documentosTextoPuro: plan.docs.filter((d) => d.raw).map((d) => d.key),
    historico: plan.history.length,
    imagens: plan.images.length,
    avisos: plan.warnings,
  };
}

/** Confere, depois do envio, se cada documento e cada registro do plano está na nuvem. */
export function verifyUpload(plan, inventario) {
  const missingDocs = plan.docs.map((doc) => doc.key).filter((key) => !inventario.keys.has(key));
  const missingHistorico = plan.history.map((row) => row.id).filter((id) => !inventario.historyIds.has(id));
  return { ok: !missingDocs.length && !missingHistorico.length, missingDocs, missingHistory: missingHistorico, documentos: plan.docs.length - missingDocs.length, historico: plan.history.length - missingHistorico.length };
}

/** Grava pelo REST do Supabase com o login da equipe (RLS). */
export function createRestWriter({ url, key, email, password, fetchImpl = fetch }) {
  const base = url.replace(/\/$/, "");
  let token = null;
  const json = async (res, what) => { if (!res.ok) { const t = await res.text().catch(() => ""); throw Object.assign(new Error(`${what}: HTTP ${res.status} ${t.slice(0, 300)}`), { status: res.status, body: t }); } return res; };
  const headers = (extra = {}) => ({ apikey: key, Authorization: `Bearer ${token ?? key}`, ...extra });
  return {
    async login() {
      const res = await json(await fetchImpl(`${base}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }), "login");
      token = (await res.json()).access_token;
      if (!token) throw new Error("login sem token");
    },
    async existingVersions() {
      const res = await json(await fetchImpl(`${base}/rest/v1/app_documents?select=key,version`, { headers: headers() }), "ler documentos");
      return new Map((await res.json()).map((r) => [r.key, r.version]));
    },
    async insertDocument(doc) {
      await json(await fetchImpl(`${base}/rest/v1/app_documents`, { method: "POST", headers: headers({ "Content-Type": "application/json", Prefer: "return=minimal" }), body: JSON.stringify({ key: doc.key, value: doc.value }) }), `inserir ${doc.key}`);
    },
    async updateDocument(doc, expectedVersion) {
      const res = await json(await fetchImpl(`${base}/rest/v1/app_documents?key=eq.${encodeURIComponent(doc.key)}&version=eq.${expectedVersion}`, { method: "PATCH", headers: headers({ "Content-Type": "application/json", Prefer: "return=representation" }), body: JSON.stringify({ value: doc.value, version: expectedVersion + 1 }) }), `atualizar ${doc.key}`);
      if ((await res.json()).length !== 1) throw new Error(`conflito de versão em ${doc.key}`);
    },
    async upsertHistory(rows) {
      await json(await fetchImpl(`${base}/rest/v1/workout_history_entries?on_conflict=id`, { method: "POST", headers: headers({ "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify(rows) }), "gravar histórico");
    },
    async uploadImage(img) {
      const bytes = Buffer.from(img.base64, "base64");
      await json(await fetchImpl(`${base}/storage/v1/object/special-achievements/${img.path}`, { method: "POST", headers: headers({ "Content-Type": img.mime, "x-upsert": "true" }), body: bytes }), `imagem ${img.path}`);
    },
    async counts() {
      const docs = await json(await fetchImpl(`${base}/rest/v1/app_documents?select=key`, { headers: headers() }), "contar documentos");
      const hist = await fetchImpl(`${base}/rest/v1/workout_history_entries?select=id`, { method: "HEAD", headers: headers({ Prefer: "count=exact" }) });
      await json(hist, "contar histórico");
      const range = hist.headers.get("content-range") || "*/0";
      return { documentos: (await docs.json()).length, historico: Number(range.split("/")[1]) };
    },
  };
}

/** Executa o plano com um writer (REST em produção; banco de teste nos testes). */
export async function runImport(plan, writer, { overwrite = false, log = () => {} } = {}) {
  const existing = await writer.existingVersions();
  const result = { inseridos: 0, atualizados: 0, jaExistiam: [], historico: 0, imagens: 0 };
  for (const doc of plan.docs) {
    if (!existing.has(doc.key)) { await writer.insertDocument(doc); result.inseridos++; }
    else if (overwrite) { await writer.updateDocument(doc, existing.get(doc.key)); result.atualizados++; }
    else result.jaExistiam.push(doc.key);
  }
  for (let i = 0; i < plan.history.length; i += BATCH) { await writer.upsertHistory(plan.history.slice(i, i + BATCH)); result.historico += Math.min(BATCH, plan.history.length - i); log(`histórico: ${result.historico}/${plan.history.length}`); }
  for (const img of plan.images) { await writer.uploadImage(img); result.imagens++; }
  return result;
}
