import {
  ACHIEVEMENT_DEFINITION_IDS,
  SEASON_TEMPLATE_IDS,
  validateAchievementCatalog,
  validateAchievementDefinition,
} from "./achievement-catalog.mjs";
import {
  CONTINUOUS_EVALUATION_STATES,
  evaluateContinuousAchievements,
} from "./continuous-achievement-evaluator.mjs";
import {
  CONSECUTIVE_WEEKS_EVALUATION_STATES,
  civilDay,
  civilWeekIdentity,
  evaluateConsecutiveWeeks,
} from "./consecutive-weeks-evaluator.mjs";
import {
  SEASONAL_EVALUATION_STATES,
  evaluateSeasonalAchievements,
} from "./seasonal-achievement-evaluator.mjs";
import {
  achievementInventoryStructuralContext,
  incorporateAchievementCandidates,
} from "./achievement-inventory.mjs";

export const ACHIEVEMENT_ENGINE_STATES = Object.freeze({ evaluated: "evaluated", disabled: "disabled" });

const PENDING_METRICS = new Set(["coffee_workouts", "tea_workouts"]);
const CONTINUOUS_RULES = new Set(["accumulate", "active_month_minimum"]);
const diagnostic = (code, context = {}) => ({ code, ...context });
const clone = value => structuredClone(value);
const nonEmptyString = value => typeof value === "string" && value.trim() ? value.trim() : null;
const stableValue = value => Array.isArray(value)
  ? value.map(stableValue)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stableValue(value[key])]))
    : value;
const stableJson = value => JSON.stringify(stableValue(value));
const flattenRecords = records => Array.isArray(records)
  ? records
  : records && typeof records === "object"
    ? Object.entries(records).flatMap(([studentName, entries]) => Array.isArray(entries) ? entries.map(entry => ({ studentName, ...entry })) : [])
    : [];

export function achievementCandidateId({ practitionerId, definitionId, targetId }) {
  const parts = [practitionerId, definitionId, targetId].map(nonEmptyString);
  if (parts.some(value => !value)) throw new Error("candidate_identity_invalid");
  return `achievement-candidate-v1:${parts.map(encodeURIComponent).join(":")}`;
}

function completionDate(record) {
  const direct = civilDay(record?.date);
  if (direct) return direct.value;
  return typeof record?.completedAt === "string" ? civilDay(record.completedAt.slice(0, 10))?.value || null : null;
}

function canonicalRecords(records, activation, evaluation) {
  const diagnostics = [], eligible = [], seen = new Set();
  const ordered = flattenRecords(records).map(record => clone(record)).sort((left, right) => stableJson(left ?? null).localeCompare(stableJson(right ?? null)));
  for (const record of ordered) {
    const recordId = nonEmptyString(record?.id);
    if (!recordId) { diagnostics.push(diagnostic("identity_missing")); continue; }
    if (seen.has(recordId)) { diagnostics.push(diagnostic("duplicate", { recordId })); continue; }
    seen.add(recordId);
    const practitionerId = nonEmptyString(record?.studentId);
    if (!practitionerId) { diagnostics.push(diagnostic("stable_practitioner_identity_missing", { recordId })); continue; }
    if (record.completed === false || (record.status && record.status !== "completed") || typeof record.completedAt !== "string" || !Number.isFinite(Date.parse(record.completedAt))) {
      diagnostics.push(diagnostic("workout_not_completed", { recordId }));
      continue;
    }
    const date = completionDate(record), civil = civilDay(date);
    if (!civil) { diagnostics.push(diagnostic("completion_date_invalid", { recordId })); continue; }
    if (civil.ordinal < activation.ordinal) { diagnostics.push(diagnostic("before_activation", { recordId })); continue; }
    if (civil.ordinal > evaluation.ordinal) { diagnostics.push(diagnostic("after_evaluation_date", { recordId })); continue; }
    eligible.push({ ...record, id: recordId, studentId: practitionerId, date, completionDate: date });
  }
  eligible.sort((left, right) => left.completionDate.localeCompare(right.completionDate) || left.id.localeCompare(right.id));
  diagnostics.sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return { eligible, diagnostics };
}

function safeCatalog(catalog) {
  const diagnostics = validateAchievementCatalog(catalog).map(error => diagnostic("catalog_invalid", { error }));
  const definitions = [], seen = new Set();
  const ordered = (Array.isArray(catalog?.definitions) ? catalog.definitions : []).map(clone).sort((left, right) => Number(left?.displayOrder || 0) - Number(right?.displayOrder || 0) || String(left?.id || "").localeCompare(String(right?.id || "")) || stableJson(left).localeCompare(stableJson(right)));
  for (const definition of ordered) {
    const definitionId = nonEmptyString(definition?.id);
    if (definitionId && seen.has(definitionId)) { diagnostics.push(diagnostic("definition_duplicate", { definitionId })); continue; }
    const errors = validateAchievementDefinition(definition);
    if (errors.length) {
      for (const error of errors) diagnostics.push(diagnostic("definition_invalid", { definitionId, error }));
      continue;
    }
    seen.add(definitionId);
    definitions.push(definition);
  }
  diagnostics.sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return { catalog: { ...clone(catalog), definitions }, definitions, diagnostics };
}

