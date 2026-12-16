import { INITIAL_CATALOGO_CONQUISTAS } from "./catalogo-conquistas.mjs";
import { evaluateConquistaEngine } from "./motor-conquistas.mjs";
import {
  INVENTARIO_CONQUISTAS_SCHEMA_VERSION,
  INVENTARIO_CONQUISTAS_STORAGE_KEY,
  normalizeInventarioConquistas,
} from "./inventario-conquistas.mjs";
import { TEST_PERFIL_IDS } from "./cenarios-teste.mjs";
import { hasStableAlunoId, isAuthorizedControlledPerfilConquista } from "./acesso-perfil-conquistas.mjs";

export const TEST_ATIVACOES_CONQUISTA_STORAGE_KEY = "terra-conquistas-ativacoes-teste-v1";
export const TEST_ATIVACOES_CONQUISTA_SCHEMA_VERSION = 1;
export const TEST_INVENTARIOS_CONQUISTAS_SCHEMA_VERSION = 1;

const AUTHORIZED_PERFIL_IDS = new Set(Object.values(TEST_PERFIL_IDS));
const clone = value => structuredClone(value);
const diagnostic = (code, context = {}) => ({ code, ...context });
const stableJson = value => JSON.stringify(value);

function civilDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? value : null;
}

function emptyAtivacoes() {
  return { schemaVersion: TEST_ATIVACOES_CONQUISTA_SCHEMA_VERSION, activations: [] };
}

function emptyInventarios() {
  return { schemaVersion: TEST_INVENTARIOS_CONQUISTAS_SCHEMA_VERSION, inventories: [] };
}

function readJsonDocument(storage, key) {
  let raw;
  try { raw = storage?.getItem?.(key) ?? null; }
  catch { return { raw: null, value: null, compatible: false, diagnostics: [diagnostic("storage_read_failed", { key })] }; }
  if (raw === null) return { raw, value: null, compatible: true, diagnostics: [] };
  try { return { raw, value: JSON.parse(raw), compatible: true, diagnostics: [] }; }
  catch { return { raw, value: null, compatible: false, diagnostics: [diagnostic("json_invalid", { key })] }; }
}

function readAtivacoes(storage) {
  const read = readJsonDocument(storage, TEST_ATIVACOES_CONQUISTA_STORAGE_KEY);
  if (!read.compatible) return { ...read, document: null };
  if (read.value === null) return { ...read, document: emptyAtivacoes() };
  if (!read.value || typeof read.value !== "object" || Array.isArray(read.value)) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("activation_document_invalid")] };
  if (Number.isInteger(read.value.schemaVersion) && read.value.schemaVersion !== TEST_ATIVACOES_CONQUISTA_SCHEMA_VERSION) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("activation_schema_unsupported", { schemaVersion:read.value.schemaVersion })] };
  if (read.value.schemaVersion !== TEST_ATIVACOES_CONQUISTA_SCHEMA_VERSION || !Array.isArray(read.value.activations)) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("activation_schema_invalid")] };
  const ativacoes = [], seen = new Set();
  for (const item of read.value.activations) {
    if (!item || typeof item !== "object" || !AUTHORIZED_PERFIL_IDS.has(item.practitionerId) || !civilDate(item.activatedAt) || typeof item.sourceHistoryEntryId !== "string" || !item.sourceHistoryEntryId || seen.has(item.practitionerId)) {
      return { ...read, compatible:false,document:null,diagnostics:[diagnostic("activation_item_invalid")] };
    }
    seen.add(item.practitionerId);
    ativacoes.push({ practitionerId:item.practitionerId,activatedAt:item.activatedAt,sourceHistoryEntryId:item.sourceHistoryEntryId });
  }
  ativacoes.sort((left, right) => left.practitionerId.localeCompare(right.practitionerId));
  return { ...read, document:{ schemaVersion:TEST_ATIVACOES_CONQUISTA_SCHEMA_VERSION,activations: ativacoes } };
}

