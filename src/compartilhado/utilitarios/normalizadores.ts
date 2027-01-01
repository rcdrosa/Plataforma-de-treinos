// Normalizadores: transformam o que vem do localStorage/API (formatos antigos incluídos) no formato atual.
import { normalizeExercicioCatalogo } from "../../funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { canonicalExercicioId, lastExecutedCarga, latestExecutedCargaFromHistorico } from "../../funcionalidades/exercicios/memoria-exercicio.mjs";
import { lateralidadeExercicio, formatPrescricaoExercicio, prescricaoMode, prescricaoUnit } from "../../funcionalidades/treinos/prescricao-exercicio.mjs";
import { resolveHistoricalExercicioTechnicalIdentity } from "../../funcionalidades/gamificacao/compatibilidade-historico-conquistas.mjs";
import { removeTreinoSourceCargas } from "../../funcionalidades/treinos/operacoes-treino.mjs";
import { historicalNivelTreino } from "../../funcionalidades/treinos/niveis-treino.mjs";
import { normalizeXpPerfil } from "../../funcionalidades/gamificacao/progressao-xp.mjs";
import { limparPerfilAluno } from "../../funcionalidades/alunos/dados-pessoais-aluno.mjs";
import { arquivarDesativados } from "../../funcionalidades/alunos/arquivo-aluno.mjs";
import { baseDoPlanoGuardado } from "../../funcionalidades/treinos/situacao-prescricao.mjs";
import type { AdminExercicio, ConclusaoCiclo, PlanoCiclo, HistoricoCargasExercicios, HistoricoTreinos, BlocoHistoricoTreino, RegistroTreino, LetraTreino, ModeloTreino, NivelTreino } from "../tipos";
import { defaultAdminExercicios, defaultPerfisAluno, defaultSequenciaIds, defaultBibliotecaTreinos } from "../armazenamento/dados-iniciais";
import type { AdminAluno } from "../tipos/tipos-estado";
import { localIsoDate, normalizeIdentityForId, sequenciaLabel, letrasTreino } from "./utilitarios";

export function normalizePerfisAluno(value: unknown): AdminAluno[] {
  if (!Array.isArray(value)) return defaultPerfisAluno;
  // limparPerfilAluno (LGPD): troca o antigo avatarGender por avatarVariant e descarta o que não guardamos mais.
  // arquivarDesativados (C11): o antigo "desativado" vira arquivado; a abertura do app regrava a lista já migrada.
  return arquivarDesativados(value.map((item, index) => normalizeXpPerfil(limparPerfilAluno({
    ...item,
    id: item.id || `practitioner-${normalizeIdentityForId(item.name || `legacy-${index}`)}`,
    role: "practitioner",
    quarantined: Boolean(item.quarantined),
    isTestData: item.isTestData === true,
  }))) as AdminAluno[]).lista;
}

export function normalizeAdminExercicios(value: unknown): AdminExercicio[] {
  if (!Array.isArray(value)) return defaultAdminExercicios;
  return value.map((item, index) => ({ ...normalizeExercicioCatalogo(item,index), category:String(item?.category||"Força"), movementPattern:item?.movementPattern||"", prescription:String(item?.prescription||"") })) as AdminExercicio[];
}

// C5 (regra do Ricardo): sem plano gravado NÃO se inventa o plano padrão de 6 ciclos; o aluno fica
// "aguardando prescrição" (0 ciclos, nenhum treino). Plano gravado mantém o que tem (situacao-prescricao.mjs).
export function normalizePlanoCiclo(plan?: Partial<PlanoCiclo>): PlanoCiclo {
  const base = baseDoPlanoGuardado(plan, defaultSequenciaIds);
  return {
    totalCycles: base.totalCycles,
    workoutIds: base.workoutIds,
    workoutSnapshots: plan?.workoutSnapshots && typeof plan.workoutSnapshots === "object"
      ? Object.fromEntries(Object.entries(plan.workoutSnapshots).map(([id, workout]) => [id, removeTreinoSourceCargas(workout)]))
      : undefined,
    completed: Array.isArray(plan?.completed) ? plan.completed as ConclusaoCiclo[] : [],
    assignedAt: plan?.assignedAt || localIsoDate(),
    updatedAt: plan?.updatedAt || plan?.assignedAt || localIsoDate(),
    ...(plan?.nextWorkoutSelection && typeof plan.nextWorkoutSelection === "object"
      ? { nextWorkoutSelection: plan.nextWorkoutSelection }
      : {}),
  };
}

