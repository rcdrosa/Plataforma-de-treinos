import { INITIAL_ACHIEVEMENT_CATALOG } from "./achievement-catalog.mjs";
import { evaluateAchievementEngine } from "./achievement-engine.mjs";
import {
  ACHIEVEMENT_INVENTORY_SCHEMA_VERSION,
  ACHIEVEMENT_INVENTORY_STORAGE_KEY,
  normalizeAchievementInventory,
} from "./achievement-inventory.mjs";
import { TEST_PROFILE_IDS } from "./test-scenarios.mjs";
import { hasStablePractitionerId, isAuthorizedControlledAchievementProfile } from "./achievement-profile-access.mjs";

export const TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY = "rpg-terra-test-achievement-activations-v1";
export const TEST_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION = 1;
export const TEST_ACHIEVEMENT_INVENTORIES_SCHEMA_VERSION = 1;

const AUTHORIZED_PROFILE_IDS = new Set(Object.values(TEST_PROFILE_IDS));
const clone = value => structuredClone(value);
const diagnostic = (code, context = {}) => ({ code, ...context });
const stableJson = value => JSON.stringify(value);

function civilDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? value : null;
}

function emptyActivations() {
  return { schemaVersion: TEST_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION, activations: [] };
}

function emptyInventories() {
  return { schemaVersion: TEST_ACHIEVEMENT_INVENTORIES_SCHEMA_VERSION, inventories: [] };
}

function readJsonDocument(storage, key) {
  let raw;
  try { raw = storage?.getItem?.(key) ?? null; }
  catch { return { raw: null, value: null, compatible: false, diagnostics: [diagnostic("storage_read_failed", { key })] }; }
  if (raw === null) return { raw, value: null, compatible: true, diagnostics: [] };
  try { return { raw, value: JSON.parse(raw), compatible: true, diagnostics: [] }; }
  catch { return { raw, value: null, compatible: false, diagnostics: [diagnostic("json_invalid", { key })] }; }
}

function readActivations(storage) {
  const read = readJsonDocument(storage, TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY);
  if (!read.compatible) return { ...read, document: null };
  if (read.value === null) return { ...read, document: emptyActivations() };
  if (!read.value || typeof read.value !== "object" || Array.isArray(read.value)) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("activation_document_invalid")] };
  if (Number.isInteger(read.value.schemaVersion) && read.value.schemaVersion !== TEST_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("activation_schema_unsupported", { schemaVersion:read.value.schemaVersion })] };
  if (read.value.schemaVersion !== TEST_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION || !Array.isArray(read.value.activations)) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("activation_schema_invalid")] };
  const activations = [], seen = new Set();
  for (const item of read.value.activations) {
    if (!item || typeof item !== "object" || !AUTHORIZED_PROFILE_IDS.has(item.practitionerId) || !civilDate(item.activatedAt) || typeof item.sourceHistoryEntryId !== "string" || !item.sourceHistoryEntryId || seen.has(item.practitionerId)) {
      return { ...read, compatible:false,document:null,diagnostics:[diagnostic("activation_item_invalid")] };
    }
    seen.add(item.practitionerId);
    activations.push({ practitionerId:item.practitionerId,activatedAt:item.activatedAt,sourceHistoryEntryId:item.sourceHistoryEntryId });
  }
  activations.sort((left, right) => left.practitionerId.localeCompare(right.practitionerId));
  return { ...read, document:{ schemaVersion:TEST_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION,activations } };
}

