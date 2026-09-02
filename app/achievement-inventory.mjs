export const ACHIEVEMENT_INVENTORY_STORAGE_KEY = "rpg-terra-achievement-inventory-v1";
export const ACHIEVEMENT_INVENTORY_SCHEMA_VERSION = 1;
export const ACHIEVEMENT_INVENTORY_ITEM_STATE = "earned";

const diagnostic = (code, context = {}) => ({ code, ...context });
const clone = value => structuredClone(value);
const civilDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? value : null;
};
const nonEmptyString = value => typeof value === "string" && value.trim() ? value.trim() : null;
const stableValue = value => Array.isArray(value)
  ? value.map(stableValue)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stableValue(value[key])]))
    : value;
const stableJson = value => JSON.stringify(stableValue(value));

export function createEmptyAchievementInventory(practitionerId) {
  const identity = nonEmptyString(practitionerId);
  if (!identity) throw new Error("practitioner_identity_invalid");
  return {
    schemaVersion: ACHIEVEMENT_INVENTORY_SCHEMA_VERSION,
    practitionerId: identity,
    items: [],
    firstEarnedAt: null,
  };
}

export function validateAchievementInventoryItem(item) {
  const diagnostics = [];
  if (!item || typeof item !== "object" || Array.isArray(item)) return [diagnostic("inventory_item_invalid")];
  if (!nonEmptyString(item.id)) diagnostics.push(diagnostic("inventory_item_id_invalid"));
  if (!nonEmptyString(item.definitionId)) diagnostics.push(diagnostic("inventory_item_definition_invalid", { itemId: item.id }));
  if (!nonEmptyString(item.targetId)) diagnostics.push(diagnostic("inventory_item_target_invalid", { itemId: item.id }));
  if (!nonEmptyString(item.targetType)) diagnostics.push(diagnostic("inventory_item_target_type_invalid", { itemId: item.id }));
  if (!nonEmptyString(item.evaluator)) diagnostics.push(diagnostic("inventory_item_evaluator_invalid", { itemId: item.id }));
  if (!nonEmptyString(item.unit)) diagnostics.push(diagnostic("inventory_item_unit_invalid", { itemId: item.id }));
  if (!Number.isFinite(item.requiredValue) || item.requiredValue <= 0) diagnostics.push(diagnostic("inventory_item_required_value_invalid", { itemId: item.id }));
  if (!civilDate(item.earnedAt)) diagnostics.push(diagnostic("inventory_item_earned_at_invalid", { itemId: item.id }));
  if (!Number.isInteger(item.structuralVersion) || item.structuralVersion < 1) diagnostics.push(diagnostic("inventory_item_structural_version_invalid", { itemId: item.id }));
  if (item.state !== ACHIEVEMENT_INVENTORY_ITEM_STATE) diagnostics.push(diagnostic("inventory_item_state_invalid", { itemId: item.id }));
  if (!item.source || typeof item.source !== "object" || Array.isArray(item.source)) diagnostics.push(diagnostic("inventory_item_source_invalid", { itemId: item.id }));
  return diagnostics;
}

export function validateAchievementInventory(inventory) {
  const diagnostics = [];
  if (!inventory || typeof inventory !== "object" || Array.isArray(inventory)) return [diagnostic("inventory_invalid")];
  if (inventory.schemaVersion !== ACHIEVEMENT_INVENTORY_SCHEMA_VERSION) diagnostics.push(diagnostic("inventory_schema_unsupported", { schemaVersion: inventory.schemaVersion }));
  if (!nonEmptyString(inventory.practitionerId)) diagnostics.push(diagnostic("inventory_practitioner_invalid"));
  if (!Array.isArray(inventory.items)) return [...diagnostics, diagnostic("inventory_items_invalid")];
  const seen = new Set();
  for (const item of inventory.items) {
    diagnostics.push(...validateAchievementInventoryItem(item));
    const itemId = nonEmptyString(item?.id);
    if (itemId && seen.has(itemId)) diagnostics.push(diagnostic("inventory_item_duplicate", { itemId }));
    if (itemId) seen.add(itemId);
  }
  if (inventory.firstEarnedAt !== null && !civilDate(inventory.firstEarnedAt)) diagnostics.push(diagnostic("inventory_first_earned_at_invalid"));
  return diagnostics;
}

