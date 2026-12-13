import {
  CONQUISTA_DEFINITION_IDS,
  MODELO_TEMPORADA_IDS,
  validateCatalogoConquistas,
  validateConquistaDefinition,
} from "./catalogo-conquistas.mjs";
import {
  evaluateContinuousConquistas,
} from "./avaliador-conquistas-continuas.mjs";
import {
  civilDay,
  civilWeekIdentity,
  evaluateConsecutiveWeeks,
} from "./avaliador-semanas-consecutivas.mjs";
import {
  evaluateConquistasSazonais,
} from "./avaliador-conquistas-temporada.mjs";
import {
  inventarioConquistasStructuralContext,
  incorporateConquistaCandidates,
} from "./inventario-conquistas.mjs";

export const CONQUISTA_ENGINE_STATES = Object.freeze({ evaluated: "evaluated", disabled: "disabled" });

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
const flattenRegistros = registros => Array.isArray(registros)
  ? registros
  : registros && typeof registros === "object"
    ? Object.entries(registros).flatMap(([studentName, entries]) => Array.isArray(entries) ? entries.map(entry => ({ studentName, ...entry })) : [])
    : [];

export function conquistaCandidateId({ practitionerId, definitionId, targetId }) {
  const parts = [practitionerId, definitionId, targetId].map(nonEmptyString);
  if (parts.some(value => !value)) throw new Error("candidate_identity_invalid");
  return `achievement-candidate-v1:${parts.map(encodeURIComponent).join(":")}`;
}

function conclusaoDate(registro) {
  const direct = civilDay(registro?.date);
  if (direct) return direct.value;
  return typeof registro?.completedAt === "string" ? civilDay(registro.completedAt.slice(0, 10))?.value || null : null;
}

function canonicalRegistros(registros, ativacao, evaluation) {
  const diagnostics = [], eligible = [], seen = new Set();
  const ordered = flattenRegistros(registros).map(registro => clone(registro)).sort((left, right) => stableJson(left ?? null).localeCompare(stableJson(right ?? null)));
  for (const registro of ordered) {
    const registroId = nonEmptyString(registro?.id);
    if (!registroId) { diagnostics.push(diagnostic("identity_missing")); continue; }
    if (seen.has(registroId)) { diagnostics.push(diagnostic("duplicate", { recordId: registroId })); continue; }
    seen.add(registroId);
    const practitionerId = nonEmptyString(registro?.studentId);
    if (!practitionerId) { diagnostics.push(diagnostic("stable_practitioner_identity_missing", { recordId: registroId })); continue; }
    if (registro.completed === false || (registro.status && registro.status !== "completed") || typeof registro.completedAt !== "string" || !Number.isFinite(Date.parse(registro.completedAt))) {
      diagnostics.push(diagnostic("workout_not_completed", { recordId: registroId }));
      continue;
    }
    const date = conclusaoDate(registro), civil = civilDay(date);
    if (!civil) { diagnostics.push(diagnostic("completion_date_invalid", { recordId: registroId })); continue; }
    if (civil.ordinal < ativacao.ordinal) { diagnostics.push(diagnostic("before_activation", { recordId: registroId })); continue; }
    if (civil.ordinal > evaluation.ordinal) { diagnostics.push(diagnostic("after_evaluation_date", { recordId: registroId })); continue; }
    eligible.push({ ...registro, id: registroId, studentId: practitionerId, date, completionDate: date });
  }
  eligible.sort((left, right) => left.completionDate.localeCompare(right.completionDate) || left.id.localeCompare(right.id));
  diagnostics.sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return { eligible, diagnostics };
}

function safeCatalogo(catalogo) {
  const diagnostics = validateCatalogoConquistas(catalogo).map(error => diagnostic("catalog_invalid", { error }));
  const definitions = [], seen = new Set();
  const ordered = (Array.isArray(catalogo?.definitions) ? catalogo.definitions : []).map(clone).sort((left, right) => Number(left?.displayOrder || 0) - Number(right?.displayOrder || 0) || String(left?.id || "").localeCompare(String(right?.id || "")) || stableJson(left).localeCompare(stableJson(right)));
  for (const definition of ordered) {
    const definitionId = nonEmptyString(definition?.id);
    if (definitionId && seen.has(definitionId)) { diagnostics.push(diagnostic("definition_duplicate", { definitionId })); continue; }
    const errors = validateConquistaDefinition(definition);
    if (errors.length) {
      for (const error of errors) diagnostics.push(diagnostic("definition_invalid", { definitionId, error }));
      continue;
    }
    seen.add(definitionId);
    definitions.push(definition);
  }
  diagnostics.sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return { catalog: { ...clone(catalogo), definitions }, definitions, diagnostics };
}