function readInventories(storage) {
  const read = readJsonDocument(storage, ACHIEVEMENT_INVENTORY_STORAGE_KEY);
  if (!read.compatible) return { ...read, document: null };
  if (read.value === null) return { ...read, document: emptyInventories() };
  if (!read.value || typeof read.value !== "object" || Array.isArray(read.value)) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("inventory_document_invalid")] };
  if (Number.isInteger(read.value.schemaVersion) && read.value.schemaVersion !== TEST_ACHIEVEMENT_INVENTORIES_SCHEMA_VERSION) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("inventory_collection_schema_unsupported", { schemaVersion:read.value.schemaVersion })] };
  if (read.value.schemaVersion !== TEST_ACHIEVEMENT_INVENTORIES_SCHEMA_VERSION || !Array.isArray(read.value.inventories)) return { ...read, compatible:false,document:null,diagnostics:[diagnostic("inventory_collection_schema_invalid")] };
  const inventories = [], seen = new Set();
  for (const item of read.value.inventories) {
    const practitionerId = item?.practitionerId;
    if (!hasStablePractitionerId({ id:practitionerId }) || seen.has(practitionerId) || !Number.isInteger(item?.schemaVersion)) return { ...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_collection_item_invalid")] };
    if (item.schemaVersion === ACHIEVEMENT_INVENTORY_SCHEMA_VERSION && normalizeAchievementInventory(item, practitionerId).diagnostics.some(entry => entry.code === "inventory_practitioner_mismatch")) return { ...read,compatible:false,document:null,diagnostics:[diagnostic("inventory_collection_item_invalid")] };
    seen.add(practitionerId);
    inventories.push(clone(item));
  }
  inventories.sort((left, right) => left.practitionerId.localeCompare(right.practitionerId));
  return { ...read, document:{ schemaVersion:TEST_ACHIEVEMENT_INVENTORIES_SCHEMA_VERSION,inventories } };
}

function writeIfChanged(storage, key, document, previousRaw) {
  const serialized = stableJson(document);
  if (serialized === previousRaw) return false;
  storage.setItem(key, serialized);
  return true;
}

export function isAuthorizedTestAchievementProfile(profile) {
  return isAuthorizedControlledAchievementProfile(profile);
}

function historyForAuthorizedProfile(profile, history) {
  const source = history && typeof history === "object" && Array.isArray(history[profile.name]) ? history[profile.name] : [];
  return source.map(item => ({ ...clone(item), studentId:profile.id,studentName:profile.name }));
}

function latestEvaluationDate(records, activatedAt) {
  return records.map(item => civilDate(item?.date)).filter(Boolean).sort().at(-1) || activatedAt;
}

function evaluateProfile({ profile, activation, inventory, history, catalog, exerciseCatalog }) {
  const records = historyForAuthorizedProfile(profile, history);
  const activeCatalog = { ...clone(catalog || INITIAL_ACHIEVEMENT_CATALOG), evaluatorActivationDate:activation.activatedAt };
  const result = evaluateAchievementEngine({
    catalog: activeCatalog,
    records,
    exerciseCatalog: Array.isArray(exerciseCatalog) ? exerciseCatalog : [],
    evaluationDate: latestEvaluationDate(records, activation.activatedAt),
    inventories: inventory ? [inventory] : [],
  });
  return { result, inventory:result.inventories.find(item => item.practitionerId === profile.id) || inventory || null };
}

function replaceInventory(document, inventory) {
  const inventories = document.inventories.filter(item => item.practitionerId !== inventory.practitionerId);
  inventories.push(clone(inventory));
  inventories.sort((left, right) => left.practitionerId.localeCompare(right.practitionerId));
  return { schemaVersion:TEST_ACHIEVEMENT_INVENTORIES_SCHEMA_VERSION,inventories };
}

export function processTestAchievementCompletion({ storage, profile, completionResult, history, catalog, exerciseCatalog } = {}) {
  if (!isAuthorizedTestAchievementProfile(profile)) return { processed:false,reason:"profile_not_authorized",diagnostics:[] };
  const entry = completionResult?.applied === true ? completionResult.entry : null;
  if (!entry || typeof entry.id !== "string" || !entry.id || !civilDate(entry.date) || typeof entry.completedAt !== "string") return { processed:false,reason:"completion_not_valid",diagnostics:[] };
  const profileHistory = historyForAuthorizedProfile(profile, history);
  if (!profileHistory.some(item => item.id === entry.id)) return { processed:false,reason:"completion_not_committed",diagnostics:[] };
  try {
    const activations = readActivations(storage);
    if (!activations.compatible) return { processed:false,reason:"activation_storage_incompatible",diagnostics:activations.diagnostics };
    let activation = activations.document.activations.find(item => item.practitionerId === profile.id) || null;
    let activationWritten = false;
    if (!activation) {
      activation = { practitionerId:profile.id,activatedAt:entry.date,sourceHistoryEntryId:entry.id };
      const document = { schemaVersion:TEST_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION,activations:[...activations.document.activations,activation].sort((left,right)=>left.practitionerId.localeCompare(right.practitionerId)) };
      activationWritten = writeIfChanged(storage, TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY, document, activations.raw);
    }
    const inventories = readInventories(storage);
    if (!inventories.compatible) return { processed:false,reason:"inventory_storage_incompatible",activationWritten,diagnostics:inventories.diagnostics };
    const existing = inventories.document.inventories.find(item => item.practitionerId === profile.id) || null;
    const evaluated = evaluateProfile({ profile,activation,inventory:existing,history,catalog,exerciseCatalog });
    if (!evaluated.inventory) return { processed:true,activationWritten,inventoryWritten:false,diagnostics:evaluated.result.diagnostics };
    const next = replaceInventory(inventories.document, evaluated.inventory);
    const inventoryWritten = writeIfChanged(storage, ACHIEVEMENT_INVENTORY_STORAGE_KEY, next, inventories.raw);
    return { processed:true,activationWritten,inventoryWritten,activation:clone(activation),inventory:clone(evaluated.inventory),diagnostics:evaluated.result.diagnostics };
  } catch {
    return { processed:false,reason:"persistence_failed",diagnostics:[diagnostic("storage_write_failed")] };
  }
}