function validItem(item) {
  return validateAchievementInventoryItem(item).length === 0;
}

function compareItems(left, right) {
  const leftValid = validItem(left), rightValid = validItem(right);
  if (leftValid !== rightValid) return leftValid ? -1 : 1;
  if (!leftValid) return stableJson(left).localeCompare(stableJson(right));
  return left.earnedAt.localeCompare(right.earnedAt)
    || left.definitionId.localeCompare(right.definitionId)
    || left.targetId.localeCompare(right.targetId)
    || left.id.localeCompare(right.id);
}

function derivedFirstEarnedAt(items) {
  return items.filter(validItem).map(item => item.earnedAt).sort()[0] || null;
}

export function normalizeAchievementInventory(input, practitionerId) {
  const expectedPractitionerId = nonEmptyString(practitionerId);
  if (input === null || input === undefined) return {
    inventory: createEmptyAchievementInventory(expectedPractitionerId),
    diagnostics: [],
    compatible: true,
  };
  if (!input || typeof input !== "object" || Array.isArray(input)) return {
    inventory: createEmptyAchievementInventory(expectedPractitionerId),
    diagnostics: [diagnostic("inventory_invalid")],
    compatible: true,
  };
  if (Number.isInteger(input.schemaVersion) && input.schemaVersion !== ACHIEVEMENT_INVENTORY_SCHEMA_VERSION) return {
    inventory: clone(input),
    diagnostics: [diagnostic("inventory_schema_unsupported", { schemaVersion: input.schemaVersion })],
    compatible: false,
  };
  if (input.schemaVersion !== ACHIEVEMENT_INVENTORY_SCHEMA_VERSION) return {
    inventory: createEmptyAchievementInventory(expectedPractitionerId),
    diagnostics: [diagnostic("inventory_schema_invalid", { schemaVersion: input.schemaVersion })],
    compatible: true,
  };
  const diagnostics = [];
  const storedPractitionerId = nonEmptyString(input.practitionerId);
  const identity = expectedPractitionerId || storedPractitionerId;
  if (!identity) throw new Error("practitioner_identity_invalid");
  if (storedPractitionerId && expectedPractitionerId && storedPractitionerId !== expectedPractitionerId) diagnostics.push(diagnostic("inventory_practitioner_mismatch", { storedPractitionerId, expectedPractitionerId }));
  const sourceItems = Array.isArray(input.items) ? input.items : [];
  if (!Array.isArray(input.items)) diagnostics.push(diagnostic("inventory_items_invalid"));
  const items = sourceItems.map(clone);
  const seen = new Set();
  for (const item of items) {
    diagnostics.push(...validateAchievementInventoryItem(item));
    const itemId = nonEmptyString(item?.id);
    if (itemId && seen.has(itemId)) diagnostics.push(diagnostic("inventory_item_duplicate", { itemId }));
    if (itemId) seen.add(itemId);
  }
  items.sort(compareItems);
  return {
    inventory: {
      schemaVersion: ACHIEVEMENT_INVENTORY_SCHEMA_VERSION,
      practitionerId: identity,
      items,
      firstEarnedAt: derivedFirstEarnedAt(items),
    },
    diagnostics,
    compatible: true,
  };
}

function validateCandidate(candidate) {
  if (!candidate || typeof candidate !== "object") return "candidate_invalid";
  if (!nonEmptyString(candidate.id)) return "candidate_id_invalid";
  if (!nonEmptyString(candidate.practitionerId)) return "candidate_practitioner_invalid";
  if (!nonEmptyString(candidate.definitionId) || !nonEmptyString(candidate.targetId) || !nonEmptyString(candidate.targetType)) return "candidate_target_invalid";
  if (!nonEmptyString(candidate.evaluator) || !nonEmptyString(candidate.unit)) return "candidate_origin_invalid";
  if (!Number.isFinite(candidate.requiredValue) || candidate.requiredValue <= 0) return "candidate_required_value_invalid";
  if (!civilDate(candidate.earnedAt)) return "candidate_earned_at_invalid";
  if (!Number.isInteger(candidate.structuralVersion) || candidate.structuralVersion < 1) return "candidate_structural_version_invalid";
  if (!candidate.trigger || typeof candidate.trigger !== "object" || Array.isArray(candidate.trigger)) return "candidate_trigger_invalid";
  if (candidate.eligibility !== "eligible") return "candidate_not_eligible";
  return null;
}