function makeCandidate({ practitionerId, definition, targetId, targetType, evaluator, unit, requiredValue, earnedAt, trigger }) {
  return {
    id: achievementCandidateId({ practitionerId, definitionId: definition.id, targetId }),
    practitionerId,
    definitionId: definition.id,
    targetId,
    targetType,
    evaluator,
    unit,
    requiredValue,
    earnedAt,
    trigger: clone(trigger),
    structuralVersion: definition.structuralVersion,
    eligibility: "eligible",
  };
}

function continuousCandidates(practitionerId, records, catalog, definitions, exerciseCatalog) {
  const candidates = [], emitted = new Set(), prefix = [];
  const active = definitions.filter(definition => definition.status === "active" && CONTINUOUS_RULES.has(definition.ruleKey) && !PENDING_METRICS.has(definition.metricKey));
  for (const record of records) {
    prefix.push(record);
    const evaluation = evaluateContinuousAchievements({ catalog, records: prefix, exerciseCatalog });
    const progress = evaluation.practitioners.find(item => item.practitionerId === practitionerId);
    for (const definition of active) {
      const line = progress?.achievements.find(item => item.achievementId === definition.id);
      for (const milestoneId of line?.reachedMilestoneIds || []) {
        const milestone = definition.milestones.find(item => item.id === milestoneId);
        const candidateId = achievementCandidateId({ practitionerId, definitionId: definition.id, targetId: milestoneId });
        if (!milestone || emitted.has(candidateId)) continue;
        emitted.add(candidateId);
        candidates.push(makeCandidate({
          practitionerId,
          definition,
          targetId: milestone.id,
          targetType: "milestone",
          evaluator: "continuous",
          unit: milestone.unit,
          requiredValue: milestone.value,
          earnedAt: record.completionDate,
          trigger: { type: "workout", recordId: record.id, date: record.completionDate },
        }));
      }
    }
  }
  return candidates;
}

function consecutiveWeekCandidates(practitionerId, records, catalog, definitions) {
  const definition = definitions.find(item => item.id === ACHIEVEMENT_DEFINITION_IDS.consecutiveWeeks && item.ruleKey === "weekly_streak" && item.status === "active");
  if (!definition) return [];
  const candidates = [], emitted = new Set(), prefix = [];
  for (const record of records) {
    prefix.push(record);
    const evaluation = evaluateConsecutiveWeeks({ catalog, records: prefix, evaluationDate: record.completionDate });
    const progress = evaluation.practitioners.find(item => item.practitionerId === practitionerId);
    for (const milestone of definition.milestones || []) {
      const candidateId = achievementCandidateId({ practitionerId, definitionId: definition.id, targetId: milestone.id });
      if (!progress || progress.bestStreak < milestone.value || emitted.has(candidateId)) continue;
      emitted.add(candidateId);
      candidates.push(makeCandidate({
        practitionerId,
        definition,
        targetId: milestone.id,
        targetType: "milestone",
        evaluator: "consecutive_weeks",
        unit: milestone.unit,
        requiredValue: milestone.value,
        earnedAt: record.completionDate,
        trigger: { type: "week", weekId: civilWeekIdentity(record.completionDate), firstEligibleWorkoutId: record.id, date: record.completionDate },
      }));
    }
  }
  return candidates;
}

function seasonalCandidates(practitioner, definitions) {
  const candidates = [];
  for (const edition of practitioner?.seasons || []) {
    const definition = definitions.find(item => item.id === edition.definitionId && item.status === "active");
    if (!definition || !edition.mathematicallyCompleted) continue;
    candidates.push(makeCandidate({
      practitionerId: practitioner.practitionerId,
      definition,
      targetId: edition.editionId,
      targetType: "season_edition",
      evaluator: "seasonal",
      unit: definition.storageUnit,
      requiredValue: 1,
      earnedAt: edition.endDate,
      trigger: { type: "season_period", editionId: edition.editionId, startDate: edition.startDate, endDate: edition.endDate },
    }));
  }
  for (const edition of practitioner?.annualEditions || []) {
    const definition = definitions.find(item => item.id === edition.definitionId && item.status === "active");
    if (!definition || !edition.mathematicallyCompleted) continue;
    const spring = practitioner.seasons.find(item => item.definitionId === SEASON_TEMPLATE_IDS.spring && item.year === edition.year);
    if (!spring?.endDate) continue;
    candidates.push(makeCandidate({
      practitionerId: practitioner.practitionerId,
      definition,
      targetId: edition.editionId,
      targetType: "annual_edition",
      evaluator: "annual_seasons",
      unit: definition.storageUnit,
      requiredValue: edition.requiredEditionIds.length,
      earnedAt: spring.endDate,
      trigger: { type: "annual_period", editionId: edition.editionId, requiredEditionIds: [...edition.requiredEditionIds], endDate: spring.endDate },
    }));
  }
  return candidates;
}