/** @param {{storage?:any,profiles?:any[],history?:any,catalog?:any,exerciseCatalog?:any[]}} input */
export function hydrateTestAchievementPersistence(input = {}) {
  const { storage, profiles = [], history = {}, catalog, exerciseCatalog = [] } = input;
  const authorizedProfiles = Array.isArray(profiles) ? profiles.filter(isAuthorizedTestAchievementProfile) : [];
  try {
    const activations = readActivations(storage), inventories = readInventories(storage);
    const diagnostics = [...activations.diagnostics, ...inventories.diagnostics];
    if (!activations.compatible || !inventories.compatible) return { processedProfileIds:[],inventoryWritten:false,diagnostics };
    let next = inventories.document;
    const processedProfileIds = [];
    for (const activation of activations.document.activations) {
      const profile = authorizedProfiles.find(item => item.id === activation.practitionerId);
      if (!profile) continue;
      const existing = next.inventories.find(item => item.practitionerId === profile.id) || null;
      const evaluated = evaluateProfile({ profile,activation,inventory:existing,history,catalog,exerciseCatalog });
      diagnostics.push(...evaluated.result.diagnostics);
      if (evaluated.inventory) next = replaceInventory(next, evaluated.inventory);
      processedProfileIds.push(profile.id);
    }
    const inventoryWritten = processedProfileIds.length > 0 && writeIfChanged(storage, ACHIEVEMENT_INVENTORY_STORAGE_KEY, next, inventories.raw);
    return { processedProfileIds,inventoryWritten,diagnostics };
  } catch {
    return { processedProfileIds:[],inventoryWritten:false,diagnostics:[diagnostic("storage_write_failed")] };
  }
}

export function clearTestAchievementPersistence(storage, practitionerId) {
  if (!AUTHORIZED_PROFILE_IDS.has(practitionerId)) return { applied:false,reason:"profile_not_authorized" };
  try {
    const activations = readActivations(storage), inventories = readInventories(storage);
    if (!activations.compatible || !inventories.compatible) return { applied:false,reason:"storage_incompatible",diagnostics:[...activations.diagnostics,...inventories.diagnostics] };
    const hadActivation = activations.document.activations.some(item=>item.practitionerId===practitionerId);
    const hadInventory = inventories.document.inventories.some(item=>item.practitionerId===practitionerId);
    const nextActivations = { schemaVersion:TEST_ACHIEVEMENT_ACTIVATIONS_SCHEMA_VERSION,activations:activations.document.activations.filter(item=>item.practitionerId!==practitionerId) };
    const nextInventories = { schemaVersion:TEST_ACHIEVEMENT_INVENTORIES_SCHEMA_VERSION,inventories:inventories.document.inventories.filter(item=>item.practitionerId!==practitionerId) };
    const activationWritten = hadActivation && writeIfChanged(storage, TEST_ACHIEVEMENT_ACTIVATIONS_STORAGE_KEY, nextActivations, activations.raw);
    const inventoryWritten = hadInventory && writeIfChanged(storage, ACHIEVEMENT_INVENTORY_STORAGE_KEY, nextInventories, inventories.raw);
    return { applied:activationWritten||inventoryWritten,activationWritten,inventoryWritten };
  } catch {
    return { applied:false,reason:"persistence_failed" };
  }
}
