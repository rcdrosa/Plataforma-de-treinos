import { completedBlocosTreino, conclusaoBlocoTreino } from "./conclusao-parcial-treino.mjs";
import {
  clearCompletedFreeTreinoSelection,
  recommendedTreinoId,
  selectedOrRecommendedTreinoId,
  letraTreinoForId,
  prescricaoTreinoSignature,
} from "./selecao-treino-livre.mjs";
import { textoDocumentoPorAluno } from "../alunos/chave-aluno.mjs";
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";
import { criadorParaNovoTreino, podeEditarTreino } from "./autoria-treino.mjs";

export const BIBLIOTECA_TREINOS_KEY = "terra-biblioteca-treinos";
export const QUARENTENA_TREINOS_KEY = "terra-treinos-quarentena-v1";
export const TREINO_ARCHIVE_SNAPSHOTS_KEY = "terra-treinos-arquivados-v1";
export const PENDING_BIBLIOTECA_MUTATION_KEY = "terra-pendente-biblioteca-treinos-v1";
export const REGISTRO_FREQUENCIA_KEY = "terra-registro-frequencia";
export const HISTORICO_TREINOS_KEY = "terra-historico-treinos";
export const PLANOS_CICLO_KEY = "terra-planos-ciclo";
export const PENDING_CONCLUSAO_KEY = "terra-pendente-conclusao-treino-v1";
export const CARGAS_EXERCICIO_KEY = "terra-exercicios-cargas";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

const sourceCargaKeys = new Set([
  "defaultload",
  "load",
  "weight",
  "peso",
  "carga",
  "prescribedload",
  "prescribedweight",
  "sourceload",
]);

export function removeTreinoSourceCargas(workout) {
  const normalized = clone(workout);
  normalized.blocks = (normalized.blocks || []).map(bloco => ({
    ...bloco,
    exercises: (bloco.exercises || []).map(exercicio => Object.fromEntries(
      Object.entries(exercicio).filter(([key]) => !sourceCargaKeys.has(key.toLowerCase()))
    )),
  }));
  return normalized;
}

/** C14: a cópia é um treino novo, de quem copiou (sem autor conhecido, conta como do professor administrador). */
function marcarCriadorNovo(treino, autor) {
  const criador = criadorParaNovoTreino(autor);
  if (criador) treino.createdById = criador;
  else delete treino.createdById;
  return treino;
}

/** @param {{ role?: string, id?: string }} [autor] */
export function duplicateModeloTreino(biblioteca, sourceId, makeId, autor = undefined) {
  const storedSource = biblioteca.find(workout => workout.id === sourceId);
  if (!storedSource) return null;
  const source = removeTreinoSourceCargas(storedSource);
  const copy = marcarCriadorNovo({
    ...clone(source),
    id: makeId("workout"),
    name: `${source.name} — Cópia`,
    blocks: source.blocks.map(bloco => ({
      ...clone(bloco),
      id: makeId("block"),
      exercises: bloco.exercises.map(exercicio => ({ ...clone(exercicio), id: makeId("exercise") })),
    })),
  }, autor);
  return { copy, library: [...biblioteca.map(removeTreinoSourceCargas), copy] };
}

export function persistBibliotecaTreinos(storage, biblioteca) {
  const serialized = JSON.stringify(biblioteca.map(removeTreinoSourceCargas));
  storage.setItem(BIBLIOTECA_TREINOS_KEY, serialized);
  if (storage.getItem(BIBLIOTECA_TREINOS_KEY) !== serialized) {
    throw new Error("workout-library-persistence-not-confirmed");
  }
}

export function matchesPermanentDeleteConfirmation(value) {
  return String(value).trim() === "excluir";
}

export function normalizeUniversalTreino(workout, makeId, preserveLegacy = false) {
  const universal = removeTreinoSourceCargas(workout);
  if (!preserveLegacy) {
    delete universal.assignmentType;
    delete universal.target;
  }
  return {
    ...universal,
    id: universal.id || makeId("workout"),
    name: String(universal.name || "").trim(),
    blocks: universal.blocks.map(bloco => ({
      ...bloco,
      id: bloco.id || makeId("block"),
      name: String(bloco.name || "").trim(),
      rounds: Math.max(1, Number(bloco.rounds) || 1),
      exercises: bloco.exercises.map(exercicio => ({
        ...exercicio,
        id: exercicio.id || makeId("exercise"),
        name: String(exercicio.name || "").trim(),
        repetitions: String(exercicio.repetitions || "").trim(),
      })),
    })),
  };
}