function readInventarios(storage) {
  const read = readJsonDocument(storage, INVENTARIO_CONQUISTAS_STORAGE_KEY);
  if (!read.compatible) return { ...read, document: null };
  if (read.value === null) return { ...read, document: emptyInventarios() };
  if (!read.value || typeof read.value !== "object" || Array.isArray(read.value)) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("inventory_document_invalid")] };
  if (Number.isInteger(read.value.schemaVersion) && read.value.schemaVersion !== TEST_INVENTARIOS_CONQUISTAS_SCHEMA_VERSION) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("inventory_collection_schema_unsupported", { schemaVersion:read.value.schemaVersion })] };
  if (read.value.schemaVersion !== TEST_INVENTARIOS_CONQUISTAS_SCHEMA_VERSION || !Array.isArray(read.value.inventories)) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("inventory_collection_schema_invalid")] };
  const inventarios = [], seen = new Set();
  for (const item of read.value.inventories) {
    const practitionerId = item?.practitionerId;
    if (!hasStableAlunoId({ id:practitionerId }) || seen.has(practitionerId) || !Number.isInteger(item?.schemaVersion)) return { ...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_collection_item_invalid")] };
    if (item.schemaVersion === INVENTARIO_CONQUISTAS_SCHEMA_VERSION && normalizeInventarioConquistas(item, practitionerId).diagnostics.some(entry => entry.code === "inventory_practitioner_mismatch")) return { ...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_collection_item_invalid")] };
    seen.add(practitionerId);
    inventarios.push(clone(item));
  }
  inventarios.sort((left, right) => left.practitionerId.localeCompare(right.practitionerId));
  return { ...read, document:{ schemaVersion:TEST_INVENTARIOS_CONQUISTAS_SCHEMA_VERSION,inventories: inventarios } };
}

function writeIfChanged(storage, key, document, previousRaw) {
  const serialized = stableJson(document);
  if (serialized === previousRaw) return false;
  storage.setItem(key, serialized);
  return true;
}

export function isAuthorizedTestPerfilConquista(profile) {
  return isAuthorizedControlledPerfilConquista(profile);
}

function historicoForAuthorizedPerfil(profile, history) {
  // histórico guardado pelo id do aluno (Parte B)
  const source = history && typeof history === "object" && Object.hasOwn(history, profile.id) && Array.isArray(history[profile.id]) ? history[profile.id] : [];
  return source.map(item => ({ ...clone(item), studentId:profile.id,studentName:profile.name }));
}

function latestEvaluationDate(registros, activatedAt) {
  return registros.map(item => civilDate(item?.date)).filter(Boolean).sort().at(-1) || activatedAt;
}

function evaluatePerfil({ profile, activation: ativacao, inventory: inventario, history, catalog: catalogo, exerciseCatalog: catalogoExercicios }) {
  const registros = historicoForAuthorizedPerfil(profile, history);
  const activeCatalogo = { ...clone(catalogo || INITIAL_CATALOGO_CONQUISTAS), evaluatorActivationDate:ativacao.activatedAt };
  const result = evaluateConquistaEngine({
    catalog: activeCatalogo,
    records: registros,
    exerciseCatalog: Array.isArray(catalogoExercicios) ? catalogoExercicios : [],
    evaluationDate: latestEvaluationDate(registros, ativacao.activatedAt),
    inventories: inventario ? [inventario] : [],
  });
  return { result, inventory:result.inventories.find(item => item.practitionerId === profile.id) || inventario || null };
}

function replaceInventario(document, inventario) {
  const inventarios = document.inventories.filter(item => item.practitionerId !== inventario.practitionerId);
  inventarios.push(clone(inventario));
  inventarios.sort((left, right) => left.practitionerId.localeCompare(right.practitionerId));
  return { schemaVersion:TEST_INVENTARIOS_CONQUISTAS_SCHEMA_VERSION,inventories: inventarios };
}

export function processTestConclusaoConquista({ storage, profile, completionResult: conclusaoResult, history, catalog: catalogo, exerciseCatalog: catalogoExercicios } = {}) {
  if (!isAuthorizedTestPerfilConquista(profile)) return { processed:false,reason:"profile_not_authorized",diagnostics:[] };
  const entry = conclusaoResult?.applied === true ? conclusaoResult.entry : null;
  if (!entry || typeof entry.id !== "string" || !entry.id || !civilDate(entry.date) || typeof entry.completedAt !== "string") return { processed:false,reason:"completion_not_valid",diagnostics:[] };
  const historicoPerfis = historicoForAuthorizedPerfil(profile, history);
  if (!historicoPerfis.some(item => item.id === entry.id)) return { processed:false,reason:"completion_not_committed",diagnostics:[] };
  try {
    const ativacoes = readAtivacoes(storage);
    if (!ativacoes.compatible) return { processed:false,reason:"activation_storage_incompatible",diagnostics:ativacoes.diagnostics };
    let ativacao = ativacoes.document.activations.find(item => item.practitionerId === profile.id) || null;
    let ativacaoWritten = false;
    if (!ativacao) {
      ativacao = { practitionerId:profile.id,activatedAt:entry.date,sourceHistoryEntryId:entry.id };
      const document = { schemaVersion:TEST_ATIVACOES_CONQUISTA_SCHEMA_VERSION,activations:[...ativacoes.document.activations,ativacao].sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId)) };
      ativacaoWritten = writeIfChanged(storage, TEST_ATIVACOES_CONQUISTA_STORAGE_KEY, document, ativacoes.raw);
    }
    const inventarios = readInventarios(storage);
    if (!inventarios.compatible) return { processed:false,reason:"inventory_storage_incompatible",activationWritten: ativacaoWritten,diagnostics:inventarios.diagnostics };
    const existing = inventarios.document.inventories.find(item => item.practitionerId === profile.id) || null;
    const evaluated = evaluatePerfil({ profile,activation: ativacao,inventory:existing,history,catalog: catalogo,exerciseCatalog: catalogoExercicios });
    if (!evaluated.inventory) return { processed:true,activationWritten: ativacaoWritten,inventoryWritten:false,diagnostics:evaluated.result.diagnostics };
    const next = replaceInventario(inventarios.document, evaluated.inventory);
    const inventarioWritten = writeIfChanged(storage, INVENTARIO_CONQUISTAS_STORAGE_KEY, next, inventarios.raw);
    return { processed:true,activationWritten: ativacaoWritten,inventoryWritten: inventarioWritten,activation:clone(ativacao),inventory:clone(evaluated.inventory),diagnostics:evaluated.result.diagnostics };
  } catch {
    return { processed:false,reason:"persistence_failed",diagnostics:[diagnostic("storage_write_failed")] };
  }
}