function makeCandidate({ practitionerId, definition, targetId, targetType, evaluator, unit, requiredValue, earnedAt, trigger }) {
  return {
    id: conquistaCandidateId({ practitionerId, definitionId: definition.id, targetId }),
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

function continuousCandidates(practitionerId, registros, catalogo, definitions, catalogoExercicios) {
  const candidates = [], emitted = new Set(), prefix = [];
  const active = definitions.filter(definition => definition.status === "active" && CONTINUOUS_RULES.has(definition.ruleKey));
  for (const registro of registros) {
    prefix.push(registro);
    const evaluation = evaluateContinuousConquistas({ catalog: catalogo, records: prefix, exerciseCatalog: catalogoExercicios });
    const progress = evaluation.practitioners.find(item => item.practitionerId === practitionerId);
    for (const definition of active) {
      const line = progress?.achievements.find(item => item.achievementId === definition.id);
      for (const marcoId of line?.reachedMilestoneIds || []) {
        const marco = definition.milestones.find(item => item.id === marcoId);
        const candidateId = conquistaCandidateId({ practitionerId, definitionId: definition.id, targetId: marcoId });
        if (!marco || emitted.has(candidateId)) continue;
        emitted.add(candidateId);
        candidates.push(makeCandidate({
          practitionerId,
          definition,
          targetId: marco.id,
          targetType: "milestone",
          evaluator: "continuous",
          unit: marco.unit,
          requiredValue: marco.value,
          earnedAt: registro.completionDate,
          trigger: { type: "workout", recordId: registro.id, date: registro.completionDate },
        }));
      }
    }
  }
  return candidates;
}

function consecutiveWeekCandidates(practitionerId, registros, catalogo, definitions) {
  const definition = definitions.find(item => item.id === CONQUISTA_DEFINITION_IDS.consecutiveWeeks && item.ruleKey === "weekly_streak" && item.status === "active");
  if (!definition) return [];
  const candidates = [], emitted = new Set(), prefix = [];
  for (const registro of registros) {
    prefix.push(registro);
    const evaluation = evaluateConsecutiveWeeks({ catalog: catalogo, records: prefix, evaluationDate: registro.completionDate });
    const progress = evaluation.practitioners.find(item => item.practitionerId === practitionerId);
    for (const marco of definition.milestones || []) {
      const candidateId = conquistaCandidateId({ practitionerId, definitionId: definition.id, targetId: marco.id });
      if (!progress || progress.bestStreak < marco.value || emitted.has(candidateId)) continue;
      emitted.add(candidateId);
      candidates.push(makeCandidate({
        practitionerId,
        definition,
        targetId: marco.id,
        targetType: "milestone",
        evaluator: "consecutive_weeks",
        unit: marco.unit,
        requiredValue: marco.value,
        earnedAt: registro.completionDate,
        trigger: { type: "week", weekId: civilWeekIdentity(registro.completionDate), firstEligibleWorkoutId: registro.id, date: registro.completionDate },
      }));
    }
  }
  return candidates;
}

function sazonalCandidates(practitioner, definitions) {
  const candidates = [];
  for (const edicao of practitioner?.seasons || []) {
    const definition = definitions.find(item => item.id === edicao.definitionId && item.status === "active");
    if (!definition || !edicao.mathematicallyCompleted) continue;
    candidates.push(makeCandidate({
      practitionerId: practitioner.practitionerId,
      definition,
      targetId: edicao.editionId,
      targetType: "season_edition",
      evaluator: "seasonal",
      unit: definition.storageUnit,
      requiredValue: 1,
      earnedAt: edicao.endDate,
      trigger: { type: "season_period", editionId: edicao.editionId, startDate: edicao.startDate, endDate: edicao.endDate },
    }));
  }
  for (const edicao of practitioner?.annualEditions || []) {
    const definition = definitions.find(item => item.id === edicao.definitionId && item.status === "active");
    if (!definition || !edicao.mathematicallyCompleted) continue;
    const spring = practitioner.seasons.find(item => item.definitionId === MODELO_TEMPORADA_IDS.spring && item.year === edicao.year);
    if (!spring?.endDate) continue;
    candidates.push(makeCandidate({
      practitionerId: practitioner.practitionerId,
      definition,
      targetId: edicao.editionId,
      targetType: "annual_edition",
      evaluator: "annual_seasons",
      unit: definition.storageUnit,
      requiredValue: edicao.requiredEditionIds.length,
      earnedAt: spring.endDate,
      trigger: { type: "annual_period", editionId: edicao.editionId, requiredEditionIds: [...edicao.requiredEditionIds], endDate: spring.endDate },
    }));
  }
  return candidates;
}

function sazonalMonthConclusaoDates(practitionerId, registros, catalogo) {
  const conclusaoDates = new Map(), prefix = [];
  for (const registro of registros) {
    prefix.push(registro);
    const evaluation = evaluateConquistasSazonais({ catalog: catalogo, records: prefix, evaluationDate: registro.completionDate });
    const practitioner = evaluation.practitioners.find(item => item.practitionerId === practitionerId);
    for (const edicao of practitioner?.seasons || []) for (const month of edicao.months || []) {
      const identity = `${edicao.editionId}|${month.id}`;
      if (month.completed && !conclusaoDates.has(identity)) conclusaoDates.set(identity, registro.completionDate);
    }
  }
  return conclusaoDates;
}

function temporadasWithConclusaoDates(temporadas, conclusaoDates) {
  return (temporadas || []).map(edicao => ({
    ...edicao,
    months: edicao.months.map(month => ({
      ...month,
      requirementMetAt: conclusaoDates.get(`${edicao.editionId}|${month.id}`) || null,
    })),
  }));
}

function inventarioDocuments(input) {
  return Array.isArray(input) ? input : input && typeof input === "object" ? Object.values(input) : [];
}

function inventarioIndex(input) {
  const diagnostics = [], index = new Map();
  const ordered = inventarioDocuments(input).map(clone).sort((left, right) => String(left?.practitionerId || "").localeCompare(String(right?.practitionerId || "")) || stableJson(left).localeCompare(stableJson(right)));
  for (const document of ordered) {
    const practitionerId = nonEmptyString(document?.practitionerId);
    if (!practitionerId) { diagnostics.push(diagnostic("inventory_practitioner_invalid")); continue; }
    if (index.has(practitionerId)) { diagnostics.push(diagnostic("inventory_document_duplicate", { practitionerId })); continue; }
    index.set(practitionerId, document);
  }
  return { index, diagnostics };
}

function evaluatorDiagnostics(continuous, semanal, sazonal) {
  return [
    ...continuous.diagnostics.map(item => ({ evaluator: "continuous", ...item })),
    ...semanal.diagnostics.map(item => ({ evaluator: "consecutive_weeks", ...item })),
    ...sazonal.diagnostics.map(item => ({ evaluator: "seasonal", ...item })),
  ].sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
}

export function evaluateConquistaEngine({ catalog: catalogo, records: registros = [], exerciseCatalog: catalogoExercicios = [], evaluationDate, inventories: inventarios = [] } = {}) {
  if (!catalogo?.evaluatorActivationDate) return {
    state: CONQUISTA_ENGINE_STATES.disabled,
    activationDate: null,
    evaluationDate: null,
    practitioners: [],
    candidates: [],
    inventories: [],
    structuralContext: inventarioConquistasStructuralContext([]),
    evaluators: {
      continuous: evaluateContinuousConquistas({ catalog: catalogo, records: [], exerciseCatalog: catalogoExercicios }),
      consecutiveWeeks: evaluateConsecutiveWeeks({ catalog: catalogo, records: [], evaluationDate }),
      seasonal: evaluateConquistasSazonais({ catalog: catalogo, records: [], evaluationDate }),
    },
    diagnostics: [],
  };
  const ativacao = civilDay(catalogo.evaluatorActivationDate);
  if (!ativacao) return { state:CONQUISTA_ENGINE_STATES.disabled,activationDate:null,evaluationDate:null,practitioners:[],candidates:[],inventories:[],structuralContext:inventarioConquistasStructuralContext([]),evaluators:null,diagnostics:[diagnostic("activation_date_invalid")] };
  const evaluation = civilDay(evaluationDate);
  if (!evaluation || evaluation.ordinal < ativacao.ordinal) return { state:CONQUISTA_ENGINE_STATES.disabled,activationDate:ativacao.value,evaluationDate:null,practitioners:[],candidates:[],inventories:[],structuralContext:inventarioConquistasStructuralContext([]),evaluators:null,diagnostics:[diagnostic("evaluation_date_invalid")] };

  const preparedCatalogo = safeCatalogo(catalogo);
  const normalized = canonicalRegistros(registros, ativacao, evaluation);
  const canonical = normalized.eligible;
  const continuous = evaluateContinuousConquistas({ catalog: preparedCatalogo.catalog, records: canonical, exerciseCatalog: catalogoExercicios });
  const consecutiveWeeks = evaluateConsecutiveWeeks({ catalog: preparedCatalogo.catalog, records: canonical, evaluationDate: evaluation.value });
  const sazonal = evaluateConquistasSazonais({ catalog: preparedCatalogo.catalog, records: canonical, evaluationDate: evaluation.value });
  const existing = inventarioIndex(inventarios);
  const alunoIds = new Set([...canonical.map(item => item.studentId), ...existing.index.keys()]);
  const candidates = [];
  for (const practitionerId of [...alunoIds].sort()) {
    const registrosAluno = canonical.filter(item => item.studentId === practitionerId);
    candidates.push(...continuousCandidates(practitionerId, registrosAluno, preparedCatalogo.catalog, preparedCatalogo.definitions, catalogoExercicios));
    candidates.push(...consecutiveWeekCandidates(practitionerId, registrosAluno, preparedCatalogo.catalog, preparedCatalogo.definitions));
    candidates.push(...sazonalCandidates(sazonal.practitioners.find(item => item.practitionerId === practitionerId), preparedCatalogo.definitions));
  }
  candidates.sort((left, right) => left.practitionerId.localeCompare(right.practitionerId) || left.earnedAt.localeCompare(right.earnedAt) || left.id.localeCompare(right.id));

  const inventarioResults = [], alunos = [];
  for (const practitionerId of [...alunoIds].sort()) {
    const alunoCandidates = candidates.filter(item => item.practitionerId === practitionerId);
    const incorporated = incorporateConquistaCandidates(existing.index.get(practitionerId), alunoCandidates, practitionerId);
    inventarioResults.push(incorporated.inventory);
    const continuousProgress = continuous.practitioners.find(item => item.practitionerId === practitionerId) || null;
    const semanalProgress = consecutiveWeeks.practitioners.find(item => item.practitionerId === practitionerId) || null;
    const sazonalProgress = sazonal.practitioners.find(item => item.practitionerId === practitionerId) || null;
    const registrosAluno = canonical.filter(item => item.studentId === practitionerId);
    const monthConclusaoDates = sazonalMonthConclusaoDates(practitionerId, registrosAluno, preparedCatalogo.catalog);
    const continuousLines = (continuousProgress?.achievements || []).filter(line => {
      const definition = preparedCatalogo.definitions.find(item => item.id === line.achievementId);
      return definition && CONTINUOUS_RULES.has(definition.ruleKey);
    });
    alunos.push({
      practitionerId,
      progress: {
        continuous: continuousLines,
        consecutiveWeeks: semanalProgress ? { currentStreak:semanalProgress.currentStreak,bestStreak:semanalProgress.bestStreak,achievement:semanalProgress.achievement,lastBreakWeekId:semanalProgress.lastBreakWeekId } : null,
        seasons: temporadasWithConclusaoDates(sazonalProgress?.seasons, monthConclusaoDates),
        annualEditions: sazonalProgress?.annualEditions || [],
        awaitingDataSource: [],
      },
      candidates: alunoCandidates,
      inventory: incorporated.inventory,
      diagnostics: [
        ...(continuousProgress?.diagnostics || []).map(item => ({ evaluator: "continuous", ...item })),
        ...(semanalProgress?.diagnostics || []).map(item => ({ evaluator: "consecutive_weeks", ...item })),
        ...(sazonalProgress?.diagnostics || []).map(item => ({ evaluator: "seasonal", ...item })),
        ...incorporated.diagnostics.map(item => ({ evaluator: "inventory", ...item })),
      ].sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
    });
  }
  const diagnostics = [...preparedCatalogo.diagnostics, ...normalized.diagnostics, ...existing.diagnostics, ...evaluatorDiagnostics(continuous, consecutiveWeeks, sazonal)].sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return {
    state: CONQUISTA_ENGINE_STATES.evaluated,
    activationDate: ativacao.value,
    evaluationDate: evaluation.value,
    practitioners: alunos,
    candidates,
    inventories: inventarioResults,
    structuralContext: inventarioConquistasStructuralContext(inventarioResults),
    evaluators: { continuous, consecutiveWeeks, seasonal: sazonal },
    diagnostics,
  };
}