/**
 * C14: com `autor`, só grava quem pode editar o treino guardado (o criador ou o professor administrador) e o treino
 * novo guarda quem o criou. Editar nunca troca o criador: vale o que está guardado (treino antigo sem o campo fica sem).
 * @param {{ role?: string, id?: string }} [autor]
 */
export function saveTreinoToBiblioteca(biblioteca, draft, makeId, autor = undefined) {
  const normalizedBiblioteca = biblioteca.map(removeTreinoSourceCargas);
  const existingIndex = normalizedBiblioteca.findIndex(item => item.id === draft.id);
  const existing = existingIndex >= 0 ? normalizedBiblioteca[existingIndex] : null;
  if (existing && autor && !podeEditarTreino(autor, existing)) throw new Error("workout-edit-forbidden");
  const workout = normalizeUniversalTreino(draft, makeId, existingIndex >= 0);
  if (existing) {
    if (Object.hasOwn(existing, "createdById")) workout.createdById = existing.createdById;
    else delete workout.createdById;
  } else if (autor) {
    marcarCriadorNovo(workout, autor);
  }
  return {
    workout,
    library: existingIndex >= 0
      ? normalizedBiblioteca.map(item => item.id === workout.id ? workout : item)
      : [...normalizedBiblioteca, workout],
  };
}

/** @param {{ role?: string, id?: string }} [autor] */
export function saveTreinoToStorage(storage, draft, makeId, fallbackBiblioteca = [], autor = undefined) {
  const raw = storage.getItem(BIBLIOTECA_TREINOS_KEY);
  let biblioteca = fallbackBiblioteca;
  if (raw) {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("invalid-workout-library");
    biblioteca = parsed;
  }
  if (draft.id && !biblioteca.some(item => item.id === draft.id)) {
    throw new Error("archived-or-missing-workout");
  }
  const result = saveTreinoToBiblioteca(biblioteca, draft, makeId, autor);
  persistBibliotecaTreinos(storage, result.library);
  const persisted = JSON.parse(storage.getItem(BIBLIOTECA_TREINOS_KEY) || "null");
  const persistedTreino = Array.isArray(persisted)
    ? persisted.find(item => item.id === result.workout.id)
    : null;
  if (!persistedTreino || JSON.stringify(persistedTreino) !== JSON.stringify(result.workout)) {
    throw new Error("workout-update-not-confirmed");
  }
  return { ...result, library: persisted, workout: persistedTreino };
}

const treinoNomeCollator = new Intl.Collator("pt-BR", { sensitivity: "base", usage: "sort" });

export function sortTreinosForDisplay(biblioteca) {
  return [...biblioteca].sort((a, b) =>
    treinoNomeCollator.compare(String(a.name || ""), String(b.name || ""))
    || String(a.id || "").localeCompare(String(b.id || ""), "pt-BR")
  );
}

export function snapshotTreinosPrescricao(biblioteca, treinoIds) {
  return Object.fromEntries(treinoIds.map(id => {
    const workout = biblioteca.find(item => item.id === id);
    return workout ? [id, removeTreinoSourceCargas(workout)] : null;
  }).filter(Boolean));
}