/** @param {{storage?:any,profiles?:any[],history?:any,catalog?:any,exerciseCatalog?:any[]}} input */
export function hydrateTestConquistaPersistence(input = {}) {
  const { storage, profiles: perfis = [], history = {}, catalog: catalogo, exerciseCatalog: catalogoExercicios = [] } = input;
  const authorizedPerfis = Array.isArray(perfis) ? perfis.filter(isAuthorizedTestPerfilConquista) : [];
  try {
    const ativacoes = readAtivacoes(storage), inventarios = readInventarios(storage);
    const diagnostics = [...ativacoes.diagnostics, ...inventarios.diagnostics];
    if (!ativacoes.compatible || !inventarios.compatible) return { processedProfileIds:[],inventoryWritten:false,diagnostics };
    let next = inventarios.document;
    const processedPerfilIds = [];
    for (const ativacao of ativacoes.document.activations) {
      const profile = authorizedPerfis.find(item => item.id === ativacao.practitionerId);
      if (!profile) continue;
      const existing = next.inventories.find(item => item.practitionerId === profile.id) || null;
      const evaluated = evaluatePerfil({ profile,activation: ativacao,inventory:existing,history,catalog: catalogo,exerciseCatalog: catalogoExercicios });
      diagnostics.push(...evaluated.result.diagnostics);
      if (evaluated.inventory) next = replaceInventario(next, evaluated.inventory);
      processedPerfilIds.push(profile.id);
    }
    const inventarioWritten = processedPerfilIds.length > 0 && writeIfChanged(storage, INVENTARIO_CONQUISTAS_STORAGE_KEY, next, inventarios.raw);
    return { processedProfileIds: processedPerfilIds,inventoryWritten: inventarioWritten,diagnostics };
  } catch {
    return { processedProfileIds:[],inventoryWritten:false,diagnostics:[diagnostic("storage_write_failed")] };
  }
}

export function clearTestConquistaPersistence(storage, practitionerId) {
  if (!AUTHORIZED_PERFIL_IDS.has(practitionerId)) return { applied:false,reason:"profile_not_authorized" };
  try {
    const ativacoes = readAtivacoes(storage), inventarios = readInventarios(storage);
    if (!ativacoes.compatible || !inventarios.compatible) return { applied:false,reason:"storage_incompatible",diagnostics:[...ativacoes.diagnostics,...inventarios.diagnostics] };
    const hadAtivacao = ativacoes.document.activations.some(item=>item.practitionerId===practitionerId);
    const hadInventario = inventarios.document.inventories.some(item=>item.practitionerId===practitionerId);
    const nextAtivacoes = { schemaVersion:TEST_ATIVACOES_CONQUISTA_SCHEMA_VERSION,activations:ativacoes.document.activations.filter(item=>item.practitionerId!==practitionerId) };
    const nextInventarios = { schemaVersion:TEST_INVENTARIOS_CONQUISTAS_SCHEMA_VERSION,inventories:inventarios.document.inventories.filter(item=>item.practitionerId!==practitionerId) };
    const ativacaoWritten = hadAtivacao && writeIfChanged(storage, TEST_ATIVACOES_CONQUISTA_STORAGE_KEY, nextAtivacoes, ativacoes.raw);
    const inventarioWritten = hadInventario && writeIfChanged(storage, INVENTARIO_CONQUISTAS_STORAGE_KEY, nextInventarios, inventarios.raw);
    return { applied:ativacaoWritten||inventarioWritten,activationWritten: ativacaoWritten,inventoryWritten: inventarioWritten };
  } catch {
    return { applied:false,reason:"persistence_failed" };
  }
}