function itemFromCandidate(candidate) {
  return {
    id: candidate.id,
    definitionId: candidate.definitionId,
    targetId: candidate.targetId,
    targetType: candidate.targetType,
    evaluator: candidate.evaluator,
    unit: candidate.unit,
    requiredValue: candidate.requiredValue,
    earnedAt: candidate.earnedAt,
    source: clone(candidate.trigger),
    structuralVersion: candidate.structuralVersion,
    state: ACHIEVEMENT_INVENTORY_ITEM_STATE,
  };
}

export function incorporateAchievementCandidates(input, candidates = [], practitionerId) {
  const normalized = normalizeAchievementInventory(input, practitionerId);
  if (!normalized.compatible) return { ...normalized, addedCandidateIds: [] };
  const inventory = normalized.inventory;
  const diagnostics = [...normalized.diagnostics];
  const existingById = new Map(inventory.items.map(item => [nonEmptyString(item?.id),item]).filter(([id])=>id));
  const seenCandidates = new Set();
  const addedCandidateIds = [];
  const orderedCandidates = (Array.isArray(candidates) ? candidates : []).map(clone).sort((left, right) => String(left?.id || "").localeCompare(String(right?.id || "")) || String(left?.earnedAt || "").localeCompare(String(right?.earnedAt || "")));
  for (const candidate of orderedCandidates) {
    const error = validateCandidate(candidate);
    if (error) { diagnostics.push(diagnostic(error, { candidateId: candidate?.id })); continue; }
    if (candidate.practitionerId !== inventory.practitionerId) { diagnostics.push(diagnostic("candidate_practitioner_mismatch", { candidateId: candidate.id })); continue; }
    if (seenCandidates.has(candidate.id)) { diagnostics.push(diagnostic("candidate_duplicate", { candidateId: candidate.id })); continue; }
    seenCandidates.add(candidate.id);
    const existing=existingById.get(candidate.id);
    if(existing){if(validItem(existing)&&candidate.earnedAt<existing.earnedAt){existing.earnedAt=candidate.earnedAt;existing.source=clone(candidate.trigger);diagnostics.push(diagnostic("inventory_item_date_corrected",{candidateId:candidate.id,earnedAt:candidate.earnedAt}));}continue;}
    inventory.items.push(itemFromCandidate(candidate));
    existingById.set(candidate.id,inventory.items.at(-1));
    addedCandidateIds.push(candidate.id);
  }
  inventory.items.sort(compareItems);
  inventory.firstEarnedAt = derivedFirstEarnedAt(inventory.items);
  return { inventory, diagnostics, compatible: true, addedCandidateIds };
}

export function achievementInventoryStructuralContext(inventories) {
  const documents = Array.isArray(inventories) ? inventories : inventories && typeof inventories === "object" ? Object.values(inventories) : [];
  const validById = new Map();
  for (const item of documents.flatMap(document => document?.schemaVersion === ACHIEVEMENT_INVENTORY_SCHEMA_VERSION && Array.isArray(document.items) ? document.items.filter(validItem) : [])) if (!validById.has(item.id)) validById.set(item.id, item);
  const validItems = [...validById.values()];
  const firstAwardAt = validItems.map(item => item.earnedAt).sort()[0] || null;
  return {
    hasAwards: validItems.length > 0,
    validItemCount: validItems.length,
    firstAwardAt,
    structuralChangesLocked: validItems.length > 0,
    editableAfterAward: ["name", "description", "symbolKey", "displayOrder"],
  };
}