export function snapshotBlocosTreino(workout: ModeloTreino, practitionerId: string, historicoCargas: HistoricoCargasExercicios, completedHistorico: RegistroTreino[] = [], pendingCargas: Record<string, string> = {}, catalogoExercicios: AdminExercicio[] = []): BlocoHistoricoTreino[] {
  return workout.blocks.map((bloco) => ({
    id: bloco.id,
    name: bloco.name,
    rounds: bloco.rounds,
    exercises: bloco.exercises.map((exercicio) => {
      const exercicioId = canonicalExercicioId(exercicio);
      const exercicioCatalogo=catalogoExercicios.find(item=>item.id===exercicio.catalogExerciseId||item.id===exercicio.exerciseId||item.id===exercicio.id);
      const baseCarga = Object.hasOwn(pendingCargas, exercicioId)
        ? pendingCargas[exercicioId] || "—"
        // a MESMA ordem da tela (preferredCargaExercicio): a carga salva vem antes da do último treino concluído. Com o E6 o
        // aluno reabre o treino já com o bloco marcado e a carga salva na tela; o registro tem de dizer o que ele viu
        : lastExecutedCarga(historicoCargas, practitionerId, exercicio)
          || latestExecutedCargaFromHistorico(completedHistorico, exercicio)
          || "—";
      return {
        id: exercicio.id,
        ...(exercicio.catalogExerciseId ? { catalogExerciseId: exercicio.catalogExerciseId } : {}),
        ...(exercicioCatalogo?.id?{exerciseId:exercicioCatalogo.id}:{}),
        ...(exercicioCatalogo?.achievementFamilyIds?.length?{achievementFamilyIds:[...exercicioCatalogo.achievementFamilyIds]}:{}),
        ...(exercicioCatalogo?.measureType?{measureType:exercicioCatalogo.measureType}:{}),
        name: exercicio.name,
        repetitions: formatPrescricaoExercicio(exercicio),
        laterality: lateralidadeExercicio(exercicio),
        prescriptionMode: prescricaoMode(exercicio),
        prescriptionUnit: prescricaoUnit(exercicio),
        ...(exercicio.exactValue != null ? { exactValue: exercicio.exactValue } : {}),
        ...(exercicio.rangeMin != null ? { rangeMin: exercicio.rangeMin } : {}),
        ...(exercicio.rangeMax != null ? { rangeMax: exercicio.rangeMax } : {}),
        load: baseCarga,
      };
    }),
  }));
}