function readArchiveSnapshots(storage) {
  const raw = storage.getItem(TREINO_ARCHIVE_SNAPSHOTS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function commitBibliotecaMutation(storage, biblioteca, quarentena, snapshots = readArchiveSnapshots(storage)) {
  const journal = { library: biblioteca, quarantine: quarentena, snapshots };
  storage.setItem(PENDING_BIBLIOTECA_MUTATION_KEY, JSON.stringify(journal));
  storage.setItem(BIBLIOTECA_TREINOS_KEY, JSON.stringify(biblioteca));
  storage.setItem(QUARENTENA_TREINOS_KEY, JSON.stringify(quarentena));
  storage.setItem(TREINO_ARCHIVE_SNAPSHOTS_KEY, JSON.stringify(snapshots));
  storage.removeItem(PENDING_BIBLIOTECA_MUTATION_KEY);
}

export function recoverPendingBibliotecaMutation(storage) {
  const raw = storage.getItem(PENDING_BIBLIOTECA_MUTATION_KEY);
  if (!raw) return false;
  const journal = JSON.parse(raw);
  storage.setItem(BIBLIOTECA_TREINOS_KEY, JSON.stringify(journal.library));
  storage.setItem(QUARENTENA_TREINOS_KEY, JSON.stringify(journal.quarantine));
  storage.setItem(TREINO_ARCHIVE_SNAPSHOTS_KEY, JSON.stringify(journal.snapshots || {}));
  storage.removeItem(PENDING_BIBLIOTECA_MUTATION_KEY);
  return true;
}

// Qualquer treino pode ser arquivado e, depois, excluído de vez (não existe mais treino "essencial").
export function archiveTreino(storage, biblioteca, quarentena, treinoId, archivedAt) {
  const storedTreino = biblioteca.find(item => item.id === treinoId);
  if (!storedTreino) return { applied: false, reason: "not-found", library: biblioteca, quarantine: quarentena };
  const workout = removeTreinoSourceCargas(storedTreino);
  if (quarentena.some(item => item.workout.id === treinoId)) return { applied: false, reason: "already-archived", library: biblioteca, quarantine: quarentena };
  const result = {
    applied: true,
    library: biblioteca.filter(item => item.id !== treinoId).map(removeTreinoSourceCargas),
    quarantine: [...quarentena, { workout: clone(workout), archivedAt }],
    snapshots: { ...readArchiveSnapshots(storage), [treinoId]: clone(workout) },
  };
  commitBibliotecaMutation(storage, result.library, result.quarantine, result.snapshots);
  return result;
}

export function restoreTreino(storage, biblioteca, quarentena, treinoId) {
  const archived = quarentena.find(item => item.workout.id === treinoId);
  if (!archived) return { applied: false, reason: "not-found", library: biblioteca, quarantine: quarentena };
  if (biblioteca.some(item => item.id === treinoId)) return { applied: false, reason: "id-conflict", library: biblioteca, quarantine: quarentena };
  const result = {
    applied: true,
    library: [...biblioteca.map(removeTreinoSourceCargas), removeTreinoSourceCargas(archived.workout)],
    quarantine: quarentena.filter(item => item.workout.id !== treinoId),
    snapshots: readArchiveSnapshots(storage),
  };
  commitBibliotecaMutation(storage, result.library, result.quarantine, result.snapshots);
  return result;
}

export function permanentlyDeleteTreino(storage, biblioteca, quarentena, treinoId, confirmation) {
  const archived = quarentena.find(item => item.workout.id === treinoId);
  if (!archived) return { applied: false, reason: "not-found", library: biblioteca, quarantine: quarentena };
  // Registros arquivados antes deste lote podem trazer `essential: true`; o campo é ignorado (nenhum treino é protegido).
  if (!matchesPermanentDeleteConfirmation(confirmation)) return { applied: false, reason: "confirmation", library: biblioteca, quarantine: quarentena };
  const result = {
    applied: true,
    library: biblioteca,
    quarantine: quarentena.filter(item => item.workout.id !== treinoId),
    snapshots: readArchiveSnapshots(storage),
  };
  commitBibliotecaMutation(storage, result.library, result.quarantine, result.snapshots);
  return result;
}

export function conclusaoExecutionId(studentName, plan, treinoId, executionId) {
  const student = studentName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const prescricao = plan.updatedAt || plan.assignedAt;
  if (typeof executionId === "string" && executionId.trim()) return `completion-${student}-${encodeURIComponent(prescricao)}-${treinoId}-${encodeURIComponent(executionId.trim())}`;
  return `completion-${student}-${encodeURIComponent(prescricao)}-${plan.completed.length}-${treinoId}`;
}

export function createConclusaoTreino({
  studentName,
  workout,
  workoutTier: nivelTreino,
  plan,
  letter: letra,
  sequence: sequencia,
  date,
  completedAt,
  blocks: blocos,
  trainingLog: registroFrequencia,
  workoutHistory: historicoTreinos,
  cyclePlans: planosCiclo,
  executionId,
  practitionerId,
  allowCompletedCycleRepeat: allowCompletedCicloRepeat = false,
  prescriptionSignature: prescricaoSignature,
  expectedCompletedCount,
  hadCoffee: hadCafe = false,
  hadTea: hadCha = false,
  completedBlockIds: completedBlocoIds,
}) {
  // Os mapas são guardados pelo ID do aluno (Parte B); o nome vai no registro só como rótulo.
  // Sem id (perfil antigo sem cadastro) cai no nome, e a migração da carga resolve depois.
  const chaveAluno = practitionerId || studentName;
  const id = conclusaoExecutionId(chaveAluno, plan, workout.id, executionId);
  const existingEntries = propriaDe(historicoTreinos, chaveAluno) || [];
  if (existingEntries.some(entry => entry.id === id)) {
    return { applied: false, id, trainingLog: registroFrequencia, workoutHistory: historicoTreinos, cyclePlans: planosCiclo };
  }
  // C5: sem prescrição não há treino a concluir (não existe mais plano padrão).
  if (!Array.isArray(plan.workoutIds) || plan.workoutIds.length === 0) {
    return { applied: false, id, reason: "no-prescription", trainingLog: registroFrequencia, workoutHistory: historicoTreinos, cyclePlans: planosCiclo };
  }
  if (plan.completed.length >= plan.totalCycles * plan.workoutIds.length && allowCompletedCicloRepeat !== true) {
    return { applied: false, id, reason: "cycle-complete", trainingLog: registroFrequencia, workoutHistory: historicoTreinos, cyclePlans: planosCiclo };
  }
  if (Number.isInteger(expectedCompletedCount) && expectedCompletedCount !== plan.completed.length) {
    return { applied: false, id, reason: "stale-workout", trainingLog: registroFrequencia, workoutHistory: historicoTreinos, cyclePlans: planosCiclo };
  }
  if (!plan.workoutIds.includes(workout.id)) {
    return { applied: false, id, reason: "workout-not-prescribed", trainingLog: registroFrequencia, workoutHistory: historicoTreinos, cyclePlans: planosCiclo };
  }
  if (prescricaoSignature && prescricaoTreinoSignature(practitionerId, plan) !== prescricaoSignature) {
    return { applied: false, id, reason: "stale-workout", trainingLog: registroFrequencia, workoutHistory: historicoTreinos, cyclePlans: planosCiclo };
  }
  const expectedTreinoId = practitionerId
    ? selectedOrRecommendedTreinoId({ id: practitionerId }, plan)
    : recommendedTreinoId(plan);
  if (expectedTreinoId !== workout.id) {
    return { applied: false, id, reason: "stale-workout", trainingLog: registroFrequencia, workoutHistory: historicoTreinos, cyclePlans: planosCiclo };
  }
  const actualLetra = letraTreinoForId(plan, workout.id);
  const conclusaoBloco = conclusaoBlocoTreino(workout.blocks || [], Array.isArray(completedBlocoIds) ? completedBlocoIds : (workout.blocks || []).map(bloco => bloco.id));
  if (Array.isArray(completedBlocoIds) && conclusaoBloco.completedBlockIds.length === 0) {
    return { applied: false, id, reason: "no-completed-blocks", trainingLog: registroFrequencia, workoutHistory: historicoTreinos, cyclePlans: planosCiclo };
  }
  const recordedBlocos = completedBlocosTreino(blocos, conclusaoBloco.completedBlockIds);
  const entry = {
    id,
    executionId:typeof executionId === "string" && executionId.trim() ? executionId.trim() : undefined,
    studentId: practitionerId || studentName,
    studentName,
    date,
    completedAt,
    workoutId: workout.id,
    workoutName: workout.name,
    workoutTier: nivelTreino,
    letter: actualLetra === "?" ? letra : actualLetra,
    sequence: sequencia,
    cycleNumber: Math.floor(plan.completed.length / Math.max(1, plan.workoutIds.length)) + 1,
    cyclePosition: plan.completed.length,
    prescriptionAssignedAt: plan.assignedAt,
    xpGranted: 900,
    hadCoffee: hadCafe === true,
    hadTea: hadCha === true,
    ...(conclusaoBloco.kind === "partial" ? { completionStatus: "partial", totalBlockCount: conclusaoBloco.totalBlockCount, completedBlockIds: conclusaoBloco.completedBlockIds, incompleteBlockIds: conclusaoBloco.incompleteBlockIds, incompleteBlocks: conclusaoBloco.incompleteBlocks.map(bloco => ({ id:bloco.id, name:bloco.name })) } : {}),
    blocks: clone(recordedBlocos),
  };
  const conclusao = {
    workout: actualLetra === "?" ? letra : actualLetra,
    workoutId: workout.id,
    workoutName: workout.name,
    date,
    historyEntryId: id,
  };
  const selectionClearedPlan = practitionerId
    ? clearCompletedFreeTreinoSelection({ id: practitionerId }, plan, workout.id)
    : plan;
  const nextPlan = { ...selectionClearedPlan, completed: [...plan.completed, conclusao] };
  return {
    applied: true,
    id,
    entry,
    trainingLog: { ...registroFrequencia, [chaveAluno]: [...(propriaDe(registroFrequencia, chaveAluno) || []), date] },
    workoutHistory: { ...historicoTreinos, [chaveAluno]: [...existingEntries, entry] },
    cyclePlans: { ...planosCiclo, [chaveAluno]: nextPlan },
  };
}

/** Texto de um mapa por aluno preservando o que estiver em pendentesPorNome (Parte B). */
function textoMapaAluno(storage, chave, mapa) {
  return typeof storage.getItem === "function" ? textoDocumentoPorAluno(storage, chave, mapa) : JSON.stringify(mapa);
}

export function commitConclusaoTreino(storage, result, cargasExercicio) {
  if (!result.applied) return false;
  const journal = {
    trainingLog: result.trainingLog,
    workoutHistory: result.workoutHistory,
    cyclePlans: result.cyclePlans,
    ...(cargasExercicio ? { exerciseLoads: cargasExercicio } : {}),
  };
  const keys = [REGISTRO_FREQUENCIA_KEY, HISTORICO_TREINOS_KEY, PLANOS_CICLO_KEY, ...(journal.exerciseLoads ? [CARGAS_EXERCICIO_KEY] : [])];
  const previous = typeof storage.getItem === "function"
    ? new Map(keys.map(key => [key, storage.getItem(key)]))
    : null;
  try {
    storage.setItem(PENDING_CONCLUSAO_KEY, JSON.stringify(journal));
    storage.setItem(REGISTRO_FREQUENCIA_KEY, textoMapaAluno(storage, REGISTRO_FREQUENCIA_KEY, journal.trainingLog));
    storage.setItem(HISTORICO_TREINOS_KEY, textoMapaAluno(storage, HISTORICO_TREINOS_KEY, journal.workoutHistory));
    storage.setItem(PLANOS_CICLO_KEY, textoMapaAluno(storage, PLANOS_CICLO_KEY, journal.cyclePlans));
    if (journal.exerciseLoads) storage.setItem(CARGAS_EXERCICIO_KEY, textoMapaAluno(storage, CARGAS_EXERCICIO_KEY, journal.exerciseLoads));
    storage.removeItem(PENDING_CONCLUSAO_KEY);
  } catch (error) {
    if (previous) {
      for (const [key, value] of previous) {
        try { if (value === null) storage.removeItem(key); else storage.setItem(key, value); } catch { /* melhor esforço */ }
      }
      try { storage.removeItem(PENDING_CONCLUSAO_KEY); } catch { /* melhor esforço */ }
    }
    throw error;
  }
  return true;
}

export function recoverPendingConclusaoTreino(storage) {
  const raw = storage.getItem(PENDING_CONCLUSAO_KEY);
  if (!raw) return false;
  const journal = JSON.parse(raw);
  storage.setItem(REGISTRO_FREQUENCIA_KEY, textoMapaAluno(storage, REGISTRO_FREQUENCIA_KEY, journal.trainingLog));
  storage.setItem(HISTORICO_TREINOS_KEY, textoMapaAluno(storage, HISTORICO_TREINOS_KEY, journal.workoutHistory));
  storage.setItem(PLANOS_CICLO_KEY, textoMapaAluno(storage, PLANOS_CICLO_KEY, journal.cyclePlans));
  if (journal.exerciseLoads) storage.setItem(CARGAS_EXERCICIO_KEY, textoMapaAluno(storage, CARGAS_EXERCICIO_KEY, journal.exerciseLoads));
  storage.removeItem(PENDING_CONCLUSAO_KEY);
  return true;
}
