export const EXERCISE_LOADS_KEY = "rpg-terra-exercise-loads";

export function normalizeIdentity(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function practitionerMemoryId(practitioner) {
  return String(practitioner?.id || practitioner?.name || "").trim();
}

export function canonicalExerciseId(exercise) {
  if (exercise?.catalogExerciseId) return String(exercise.catalogExerciseId);
  return `legacy-exercise:${normalizeIdentity(exercise?.name)}`;
}

export function lastExecutedLoad(memory, practitionerId, exercise) {
  const entries = memory?.[practitionerId]?.[canonicalExerciseId(exercise)];
  return Array.isArray(entries) && entries[0]?.load ? String(entries[0].load) : "";
}

export function recordExecutedLoad(memory, practitionerId, exercise, load, recordedAt = new Date().toISOString()) {
  const value = String(load || "").trim();
  if (!practitionerId || !isValidExecutedLoad(value) || !Number.isFinite(Date.parse(recordedAt))) return memory;
  const exerciseId = canonicalExerciseId(exercise);
  const currentPractitioner = memory?.[practitionerId] || {};
  const previous = Array.isArray(currentPractitioner[exerciseId]) ? currentPractitioner[exerciseId] : [];
  const entry = { load: value, date: recordedAt.slice(0, 10), recordedAt };
  return {
    ...memory,
    [practitionerId]: {
      ...currentPractitioner,
      [exerciseId]: [entry, ...previous],
    },
  };
}

export function mergeHistoricalExecutedLoads(memory, practitionerId, historyEntries, exercises) {
  if (!practitionerId || !Array.isArray(historyEntries) || !Array.isArray(exercises)) return memory;
  const exerciseByCatalogId = new Map(exercises.filter(item => item?.catalogExerciseId).map(item => [String(item.catalogExerciseId), item]));
  const exerciseByName = new Map(exercises.map(item => [normalizeIdentity(item?.name), item]));
  const candidates = historyEntries.flatMap(entry => {
    const recordedAt = typeof entry?.completedAt === "string" && Number.isFinite(Date.parse(entry.completedAt)) ? entry.completedAt : null;
    const date = typeof entry?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : recordedAt?.slice(0, 10);
    if (!date) return [];
    return (entry.blocks || []).flatMap(block => (block.exercises || []).flatMap(historyExercise => {
      if (!isValidExecutedLoad(historyExercise?.load)) return [];
      const target = historyExercise?.catalogExerciseId
        ? exerciseByCatalogId.get(String(historyExercise.catalogExerciseId))
        : exerciseByName.get(normalizeIdentity(historyExercise?.name));
      if (!target) return [];
      return [{ exerciseId: canonicalExerciseId(target), load: String(historyExercise.load).trim(), date, ...(recordedAt ? { recordedAt } : {}) }];
    }));
  }).sort((left, right) => `${left.recordedAt || left.date}`.localeCompare(`${right.recordedAt || right.date}`));
  if (!candidates.length) return memory;

  const currentPractitioner = memory?.[practitionerId] || {};
  const nextPractitioner = { ...currentPractitioner };
  let changed = false;
  for (const [exerciseId, exerciseCandidates] of Object.entries(Object.groupBy(candidates, item => item.exerciseId))) {
    const previous = Array.isArray(currentPractitioner[exerciseId]) ? currentPractitioner[exerciseId] : [];
    const next = [...previous];
    const consumedLegacy = new Set();
    for (const candidate of exerciseCandidates || []) {
      const exactExists = candidate.recordedAt && next.some(entry => entry.recordedAt === candidate.recordedAt && entry.load === candidate.load);
      if (exactExists) continue;
      const legacyIndex = next.findIndex((entry, index) => !entry.recordedAt && !consumedLegacy.has(index) && entry.date === candidate.date && entry.load === candidate.load);
      if (legacyIndex >= 0) {
        consumedLegacy.add(legacyIndex);
        continue;
      }
      next.push(candidate);
      changed = true;
    }
    next.sort((left, right) => `${right.recordedAt || `${right.date}T00:00:00`}`.localeCompare(`${left.recordedAt || `${left.date}T00:00:00`}`));
    nextPractitioner[exerciseId] = next;
  }
  return changed ? { ...memory, [practitionerId]: nextPractitioner } : memory;
}

export function isValidExecutedLoad(load) {
  const match = String(load || "").trim().match(/^(\d+(?:[.,]\d+)?)(?:\s+\S.*)?$/);
  if (!match) return false;
  const value = Number(match[1].replace(",", "."));
  return Number.isFinite(value) && value > 0;
}

function isCompletedHistoryEntry(entry) {
  if (!entry || typeof entry !== "object" || !entry.completedAt) return false;
  if (!entry.status) return true;
  return ["completed", "complete", "concluido", "concluida"].includes(normalizeIdentity(entry.status));
}

function exerciseMatchesHistory(historyExercise, exercise) {
  const targetId = exercise?.catalogExerciseId ? String(exercise.catalogExerciseId) : "";
  const historyId = historyExercise?.catalogExerciseId ? String(historyExercise.catalogExerciseId) : "";
  if (historyId) return Boolean(targetId) && historyId === targetId;
  const historyName = normalizeIdentity(historyExercise?.name);
  return Boolean(historyName) && historyName === normalizeIdentity(exercise?.name);
}

export function latestExecutedLoadFromHistory(entries, exercise) {
  if (!Array.isArray(entries)) return "";
  const candidates = entries.flatMap(entry => {
    if (!isCompletedHistoryEntry(entry)) return [];
    const completedAt = Date.parse(entry.completedAt);
    if (!Number.isFinite(completedAt)) return [];
    return (entry.blocks || []).flatMap(block =>
      (block.exercises || [])
        .filter(historyExercise => exerciseMatchesHistory(historyExercise, exercise))
        .filter(historyExercise => isValidExecutedLoad(historyExercise.load))
        .map(historyExercise => ({ load: String(historyExercise.load).trim(), completedAt })),
    );
  });
  candidates.sort((left, right) => right.completedAt - left.completedAt);
  return candidates[0]?.load || "";
}

export function stageExecutedLoad(pending, exercise, load) {
  const value = String(load || "").trim();
  return { ...pending, [canonicalExerciseId(exercise)]: value };
}

export function commitExecutedLoads(memory, practitionerId, pending, exercises, date) {
  if (!practitionerId || !pending || Object.keys(pending).length === 0) return memory;
  const current = memory?.[practitionerId] || {};
  const nextPractitioner = { ...current };
  for (const exercise of exercises) {
    const exerciseId = canonicalExerciseId(exercise);
    const load = String(pending[exerciseId] || "").trim();
    if (!load) continue;
    const previous = Array.isArray(current[exerciseId]) ? current[exerciseId] : [];
    if (previous[0]?.load === load && previous[0]?.date === date) continue;
    nextPractitioner[exerciseId] = [{ load, date }, ...previous];
  }
  return { ...memory, [practitionerId]: nextPractitioner };
}

export function migrateLegacyExerciseLoads(memory, practitioners, exercises) {
  if (!memory || typeof memory !== "object") return {};
  const names = new Map((practitioners || []).map(item => [item.name, practitionerMemoryId(item)]));
  const catalogIds = new Map((exercises || []).map(item => [normalizeIdentity(item.name), item.id]));
  const knownExerciseIds = new Set((exercises || []).map(item => String(item.id)));
  const migrated = {};
  for (const [legacyPractitioner, loads] of Object.entries(memory)) {
    const practitionerId = names.get(legacyPractitioner) || legacyPractitioner;
    const nextLoads = {};
    for (const [legacyExercise, entries] of Object.entries(loads || {})) {
      const normalized = normalizeIdentity(legacyExercise);
      const exerciseId = knownExerciseIds.has(legacyExercise) || legacyExercise.startsWith("legacy-exercise:")
        ? legacyExercise
        : catalogIds.get(normalized) || `legacy-exercise:${normalized}`;
      nextLoads[exerciseId] = Array.isArray(entries) ? entries : [];
    }
    migrated[practitionerId] = { ...(migrated[practitionerId] || {}), ...nextLoads };
  }
  return migrated;
}
