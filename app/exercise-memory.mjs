export const CARGAS_EXERCICIO_KEY = "terra-exercicios-cargas";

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

export function canonicalExercicioId(exercicio) {
  if (exercicio?.catalogExerciseId) return String(exercicio.catalogExerciseId);
  return `legacy-exercise:${normalizeIdentity(exercicio?.name)}`;
}

export function lastExecutedCarga(memory, practitionerId, exercicio) {
  const entries = memory?.[practitionerId]?.[canonicalExercicioId(exercicio)];
  return Array.isArray(entries) && entries[0]?.load ? String(entries[0].load) : "";
}

export function registroExecutedCarga(memory, practitionerId, exercicio, load, recordedAt = new Date().toISOString()) {
  const value = String(load || "").trim();
  if (!practitionerId || !isValidExecutedCarga(value) || !Number.isFinite(Date.parse(recordedAt))) return memory;
  const exercicioId = canonicalExercicioId(exercicio);
  const currentAluno = memory?.[practitionerId] || {};
  const previous = Array.isArray(currentAluno[exercicioId]) ? currentAluno[exercicioId] : [];
  const entry = { load: value, date: recordedAt.slice(0, 10), recordedAt };
  return {
    ...memory,
    [practitionerId]: {
      ...currentAluno,
      [exercicioId]: [entry, ...previous],
    },
  };
}

export function mergeHistoricalExecutedCargas(memory, practitionerId, historicoEntries, exercicios) {
  if (!practitionerId || !Array.isArray(historicoEntries) || !Array.isArray(exercicios)) return memory;
  const exercicioByCatalogoId = new Map(exercicios.filter(item => item?.catalogExerciseId).map(item => [String(item.catalogExerciseId), item]));
  const exercicioByName = new Map(exercicios.map(item => [normalizeIdentity(item?.name), item]));
  const candidates = historicoEntries.flatMap(entry => {
    const recordedAt = typeof entry?.completedAt === "string" && Number.isFinite(Date.parse(entry.completedAt)) ? entry.completedAt : null;
    const date = typeof entry?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : recordedAt?.slice(0, 10);
    if (!date) return [];
    return (entry.blocks || []).flatMap(bloco => (bloco.exercises || []).flatMap(exercicioHistorico => {
      if (!isValidExecutedCarga(exercicioHistorico?.load)) return [];
      const target = exercicioHistorico?.catalogExerciseId
        ? exercicioByCatalogoId.get(String(exercicioHistorico.catalogExerciseId))
        : exercicioByName.get(normalizeIdentity(exercicioHistorico?.name));
      if (!target) return [];
      return [{ exerciseId: canonicalExercicioId(target), load: String(exercicioHistorico.load).trim(), date, ...(recordedAt ? { recordedAt } : {}) }];
    }));
  }).sort((left, right) => `${left.recordedAt || left.date}`.localeCompare(`${right.recordedAt || right.date}`));
  if (!candidates.length) return memory;

  const currentAluno = memory?.[practitionerId] || {};
  const nextAluno = { ...currentAluno };
  let changed = false;
  for (const [exercicioId, exercicioCandidates] of Object.entries(Object.groupBy(candidates, item => item.exerciseId))) {
    const previous = Array.isArray(currentAluno[exercicioId]) ? currentAluno[exercicioId] : [];
    const next = [...previous];
    const consumedLegacy = new Set();
    for (const candidate of exercicioCandidates || []) {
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
    nextAluno[exercicioId] = next;
  }
  return changed ? { ...memory, [practitionerId]: nextAluno } : memory;
}

export function isValidExecutedCarga(load) {
  const match = String(load || "").trim().match(/^(\d+(?:[.,]\d+)?)(?:\s+\S.*)?$/);
  if (!match) return false;
  const value = Number(match[1].replace(",", "."));
  return Number.isFinite(value) && value > 0;
}

function isCompletedHistoricoEntry(entry) {
  if (!entry || typeof entry !== "object" || !entry.completedAt) return false;
  if (!entry.status) return true;
  return ["completed", "complete", "concluido", "concluida"].includes(normalizeIdentity(entry.status));
}

function exercicioMatchesHistorico(exercicioHistorico, exercicio) {
  const targetId = exercicio?.catalogExerciseId ? String(exercicio.catalogExerciseId) : "";
  const historicoId = exercicioHistorico?.catalogExerciseId ? String(exercicioHistorico.catalogExerciseId) : "";
  if (historicoId) return Boolean(targetId) && historicoId === targetId;
  const historicoNome = normalizeIdentity(exercicioHistorico?.name);
  return Boolean(historicoNome) && historicoNome === normalizeIdentity(exercicio?.name);
}

export function latestExecutedCargaFromHistorico(entries, exercicio) {
  if (!Array.isArray(entries)) return "";
  const candidates = entries.flatMap(entry => {
    if (!isCompletedHistoricoEntry(entry)) return [];
    const completedAt = Date.parse(entry.completedAt);
    if (!Number.isFinite(completedAt)) return [];
    return (entry.blocks || []).flatMap(bloco =>
      (bloco.exercises || [])
        .filter(exercicioHistorico => exercicioMatchesHistorico(exercicioHistorico, exercicio))
        .filter(exercicioHistorico => isValidExecutedCarga(exercicioHistorico.load))
        .map(exercicioHistorico => ({ load: String(exercicioHistorico.load).trim(), completedAt })),
    );
  });
  candidates.sort((left, right) => right.completedAt - left.completedAt);
  return candidates[0]?.load || "";
}

export function stageExecutedCarga(pending, exercicio, load) {
  const value = String(load || "").trim();
  return { ...pending, [canonicalExercicioId(exercicio)]: value };
}

export function commitExecutedCargas(memory, practitionerId, pending, exercicios, date) {
  if (!practitionerId || !pending || Object.keys(pending).length === 0) return memory;
  const current = memory?.[practitionerId] || {};
  const nextAluno = { ...current };
  for (const exercicio of exercicios) {
    const exercicioId = canonicalExercicioId(exercicio);
    const load = String(pending[exercicioId] || "").trim();
    if (!load) continue;
    const previous = Array.isArray(current[exercicioId]) ? current[exercicioId] : [];
    if (previous[0]?.load === load && previous[0]?.date === date) continue;
    nextAluno[exercicioId] = [{ load, date }, ...previous];
  }
  return { ...memory, [practitionerId]: nextAluno };
}

export function migrateLegacyCargasExercicio(memory, alunos, exercicios) {
  if (!memory || typeof memory !== "object") return {};
  const names = new Map((alunos || []).map(item => [item.name, practitionerMemoryId(item)]));
  const catalogoIds = new Map((exercicios || []).map(item => [normalizeIdentity(item.name), item.id]));
  const knownExercicioIds = new Set((exercicios || []).map(item => String(item.id)));
  const migrated = {};
  for (const [legacyAluno, cargas] of Object.entries(memory)) {
    const practitionerId = names.get(legacyAluno) || legacyAluno;
    const nextCargas = {};
    for (const [legacyExercicio, entries] of Object.entries(cargas || {})) {
      const normalized = normalizeIdentity(legacyExercicio);
      const exercicioId = knownExercicioIds.has(legacyExercicio) || legacyExercicio.startsWith("legacy-exercise:")
        ? legacyExercicio
        : catalogoIds.get(normalized) || `legacy-exercise:${normalized}`;
      nextCargas[exercicioId] = Array.isArray(entries) ? entries : [];
    }
    migrated[practitionerId] = { ...(migrated[practitionerId] || {}), ...nextCargas };
  }
  return migrated;
}