// Histórico: { [id do aluno]: registros[] } (Parte B; documento antigo por nome é convertido por chave-aluno.mjs).
// A chave do grupo é o id; `studentName` do registro é só rótulo (vem do próprio registro; sem ele, a chave).
// Lista solta (servidor, mescla) agrupa por `studentId` e, sem ele, pelo nome.
export function normalizeHistoricoTreinos(raw: unknown, biblioteca: ModeloTreino[], historicoCargas: HistoricoCargasExercicios): HistoricoTreinos {
  const grouped = new Map<string, RegistroTreino[]>();
  const registros: Array<{ groupKey: string; entry: Partial<RegistroTreino>; index: number }> = [];

  if (Array.isArray(raw)) {
    raw.forEach((value, index) => {
      if (!value || typeof value !== "object") return;
      const entry = value as Partial<RegistroTreino>;
      const groupKey = typeof entry.studentId === "string" && entry.studentId ? entry.studentId : entry.studentName;
      if (groupKey) registros.push({ groupKey, entry, index });
    });
  } else if (raw && typeof raw === "object") {
    Object.entries(raw as Record<string, unknown>).forEach(([groupKey, values]) => {
      if (!Array.isArray(values)) return; // pendentesPorNome (objeto) não entra: fica guardado no documento
      values.forEach((value, index) => {
        if (value && typeof value === "object") registros.push({ groupKey, entry: value as Partial<RegistroTreino>, index });
      });
    });
  }

  registros.forEach(({ groupKey, entry, index }) => {
    const studentName = typeof entry.studentName === "string" && entry.studentName ? entry.studentName : groupKey;
    const date = typeof entry.date === "string" && entry.date ? entry.date : localIsoDate();
    const treinoId = typeof entry.workoutId === "string" && entry.workoutId ? entry.workoutId : "workout-legacy";
    const modelo = biblioteca.find((workout) => workout.id === treinoId) || defaultBibliotecaTreinos.find((workout) => workout.id === treinoId);
    const letra = letrasTreino.includes(entry.letter as LetraTreino) ? entry.letter as LetraTreino : "A";
    const safeAluno = studentName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
    const completedAt = typeof entry.completedAt === "string" && entry.completedAt ? entry.completedAt : `${date}T12:00:00.000Z`;
    const blocos = Array.isArray(entry.blocks) && entry.blocks.length
      ? entry.blocks.map((bloco, blocoIndex) => ({
          id: bloco.id || `history-block-${blocoIndex}`,
          name: bloco.name || `Bloco ${blocoIndex + 1}`,
          rounds: Math.max(1, Number(bloco.rounds) || 1),
          completed: bloco.completed !== false,
          exercises: Array.isArray(bloco.exercises) ? bloco.exercises.map((exercicio, exercicioIndex) => {const technicalExercicio=resolveHistoricalExercicioTechnicalIdentity({workoutId: treinoId,blockId:bloco.id,exercise: exercicio,library: biblioteca,stableLibrary:defaultBibliotecaTreinos});return({
            id: exercicio.id || `history-exercise-${exercicioIndex}`,
            ...(technicalExercicio.catalogExerciseId?{catalogExerciseId:technicalExercicio.catalogExerciseId}:{}),
            ...(technicalExercicio.exerciseId?{exerciseId:technicalExercicio.exerciseId}:{}),
            ...(Array.isArray(exercicio.achievementFamilyIds)&&exercicio.achievementFamilyIds.length?{achievementFamilyIds:[...exercicio.achievementFamilyIds]}:{}),
            ...(typeof exercicio.achievementFamilyId === "string"&&exercicio.achievementFamilyId?{achievementFamilyId:exercicio.achievementFamilyId}:{}),
            ...(exercicio.measureType?{measureType:exercicio.measureType}:{}),
            name: exercicio.name || "Exercício",
            repetitions: exercicio.repetitions || "—",
            ...(exercicio.laterality ? { laterality: exercicio.laterality } : {}),
            ...(exercicio.prescriptionMode ? { prescriptionMode: exercicio.prescriptionMode } : {}),
            ...(exercicio.prescriptionUnit ? { prescriptionUnit: exercicio.prescriptionUnit } : {}),
            ...(exercicio.exactValue != null ? { exactValue: exercicio.exactValue } : {}),
            ...(exercicio.rangeMin != null ? { rangeMin: exercicio.rangeMin } : {}),
            ...(exercicio.rangeMax != null ? { rangeMax: exercicio.rangeMax } : {}),
            load: exercicio.load || "—",
          })}) : [],
        }))
      : modelo ? snapshotBlocosTreino(modelo, groupKey, historicoCargas) : [];

    const normalized: RegistroTreino = {
      id: typeof entry.id === "string" && entry.id ? entry.id : `history-${safeAluno}-${date}-${treinoId}-${index}`,
      ...(typeof entry.studentId === "string" && entry.studentId ? { studentId: entry.studentId } : { studentId: groupKey }),
      studentName,
      date,
      completedAt,
      workoutId: treinoId,
      workoutName: typeof entry.workoutName === "string" && entry.workoutName ? entry.workoutName : modelo?.name || "Treino arquivado",
      workoutTier: historicalNivelTreino(entry, modelo ? [modelo] : biblioteca) as NivelTreino,
      letter: letra,
      sequence: typeof entry.sequence === "string" && entry.sequence ? entry.sequence : sequenciaLabel(Math.max(1, defaultSequenciaIds.indexOf(treinoId) + 1)),
      cycleNumber: Math.max(1, Number(entry.cycleNumber) || Math.floor(index / Math.max(1, defaultSequenciaIds.length)) + 1),
      ...(Number.isInteger(entry.cyclePosition) && Number(entry.cyclePosition) >= 0 ? { cyclePosition: Number(entry.cyclePosition) } : {}),
      prescriptionAssignedAt: typeof entry.prescriptionAssignedAt === "string" && entry.prescriptionAssignedAt ? entry.prescriptionAssignedAt : date,
      ...(Number(entry.xpGranted) > 0 ? { xpGranted: Number(entry.xpGranted) } : {}),
      ...(typeof entry.hadCoffee === "boolean" ? { hadCoffee: entry.hadCoffee } : {}),
      ...(typeof entry.hadTea === "boolean" ? { hadTea: entry.hadTea } : {}),
      ...(entry.completionStatus === "partial" ? { completionStatus: "partial" as const, totalBlockCount: Math.max(blocos.length, Number(entry.totalBlockCount) || 0), completedBlockIds: Array.isArray(entry.completedBlockIds) ? [...new Set(entry.completedBlockIds.filter(id => typeof id === "string"))] : blocos.map(bloco => bloco.id), incompleteBlockIds: Array.isArray(entry.incompleteBlockIds) ? [...new Set(entry.incompleteBlockIds.filter(id => typeof id === "string"))] : [], incompleteBlocks: Array.isArray(entry.incompleteBlocks) ? entry.incompleteBlocks.filter(bloco => bloco && typeof bloco.id === "string").map(bloco => ({ id:bloco.id, name:typeof bloco.name === "string" && bloco.name ? bloco.name : bloco.id })) : [] } : {}),
      blocks: blocos,
    };
    grouped.set(groupKey, [...(grouped.get(groupKey) || []), normalized]);
  });

  grouped.forEach((entries) => entries.sort((a, b) => a.completedAt.localeCompare(b.completedAt)));
  return Object.fromEntries(grouped) as HistoricoTreinos;
}

export function flattenHistoricoTreinos(history: HistoricoTreinos) {
  return Object.values(history).flat();
}

export function mergeHistoricoTreinos(primary: HistoricoTreinos, secondary: HistoricoTreinos) {
  const entries = [...flattenHistoricoTreinos(primary), ...flattenHistoricoTreinos(secondary)];
  const unique = Array.from(new Map(entries.map((entry) => [entry.id, entry])).values());
  return normalizeHistoricoTreinos(unique, defaultBibliotecaTreinos, {});
}