function seasonalMonthCompletionDates(practitionerId, records, catalog) {
  const completionDates = new Map(), prefix = [];
  for (const record of records) {
    prefix.push(record);
    const evaluation = evaluateSeasonalAchievements({ catalog, records: prefix, evaluationDate: record.completionDate });
    const practitioner = evaluation.practitioners.find(item => item.practitionerId === practitionerId);
    for (const edition of practitioner?.seasons || []) for (const month of edition.months || []) {
      const identity = `${edition.editionId}|${month.id}`;
      if (month.completed && !completionDates.has(identity)) completionDates.set(identity, record.completionDate);
    }
  }
  return completionDates;
}

function seasonsWithCompletionDates(seasons, completionDates) {
  return (seasons || []).map(edition => ({
    ...edition,
    months: edition.months.map(month => ({
      ...month,
      requirementMetAt: completionDates.get(`${edition.editionId}|${month.id}`) || null,
    })),
  }));
}

function inventoryDocuments(input) {
  return Array.isArray(input) ? input : input && typeof input === "object" ? Object.values(input) : [];
}

function inventoryIndex(input) {
  const diagnostics = [], index = new Map();
  const ordered = inventoryDocuments(input).map(clone).sort((left, right) => String(left?.practitionerId || "").localeCompare(String(right?.practitionerId || "")) || stableJson(left).localeCompare(stableJson(right)));
  for (const document of ordered) {
    const practitionerId = nonEmptyString(document?.practitionerId);
    if (!practitionerId) { diagnostics.push(diagnostic("inventory_practitioner_invalid")); continue; }
    if (index.has(practitionerId)) { diagnostics.push(diagnostic("inventory_document_duplicate", { practitionerId })); continue; }
    index.set(practitionerId, document);
  }
  return { index, diagnostics };
}

function evaluatorDiagnostics(continuous, weekly, seasonal) {
  return [
    ...continuous.diagnostics.map(item => ({ evaluator: "continuous", ...item })),
    ...weekly.diagnostics.map(item => ({ evaluator: "consecutive_weeks", ...item })),
    ...seasonal.diagnostics.map(item => ({ evaluator: "seasonal", ...item })),
  ].sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
}

export function evaluateAchievementEngine({ catalog, records = [], exerciseCatalog = [], evaluationDate, inventories = [] } = {}) {
  if (!catalog?.evaluatorActivationDate) return {
    state: ACHIEVEMENT_ENGINE_STATES.disabled,
    activationDate: null,
    evaluationDate: null,
    practitioners: [],
    candidates: [],
    inventories: [],
    structuralContext: achievementInventoryStructuralContext([]),
    evaluators: {
      continuous: evaluateContinuousAchievements({ catalog, records: [], exerciseCatalog }),
      consecutiveWeeks: evaluateConsecutiveWeeks({ catalog, records: [], evaluationDate }),
      seasonal: evaluateSeasonalAchievements({ catalog, records: [], evaluationDate }),
    },
    diagnostics: [],
  };
  const activation = civilDay(catalog.evaluatorActivationDate);
  if (!activation) return { state:ACHIEVEMENT_ENGINE_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],candidates:[],inventories:[],structuralContext:achievementInventoryStructuralContext([]),evaluators:null,diagnostics:[diagnostic("activation_date_invalid")] };
  const evaluation = civilDay(evaluationDate);
  if (!evaluation || evaluation.ordinal < activation.ordinal) return { state:ACHIEVEMENT_ENGINE_STATES.disabled,activationDate:activation.value,evaluationDate:null,practitioners:[],candidates:[],inventories:[],structuralContext:achievementInventoryStructuralContext([]),evaluators:null,diagnostics:[diagnostic("evaluation_date_invalid")] };

  const preparedCatalog = safeCatalog(catalog);
  const normalized = canonicalRecords(records, activation, evaluation);
  const canonical = normalized.eligible;
  const continuous = evaluateContinuousAchievements({ catalog: preparedCatalog.catalog, records: canonical, exerciseCatalog });
  const consecutiveWeeks = evaluateConsecutiveWeeks({ catalog: preparedCatalog.catalog, records: canonical, evaluationDate: evaluation.value });
  const seasonal = evaluateSeasonalAchievements({ catalog: preparedCatalog.catalog, records: canonical, evaluationDate: evaluation.value });
  const existing = inventoryIndex(inventories);
  const practitionerIds = new Set([...canonical.map(item => item.studentId), ...existing.index.keys()]);
  const candidates = [];
  for (const practitionerId of [...practitionerIds].sort()) {
    const practitionerRecords = canonical.filter(item => item.studentId === practitionerId);
    candidates.push(...continuousCandidates(practitionerId, practitionerRecords, preparedCatalog.catalog, preparedCatalog.definitions, exerciseCatalog));
    candidates.push(...consecutiveWeekCandidates(practitionerId, practitionerRecords, preparedCatalog.catalog, preparedCatalog.definitions));
    candidates.push(...seasonalCandidates(seasonal.practitioners.find(item => item.practitionerId === practitionerId), preparedCatalog.definitions));
  }
  candidates.sort((left, right) => left.practitionerId.localeCompare(right.practitionerId) || left.earnedAt.localeCompare(right.earnedAt) || left.id.localeCompare(right.id));

  const inventoryResults = [], practitioners = [];
  for (const practitionerId of [...practitionerIds].sort()) {
    const practitionerCandidates = candidates.filter(item => item.practitionerId === practitionerId);
    const incorporated = incorporateAchievementCandidates(existing.index.get(practitionerId), practitionerCandidates, practitionerId);
    inventoryResults.push(incorporated.inventory);
    const continuousProgress = continuous.practitioners.find(item => item.practitionerId === practitionerId) || null;
    const weeklyProgress = consecutiveWeeks.practitioners.find(item => item.practitionerId === practitionerId) || null;
    const seasonalProgress = seasonal.practitioners.find(item => item.practitionerId === practitionerId) || null;
    const practitionerRecords = canonical.filter(item => item.studentId === practitionerId);
    const monthCompletionDates = seasonalMonthCompletionDates(practitionerId, practitionerRecords, preparedCatalog.catalog);
    const pendingDefinitions = preparedCatalog.definitions.filter(item => PENDING_METRICS.has(item.metricKey)).map(definition => ({ definitionId: definition.id, state: CONTINUOUS_EVALUATION_STATES.awaitingDataSource }));
    const continuousLines = (continuousProgress?.achievements || []).filter(line => {
      const definition = preparedCatalog.definitions.find(item => item.id === line.achievementId);
      return definition && CONTINUOUS_RULES.has(definition.ruleKey) && !PENDING_METRICS.has(definition.metricKey);
    });
    practitioners.push({
      practitionerId,
      progress: {
        continuous: continuousLines,
        consecutiveWeeks: weeklyProgress ? { currentStreak:weeklyProgress.currentStreak,bestStreak:weeklyProgress.bestStreak,achievement:weeklyProgress.achievement,lastBreakWeekId:weeklyProgress.lastBreakWeekId } : null,
        seasons: seasonsWithCompletionDates(seasonalProgress?.seasons, monthCompletionDates),
        annualEditions: seasonalProgress?.annualEditions || [],
        awaitingDataSource: pendingDefinitions,
      },
      candidates: practitionerCandidates,
      inventory: incorporated.inventory,
      diagnostics: [
        ...(continuousProgress?.diagnostics || []).map(item => ({ evaluator: "continuous", ...item })),
        ...(weeklyProgress?.diagnostics || []).map(item => ({ evaluator: "consecutive_weeks", ...item })),
        ...(seasonalProgress?.diagnostics || []).map(item => ({ evaluator: "seasonal", ...item })),
        ...incorporated.diagnostics.map(item => ({ evaluator: "inventory", ...item })),
      ].sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
    });
  }
  const diagnostics = [...preparedCatalog.diagnostics, ...normalized.diagnostics, ...existing.diagnostics, ...evaluatorDiagnostics(continuous, consecutiveWeeks, seasonal)].sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return {
    state: ACHIEVEMENT_ENGINE_STATES.evaluated,
    activationDate: activation.value,
    evaluationDate: evaluation.value,
    practitioners,
    candidates,
    inventories: inventoryResults,
    structuralContext: achievementInventoryStructuralContext(inventoryResults),
    evaluators: { continuous, consecutiveWeeks, seasonal },
    diagnostics,
  };
}

export const ACHIEVEMENT_EVALUATOR_STATES = Object.freeze({
  continuous: CONTINUOUS_EVALUATION_STATES,
  consecutiveWeeks: CONSECUTIVE_WEEKS_EVALUATION_STATES,
  seasonal: SEASONAL_EVALUATION_STATES,
});
