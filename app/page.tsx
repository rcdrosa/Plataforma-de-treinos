"use client";

import { useEffect, useMemo, useState } from "react";

type Screen = "select" | "pin" | "workout" | "complete";

const achievementCatalog = [
  { id: "one-bar", name: "1 Barra", icon: "▰", description: "Primeira marca de força" },
  { id: "five-bars", name: "5 Barras", icon: "▰▰", description: "Cinco etapas conquistadas" },
  { id: "10k", name: "10K", icon: "10K", description: "Dez quilômetros concluídos" },
  { id: "20k", name: "20K", icon: "20K", description: "Vinte quilômetros concluídos" },
  { id: "marathon", name: "Maratona", icon: "♜", description: "Uma prova lendária" },
  { id: "support", name: "Apoio", icon: "✦", description: "Fortaleceu um colega" },
];

const movementPatterns = [
  "Dominante de quadril",
  "Dominante de quadril unilateral",
  "Dominante de joelho",
  "Dominante de joelho unilateral",
  "Puxar vertical",
  "Puxar horizontal",
  "Empurrar vertical",
  "Empurrar horizontal",
  "Antiflexão lateral",
  "Anti-hiperextensão",
  "Carregar",
  "Dominante de joelho base alternada",
  "Abdominal",
  "Isométrico",
] as const;
type MovementPattern = typeof movementPatterns[number];

type AchievementAward = { id: string; student: string; achievementId: string; date: string; kudos: string[] };
type WorkoutLetter = "A" | "B" | "C" | "D";
type WorkoutExercise = { id: string; name: string; repetitions: string; defaultLoad?: string };
type WorkoutBlock = { id: string; name: string; rounds: number; exercises: WorkoutExercise[] };
type ExerciseMovementPattern = MovementPattern | "";
type AdminExercise = { id: string; name: string; category: string; movementPattern: ExerciseMovementPattern; prescription: string };
type WorkoutTier = "escudeiro" | "aventureiro" | "lendario";
type WorkoutTemplate = {
  id: string;
  name: string;
  tier: WorkoutTier;
  assignmentType: "class" | "practitioner";
  target: string;
  blocks: WorkoutBlock[];
};
type CycleCompletion = { workout: WorkoutLetter; workoutId?: string; workoutName?: string; date: string; historyEntryId?: string };
type CyclePlan = { totalCycles: number; workoutIds: string[]; completed: CycleCompletion[]; assignedAt: string; updatedAt?: string };
type CyclePlans = Record<string, CyclePlan>;
type LoadEntry = { load: string; date: string };
type ExerciseLoadHistory = Record<string, Record<string, LoadEntry[]>>;
type ExerciseSubstitution = {
  id: string;
  workoutId: string;
  blockId: string;
  exerciseId: string;
  previousName: string;
  replacementName: string;
  repetitions: string;
  defaultLoad?: string;
  changedAt: string;
};
type ExerciseSubstitutions = Record<string, ExerciseSubstitution[]>;
type ExerciseEditState = {
  step: "first-confirmation" | "selection" | "final-confirmation";
  workoutId: string;
  blockId: string;
  original: WorkoutExercise;
  draft: WorkoutExercise;
};
type WorkoutHistoryExercise = { id: string; name: string; repetitions: string; load: string; baseLoad?: string };
type WorkoutHistoryBlock = { id: string; name: string; rounds: number; exercises: WorkoutHistoryExercise[] };
type WorkoutHistoryEntry = {
  id: string;
  studentName: string;
  date: string;
  completedAt: string;
  workoutId: string;
  workoutName: string;
  letter: WorkoutLetter;
  sequence: string;
  cycleNumber: number;
  prescriptionAssignedAt: string;
  loadPercent?: number;
  blocks: WorkoutHistoryBlock[];
};
type WorkoutHistory = Record<string, WorkoutHistoryEntry[]>;
type MenstrualSetting = { startDate: string; cycleLength: number; periodLength: number; loadPercent: number; periodActive?: boolean };
type MenstrualSettings = Record<string, MenstrualSetting>;
type PractitionerRemovalState = { index: number; step: "initial" | "trajectory"; action: "quarantine" | "permanent" };

const trainingClasses = ["Forjador", "Sábio", "Aprendiz", "Corredor", "Lutador", "Calis", "Tank"] as const;
const avatarStages = [
  { stage: 1, minLevel: 1, maxLevel: 6, name: "Base" },
  { stage: 2, minLevel: 7, maxLevel: 12, name: "Preparado" },
  { stage: 3, minLevel: 13, maxLevel: 18, name: "Veterano" },
  { stage: 4, minLevel: 19, maxLevel: 24, name: "Campeão" },
  { stage: 5, minLevel: 25, maxLevel: 30, name: "Elite" },
  { stage: 6, minLevel: 31, maxLevel: 36, name: "Lendário" },
  { stage: 7, minLevel: 37, maxLevel: 42, name: "Ascendente" },
  { stage: 8, minLevel: 43, maxLevel: null, name: "Mítico" },
] as const;

const students = [
  { name: "Ana", className: "Forjador", level: 7, initials: "AN", color: "ember", pin: "0000" },
  { name: "Carlos", className: "Corredor", level: 4, initials: "CA", color: "stone", pin: "0000" },
  { name: "Luiza", className: "Sábio", level: 9, initials: "LU", color: "moss", pin: "0000" },
  { name: "Marcos", className: "Lutador", level: 6, initials: "MA", color: "iron", pin: "0000" },
  { name: "Beatriz", className: "Calis", level: 14, initials: "BE", color: "moss", pin: "0000" },
  { name: "Davi", className: "Tank", level: 5, initials: "DA", color: "stone", pin: "0000" },
];

const exercises = [
  { block: "A", name: "Levantamento terra", prescription: "4 × 6", load: "60 kg" },
  { block: "A", name: "Stiff com halteres", prescription: "3 × 10", load: "16 kg" },
  { block: "A", name: "Prancha frontal", prescription: "4 × 30s", load: "—" },
  { block: "B", name: "Remada no TRX", prescription: "3 × 10", load: "Corpo" },
  { block: "B", name: "Passada com suporte", prescription: "3 × 8", load: "12 kg" },
  { block: "C", name: "Kettlebell swing", prescription: "5 × 15", load: "20 kg" },
];

const defaultMovementPatterns: Record<string, MovementPattern> = {
  "Levantamento terra": "Dominante de quadril",
  "Stiff com halteres": "Dominante de quadril",
  "Prancha frontal": "Anti-hiperextensão",
  "Remada no TRX": "Puxar horizontal",
  "Passada com suporte": "Dominante de joelho base alternada",
  "Kettlebell swing": "Dominante de quadril",
};

const workoutLetters: WorkoutLetter[] = ["A", "B", "C", "D"];
const workoutTiers: { value: WorkoutTier; label: string; description: string }[] = [
  { value: "escudeiro", label: "Escudeiro", description: "Fundamentos, adaptação e domínio inicial" },
  { value: "aventureiro", label: "Aventureiro", description: "Progressão, volume e novos desafios" },
  { value: "lendario", label: "Lendário", description: "Alta exigência e domínio avançado" },
];

function workoutTierMeta(tier: WorkoutTier) {
  return workoutTiers.find(option => option.value === tier) || workoutTiers[0];
}

function normalizeWorkoutTier(value: unknown, fallback: WorkoutTier = "escudeiro"): WorkoutTier {
  return workoutTiers.some(option => option.value === value) ? value as WorkoutTier : fallback;
}

const defaultWorkoutLibrary: WorkoutTemplate[] = [
  {
    id: "workout-forja",
    name: "Fundamentos da Forja",
    tier: "escudeiro",
    assignmentType: "class",
    target: "Forjador",
    blocks: [
      { id: "forja-principal", name: "Força principal", rounds: 4, exercises: [
        { id: "forja-terra", name: "Levantamento terra", repetitions: "6 rep", defaultLoad: "60 kg" },
        { id: "forja-prancha", name: "Prancha frontal", repetitions: "30s", defaultLoad: "—" },
      ] },
      { id: "forja-auxiliar", name: "Força auxiliar", rounds: 3, exercises: [
        { id: "forja-remada", name: "Remada no TRX", repetitions: "10 rep", defaultLoad: "Corpo" },
        { id: "forja-passada", name: "Passada com suporte", repetitions: "8 cada", defaultLoad: "12 kg" },
      ] },
      { id: "forja-final", name: "Finalizador", rounds: 5, exercises: [
        { id: "forja-swing", name: "Kettlebell swing", repetitions: "15 rep", defaultLoad: "20 kg" },
      ] },
    ],
  },
  {
    id: "workout-corredor",
    name: "Base do Corredor",
    tier: "escudeiro",
    assignmentType: "class",
    target: "Corredor",
    blocks: [
      { id: "corredor-estabilidade", name: "Estabilidade", rounds: 3, exercises: [
        { id: "corredor-passada", name: "Passada com suporte", repetitions: "8 cada", defaultLoad: "12 kg" },
        { id: "corredor-prancha", name: "Prancha frontal", repetitions: "35s", defaultLoad: "—" },
      ] },
      { id: "corredor-puxada", name: "Puxada e quadril", rounds: 4, exercises: [
        { id: "corredor-remada", name: "Remada no TRX", repetitions: "10 rep", defaultLoad: "Corpo" },
        { id: "corredor-swing", name: "Kettlebell swing", repetitions: "12 rep", defaultLoad: "16 kg" },
      ] },
    ],
  },
  {
    id: "workout-sabio",
    name: "Conhecimento em Movimento",
    tier: "aventureiro",
    assignmentType: "class",
    target: "Sábio",
    blocks: [
      { id: "sabio-controle", name: "Controle corporal", rounds: 3, exercises: [
        { id: "sabio-prancha", name: "Prancha frontal", repetitions: "40s", defaultLoad: "—" },
        { id: "sabio-remada", name: "Remada no TRX", repetitions: "12 rep", defaultLoad: "Corpo" },
      ] },
      { id: "sabio-forca", name: "Força consciente", rounds: 4, exercises: [
        { id: "sabio-terra", name: "Levantamento terra", repetitions: "5 rep", defaultLoad: "50 kg" },
        { id: "sabio-passada", name: "Passada com suporte", repetitions: "8 cada", defaultLoad: "10 kg" },
      ] },
    ],
  },
  {
    id: "workout-ritmo",
    name: "Ritmo da Terra",
    tier: "lendario",
    assignmentType: "class",
    target: "Todas",
    blocks: [
      { id: "ritmo-potencia", name: "Potência", rounds: 5, exercises: [
        { id: "ritmo-swing", name: "Kettlebell swing", repetitions: "15 rep", defaultLoad: "20 kg" },
      ] },
      { id: "ritmo-resistencia", name: "Resistência", rounds: 3, exercises: [
        { id: "ritmo-remada", name: "Remada no TRX", repetitions: "12 rep", defaultLoad: "Corpo" },
        { id: "ritmo-prancha", name: "Prancha frontal", repetitions: "45s", defaultLoad: "—" },
      ] },
    ],
  },
];

const defaultSequenceIds = defaultWorkoutLibrary.slice(0, 3).map(workout => workout.id);
const demoSequenceLengths: Record<string, number> = { Ana: 3, Carlos: 2, Luiza: 2, Marcos: 3, Beatriz: 4, Davi: 2 };
const demoSequenceMigrationKey = "rpg-terra-demo-sequences-v22";
const demoPractitionerMigrationKey = "rpg-terra-demo-practitioners-v44";
const demoCycleMigrationKey = "rpg-terra-demo-cycles-v44";
const demoActivityMigrationKey = "rpg-terra-demo-activities-v44";
const demoAchievementMigrationKey = "rpg-terra-demo-achievements-v44";
const demoMenstrualMigrationKey = "rpg-terra-demo-menstrual-v44";
const trainingSyncChannelName = "rpg-terra-training-sync";

type TrainingSyncMessage = { type: "library" | "prescription"; student?: string; sentAt: number };

function notifyTrainingSync(message: TrainingSyncMessage) {
  window.localStorage.setItem("rpg-terra-training-sync-pulse", JSON.stringify(message));
  window.dispatchEvent(new CustomEvent<TrainingSyncMessage>(trainingSyncChannelName, { detail: message }));
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel(trainingSyncChannelName);
    channel.postMessage(message);
    channel.close();
  }
}

function sequenceLabel(count: number) {
  return workoutLetters.slice(0, Math.max(1, Math.min(4, count))).join("");
}

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function movementPatternLabel(pattern: ExerciseMovementPattern) {
  return pattern || "Sem padrão de movimento";
}

function blankWorkout(): WorkoutTemplate {
  return {
    id: "",
    name: "",
    tier: "escudeiro",
    assignmentType: "class",
    target: "Forjador",
    blocks: [{ id: createId("block"), name: "Bloco 1", rounds: 3, exercises: [] }],
  };
}

function normalizeCyclePlan(plan?: Partial<CyclePlan>): CyclePlan {
  const workoutIds = Array.isArray(plan?.workoutIds) && plan.workoutIds.length
    ? plan.workoutIds.slice(0, 4)
    : defaultSequenceIds;
  return {
    totalCycles: Math.max(1, Number(plan?.totalCycles) || 6),
    workoutIds,
    completed: Array.isArray(plan?.completed) ? plan.completed as CycleCompletion[] : [],
    assignedAt: plan?.assignedAt || localIsoDate(),
    updatedAt: plan?.updatedAt || plan?.assignedAt || localIsoDate(),
  };
}

function avatarClassSlug(className: string) {
  const value = className.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (value.startsWith("forj")) return "forjador";
  if (value.startsWith("sab")) return "sabio";
  if (value.startsWith("apr")) return "aprendiz";
  if (value.startsWith("corr")) return "corredor";
  if (value.startsWith("cal")) return "calis";
  if (value.startsWith("tank")) return "tank";
  return "lutador";
}

function avatarStageForLevel(level = 1) {
  return Math.max(1, Math.min(avatarStages.length, Math.floor((Math.max(1, Number(level) || 1) - 1) / 6) + 1));
}

function GameAvatar({ className, gender, level = 1, size = "card" }: { className: string; gender: string; level?: number; size?: "card" | "small" | "hero" | "tiny" | "gallery" }) {
  const slug = avatarClassSlug(className);
  const stage = avatarStageForLevel(level);
  return <span className={`game-avatar ${size} ${gender}`} data-avatar-class={slug} data-avatar-stage={stage}><img src={`/avatars/progression/${slug}-${gender}-${stage}.webp`} onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = `/avatars/${slug}-${gender}.png`; }} alt={`${className}, avatar ${gender === "female" ? "feminino" : "masculino"}, evolução ${stage}`} /></span>;
}

type TrainingLog = Record<string, string[]>;

function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function menstrualCycleStatus(setting?: MenstrualSetting) {
  if (!setting?.startDate) return null;
  const cycleLength = Math.max(21, Math.min(40, Number(setting.cycleLength) || 28));
  const configuredPeriodLength = Number(setting.periodLength);
  if (!Number.isFinite(configuredPeriodLength) || configuredPeriodLength < 1) return null;
  const periodLength = Math.max(1, Math.min(10, configuredPeriodLength));
  const toUtcDay = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  };
  const elapsedDays = toUtcDay(localIsoDate()) - toUtcDay(setting.startDate);
  const menstrualStartDay = cycleLength - periodLength + 1;
  if (elapsedDays < 0) {
    return { day: 0, cycleLength, periodLength, menstrualStartDay, cycleExpired: false, isMenstruating: false, progress: 0, daysUntilPeriod: Math.abs(elapsedDays) + menstrualStartDay - 1, daysRemainingInPeriod: 0 };
  }
  const day = Math.min(elapsedDays + 1, cycleLength);
  const cycleExpired = elapsedDays >= cycleLength;
  const isMenstruating = setting.periodActive !== false && elapsedDays >= menstrualStartDay - 1 && !cycleExpired;
  return {
    day,
    cycleLength,
    periodLength,
    menstrualStartDay,
    cycleExpired,
    isMenstruating,
    progress: Math.round((day / cycleLength) * 100),
    daysUntilPeriod: Math.max(0, menstrualStartDay - day),
    daysRemainingInPeriod: isMenstruating ? cycleLength - day + 1 : 0,
  };
}

function adjustedNumericLoad(load: string, percent: number) {
  const match = load.trim().match(/^(\d+(?:[.,]\d+)?)\s*kg$/i);
  if (!match) return null;
  const base = Number(match[1].replace(",", "."));
  if (!Number.isFinite(base)) return null;
  const adjusted = Math.round(base * (percent / 100) * 100) / 100;
  return `${adjusted.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`;
}

function normalizeExerciseSearch(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function exerciseLoadEntries(studentLoads: Record<string, LoadEntry[]>, exerciseName: string) {
  const normalizedName = normalizeExerciseSearch(exerciseName);
  const combined = Object.entries(studentLoads).flatMap(([savedName, entries], sourceIndex) =>
    normalizeExerciseSearch(savedName) === normalizedName
      ? entries.map((entry, entryIndex) => ({ ...entry, order: sourceIndex * 10000 + entryIndex }))
      : []
  );
  const seen = new Set<string>();
  return combined
    .sort((a, b) => b.date.localeCompare(a.date) || a.order - b.order)
    .filter((entry) => {
      const key = `${entry.date}|${entry.load}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(({ load, date }) => ({ load, date }));
}

function exerciseCatalogLoad(exerciseName: string) {
  const normalizedName = normalizeExerciseSearch(exerciseName);
  return exercises.find((item) => normalizeExerciseSearch(item.name) === normalizedName)?.load || "—";
}

function snapshotWorkoutBlocks(workout: WorkoutTemplate, studentName: string, loadHistory: ExerciseLoadHistory, loadPercent?: number): WorkoutHistoryBlock[] {
  return workout.blocks.map((block) => ({
    id: block.id,
    name: block.name,
    rounds: block.rounds,
    exercises: block.exercises.map((exercise) => {
      const baseLoad = exerciseLoadEntries(loadHistory[studentName] || {}, exercise.name)[0]?.load || exercise.defaultLoad || exerciseCatalogLoad(exercise.name);
      const adjustedLoad = loadPercent ? adjustedNumericLoad(baseLoad, loadPercent) : null;
      return {
        id: exercise.id,
        name: exercise.name,
        repetitions: exercise.repetitions,
        load: adjustedLoad || baseLoad,
        ...(adjustedLoad && adjustedLoad !== baseLoad ? { baseLoad } : {}),
      };
    }),
  }));
}

function applyExerciseSubstitutions(workout: WorkoutTemplate, substitutions: ExerciseSubstitution[]) {
  if (!substitutions.length) return workout;
  return {
    ...workout,
    blocks: workout.blocks.map((block) => ({
      ...block,
      exercises: block.exercises.map((exercise) => {
        const latest = [...substitutions].reverse().find((change) => change.blockId === block.id && change.exerciseId === exercise.id);
        return latest ? {
          ...exercise,
          name: latest.replacementName,
          repetitions: latest.repetitions,
          defaultLoad: latest.defaultLoad,
        } : exercise;
      }),
    })),
  };
}

function normalizeWorkoutHistory(raw: unknown, library: WorkoutTemplate[], loadHistory: ExerciseLoadHistory): WorkoutHistory {
  const grouped: WorkoutHistory = {};
  const records: Array<{ studentName: string; entry: Partial<WorkoutHistoryEntry>; index: number }> = [];

  if (Array.isArray(raw)) {
    raw.forEach((value, index) => {
      if (!value || typeof value !== "object") return;
      const entry = value as Partial<WorkoutHistoryEntry>;
      if (entry.studentName) records.push({ studentName: entry.studentName, entry, index });
    });
  } else if (raw && typeof raw === "object") {
    Object.entries(raw as Record<string, unknown>).forEach(([studentName, values]) => {
      if (!Array.isArray(values)) return;
      values.forEach((value, index) => {
        if (value && typeof value === "object") records.push({ studentName, entry: value as Partial<WorkoutHistoryEntry>, index });
      });
    });
  }

  records.forEach(({ studentName, entry, index }) => {
    const date = typeof entry.date === "string" && entry.date ? entry.date : localIsoDate();
    const workoutId = typeof entry.workoutId === "string" && entry.workoutId ? entry.workoutId : "workout-legacy";
    const template = library.find((workout) => workout.id === workoutId) || defaultWorkoutLibrary.find((workout) => workout.id === workoutId);
    const letter = workoutLetters.includes(entry.letter as WorkoutLetter) ? entry.letter as WorkoutLetter : "A";
    const safeStudent = studentName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
    const completedAt = typeof entry.completedAt === "string" && entry.completedAt ? entry.completedAt : `${date}T12:00:00.000Z`;
    const blocks = Array.isArray(entry.blocks) && entry.blocks.length
      ? entry.blocks.map((block, blockIndex) => ({
          id: block.id || `history-block-${blockIndex}`,
          name: block.name || `Bloco ${blockIndex + 1}`,
          rounds: Math.max(1, Number(block.rounds) || 1),
          exercises: Array.isArray(block.exercises) ? block.exercises.map((exercise, exerciseIndex) => ({
            id: exercise.id || `history-exercise-${exerciseIndex}`,
            name: exercise.name || "Exercício",
            repetitions: exercise.repetitions || "—",
            load: exercise.load || "—",
            ...(exercise.baseLoad ? { baseLoad: exercise.baseLoad } : {}),
          })) : [],
        }))
      : template ? snapshotWorkoutBlocks(template, studentName, loadHistory) : [];

    const normalized: WorkoutHistoryEntry = {
      id: typeof entry.id === "string" && entry.id ? entry.id : `history-${safeStudent}-${date}-${workoutId}-${index}`,
      studentName,
      date,
      completedAt,
      workoutId,
      workoutName: typeof entry.workoutName === "string" && entry.workoutName ? entry.workoutName : template?.name || "Treino arquivado",
      letter,
      sequence: typeof entry.sequence === "string" && entry.sequence ? entry.sequence : sequenceLabel(Math.max(1, defaultSequenceIds.indexOf(workoutId) + 1)),
      cycleNumber: Math.max(1, Number(entry.cycleNumber) || Math.floor(index / Math.max(1, defaultSequenceIds.length)) + 1),
      prescriptionAssignedAt: typeof entry.prescriptionAssignedAt === "string" && entry.prescriptionAssignedAt ? entry.prescriptionAssignedAt : date,
      ...(Number(entry.loadPercent) > 0 ? { loadPercent: Number(entry.loadPercent) } : {}),
      blocks,
    };
    grouped[studentName] = [...(grouped[studentName] || []), normalized];
  });

  Object.values(grouped).forEach((entries) => entries.sort((a, b) => a.completedAt.localeCompare(b.completedAt)));
  return grouped;
}

function flattenWorkoutHistory(history: WorkoutHistory) {
  return Object.values(history).flat();
}

function mergeWorkoutHistory(primary: WorkoutHistory, secondary: WorkoutHistory) {
  const entries = [...flattenWorkoutHistory(primary), ...flattenWorkoutHistory(secondary)];
  const unique = Array.from(new Map(entries.map((entry) => [entry.id, entry])).values());
  return normalizeWorkoutHistory(unique, defaultWorkoutLibrary, {});
}

async function persistWorkoutHistory(entries: WorkoutHistoryEntry[]) {
  const response = await fetch("/api/workout-history", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ entries }),
  });
  if (!response.ok) throw new Error("Não foi possível salvar o registro de treinos.");
}

function ExerciseAutocomplete({ exercise, catalog, onNameChange, onSelect, autoFocus = false }: {
  exercise: WorkoutExercise;
  catalog: AdminExercise[];
  onNameChange: (value: string) => void;
  onSelect: (item: AdminExercise) => void;
  autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const query = normalizeExerciseSearch(exercise.name);
  const listId = `exercise-suggestions-${exercise.id}`;
  const suggestions = useMemo(() => catalog
    .filter((item) => !query || normalizeExerciseSearch(item.name).includes(query))
    .sort((a, b) => {
      const aName = normalizeExerciseSearch(a.name);
      const bName = normalizeExerciseSearch(b.name);
      return Number(bName.startsWith(query)) - Number(aName.startsWith(query)) || a.name.localeCompare(b.name, "pt-BR");
    }), [catalog, query]);

  function choose(item: AdminExercise) {
    onSelect(item);
    setOpen(false);
    setActiveIndex(0);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => {
        if (!suggestions.length) return 0;
        const direction = event.key === "ArrowDown" ? 1 : -1;
        return (current + direction + suggestions.length) % suggestions.length;
      });
      return;
    }
    if (event.key === "Enter" && open && suggestions[activeIndex]) {
      event.preventDefault();
      choose(suggestions[activeIndex]);
    }
  }

  return <div className="exercise-autocomplete">
    <input
      type="text"
      autoFocus={autoFocus}
      role="combobox"
      aria-label="Exercício"
      aria-autocomplete="list"
      aria-expanded={open}
      aria-controls={listId}
      aria-activedescendant={open && suggestions[activeIndex] ? `${listId}-${activeIndex}` : undefined}
      value={exercise.name}
      placeholder="Digite para buscar um exercício"
      autoComplete="off"
      onFocus={(event) => { setOpen(true); setActiveIndex(0); event.currentTarget.select(); }}
      onBlur={() => setOpen(false)}
      onChange={(event) => { onNameChange(event.target.value); setOpen(true); setActiveIndex(0); }}
      onKeyDown={handleKeyDown}
    />
    <span className="autocomplete-icon" aria-hidden="true">⌕</span>
    {open && <div className="exercise-suggestions" id={listId} role="listbox" aria-label="Exercícios encontrados">
      {suggestions.length ? suggestions.map((item, index) => <button
        type="button"
        id={`${listId}-${index}`}
        role="option"
        aria-selected={index === activeIndex}
        className={index === activeIndex ? "active" : ""}
        key={`${item.name}-${index}`}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => choose(item)}
      ><span><strong>{item.name}</strong><small>{item.category} · {movementPatternLabel(item.movementPattern)}</small></span><b>{item.prescription}</b></button>) : <div className="no-exercise-results"><strong>Nenhum exercício encontrado</strong><small>Continue digitando ou mantenha este nome como um novo exercício.</small></div>}
    </div>}
  </div>;
}

function TrainingCalendar({ dates }: { dates: string[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const trainedDays = new Set(dates.filter(date => date.startsWith(prefix)).map(date => Number(date.slice(-2))));
  const monthName = now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return <div className="training-calendar"><div className="calendar-heading"><strong>Calendário de treino</strong><small>{monthName}</small></div><div className="weekdays">{["D","S","T","Q","Q","S","S"].map((day,index) => <span key={`${day}-${index}`}>{day}</span>)}</div><div className="calendar-grid">{Array.from({length:firstWeekday}).map((_,index) => <span className="empty" key={`empty-${index}`} />)}{Array.from({length:totalDays},(_,index) => { const day=index+1; const trained=trainedDays.has(day); return <span className={trained ? "trained" : ""} key={day}>{day}{trained && <i>◆</i>}</span> })}</div></div>;
}

export default function Home() {
  const [screen, setScreen] = useState<Screen>("select");
  const [activeStudent, setActiveStudent] = useState({ ...students[0], avatarGender: "female" });
  const [isPractitionerTab, setIsPractitionerTab] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [doneBlocks, setDoneBlocks] = useState<string[]>([]);
  const [editingLoad, setEditingLoad] = useState<string | null>(null);
  const [loadDraft, setLoadDraft] = useState("");
  const [profileTab, setProfileTab] = useState<"achievements" | "training" | "history">("achievements");
  const [showAdmin, setShowAdmin] = useState(false);
  const [trainerStandalone, setTrainerStandalone] = useState(false);
  const [showGrimoire, setShowGrimoire] = useState(false);
  const [adminTab, setAdminTab] = useState<"exercises" | "workouts" | "practitioners" | "achievements" | "avatars">("exercises");
  const [adminStudents, setAdminStudents] = useState(students.map((item, index) => ({ ...item, birthDate: "", active: true, quarantined: false, avatarGender: index % 2 === 0 ? "female" : "male" })));
  const [practitionersLoaded, setPractitionersLoaded] = useState(false);
  const [practitionerView, setPractitionerView] = useState<"current" | "quarantine">("current");
  const [pendingPractitionerRemoval, setPendingPractitionerRemoval] = useState<PractitionerRemovalState | null>(null);
  const [removingPractitioner, setRemovingPractitioner] = useState(false);
  const [adminExercises, setAdminExercises] = useState<AdminExercise[]>(exercises.map((item,index) => ({ id: `catalog-exercise-${index}`, name: item.name, category: item.block === "A" ? "Força" : item.block === "B" ? "Auxiliar" : "Metabólico", movementPattern: defaultMovementPatterns[item.name] || "", prescription: item.prescription })));
  const [exerciseSortMode, setExerciseSortMode] = useState<"alphabetical" | "category">("alphabetical");
  const [exerciseCategoryFilter, setExerciseCategoryFilter] = useState("Todas");
  const [exerciseMovementFilter, setExerciseMovementFilter] = useState("Todos");
  const [showNewPractitioner, setShowNewPractitioner] = useState(false);
  const [newStudent, setNewStudent] = useState({ name: "", className: "Forjador", birthDate: "", avatarGender: "female" });
  const [newExercise, setNewExercise] = useState<Omit<AdminExercise, "id">>({ name: "", category: "Força", movementPattern: "", prescription: "" });
  const [editingAdminExercise, setEditingAdminExercise] = useState<AdminExercise | null>(null);
  const [pendingExerciseRemoval, setPendingExerciseRemoval] = useState<AdminExercise | null>(null);
  const [workoutDraft, setWorkoutDraft] = useState<WorkoutTemplate>(() => blankWorkout());
  const [duplicatingWorkoutName, setDuplicatingWorkoutName] = useState<string | null>(null);
  const [workoutLibrary, setWorkoutLibrary] = useState<WorkoutTemplate[]>(defaultWorkoutLibrary);
  const [workoutTierFilter, setWorkoutTierFilter] = useState<WorkoutTier | "all">("all");
  const [trainingLog, setTrainingLog] = useState<TrainingLog>({});
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistory>({});
  const [historyStorage, setHistoryStorage] = useState<"loading" | "synced" | "local">("loading");
  const [pendingHistoryDelete, setPendingHistoryDelete] = useState<string | null>(null);
  const [highlightedHistoryId, setHighlightedHistoryId] = useState<string | null>(null);
  const [historyNotice, setHistoryNotice] = useState("");
  const [cyclePlans, setCyclePlans] = useState<CyclePlans>({});
  const [cyclePrescription, setCyclePrescription] = useState({ student: "Ana", totalCycles: 6, workoutIds: defaultSequenceIds });
  const [prescriptionNotice, setPrescriptionNotice] = useState("");
  const [exerciseLoadHistory, setExerciseLoadHistory] = useState<ExerciseLoadHistory>({});
  const [exerciseSubstitutions, setExerciseSubstitutions] = useState<ExerciseSubstitutions>({});
  const [exerciseEdit, setExerciseEdit] = useState<ExerciseEditState | null>(null);
  const [menstrualSettings, setMenstrualSettings] = useState<MenstrualSettings>({});
  const [editingMenstrualCycle, setEditingMenstrualCycle] = useState(false);
  const [menstrualDraft, setMenstrualDraft] = useState<{ startDate: string; cycleLength: number; periodLength: number | "" }>({ startDate: "", cycleLength: 28, periodLength: "" });
  const [achievementAwards, setAchievementAwards] = useState<AchievementAward[]>([]);
  const [achievementForm, setAchievementForm] = useState({ student: "Ana", achievementId: "one-bar" });
  const [lastCompletedWorkout, setLastCompletedWorkout] = useState("Treino");
  const student = activeStudent;
  const studentAvatarStage = avatarStageForLevel(student.level);
  const monthPrefix = localIsoDate().slice(0, 7);
  const currentAdminStudents = useMemo(() => adminStudents.map((item,index) => ({ item, index })).filter(({item}) => !item.quarantined), [adminStudents]);
  const quarantinedAdminStudents = useMemo(() => adminStudents.map((item,index) => ({ item, index })).filter(({item}) => item.quarantined), [adminStudents]);
  const quarantinedStudentNames = useMemo(() => new Set(quarantinedAdminStudents.map(({item}) => item.name)), [quarantinedAdminStudents]);
  const visibleAchievementAwards = useMemo(() => achievementAwards.filter(award => !quarantinedStudentNames.has(award.student)), [achievementAwards, quarantinedStudentNames]);
  const sortedActiveStudents = useMemo(() => [...adminStudents].filter(item => item.active && !item.quarantined).sort((a,b) => b.level - a.level || a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})), [adminStudents]);
  const ranking = useMemo(() => adminStudents.filter(item => item.active && !item.quarantined).map(item => ({ ...item, points: new Set((trainingLog[item.name] || []).filter(date => date.startsWith(monthPrefix))).size })).sort((a,b) => b.points - a.points || a.name.localeCompare(b.name)), [adminStudents, trainingLog, monthPrefix]);
  const exerciseCategories = useMemo(() => [...new Set(adminExercises.map(item => item.category))].sort((a,b) => a.localeCompare(b,"pt-BR",{sensitivity:"base"})), [adminExercises]);
  const visibleAdminExercises = useMemo(() => adminExercises
    .filter(item => exerciseCategoryFilter === "Todas" || item.category === exerciseCategoryFilter)
    .filter(item => exerciseMovementFilter === "Todos" || (exerciseMovementFilter === "Sem padrão" ? !item.movementPattern : item.movementPattern === exerciseMovementFilter))
    .sort((a,b) => exerciseSortMode === "category"
      ? a.category.localeCompare(b.category,"pt-BR",{sensitivity:"base"}) || a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})
      : a.name.localeCompare(b.name,"pt-BR",{sensitivity:"base"})), [adminExercises,exerciseCategoryFilter,exerciseMovementFilter,exerciseSortMode]);
  const visibleWorkoutLibrary = useMemo(() => workoutTierFilter === "all"
    ? workoutLibrary
    : workoutLibrary.filter(workout => normalizeWorkoutTier(workout.tier) === workoutTierFilter), [workoutLibrary, workoutTierFilter]);
  const studentTrainingDates = trainingLog[student.name] || [];
  const totalWorkouts = studentTrainingDates.length;
  const totalXp = totalWorkouts * 200;
  const levelXpTarget = student.level * 1000;
  const xpProgress = Math.min(100, Math.round((totalXp / levelXpTarget) * 100));
  const studentAwards = achievementAwards.filter(award => award.student === student.name);
  const receivedKudos = studentAwards.flatMap(award => award.kudos.map(sender => ({ sender, awardId: award.id, achievementId: award.achievementId })));
  const studentWorkoutHistory = [...(workoutHistory[student.name] || [])].sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const recentWorkouts = studentWorkoutHistory.slice(0, 2);
  const studentCycle = normalizeCyclePlan(cyclePlans[student.name]);
  const studentPrescriptionSignature = `${student.name}|${studentCycle.updatedAt}|${studentCycle.totalCycles}|${studentCycle.workoutIds.join("|")}`;
  const studentWorkoutCount = Math.max(1, studentCycle.workoutIds.length);
  const studentSequence = sequenceLabel(studentWorkoutCount);
  const totalCycleWorkouts = studentCycle.totalCycles * studentWorkoutCount;
  const nextWorkoutIndex = studentCycle.completed.length % studentWorkoutCount;
  const nextWorkoutLetter = workoutLetters[nextWorkoutIndex];
  const baseCurrentWorkout = workoutLibrary.find(workout => workout.id === studentCycle.workoutIds[nextWorkoutIndex]) || workoutLibrary[0] || defaultWorkoutLibrary[0];
  const currentWorkoutChanges = (exerciseSubstitutions[student.name] || []).filter(change => change.workoutId === baseCurrentWorkout.id);
  const currentWorkout = applyExerciseSubstitutions(baseCurrentWorkout, currentWorkoutChanges);
  const currentWorkoutTier = normalizeWorkoutTier(currentWorkout.tier);
  const currentBlocks = currentWorkout.blocks;
  const completedBlocks = currentBlocks.filter(block => doneBlocks.includes(block.id)).length;
  const progress = currentBlocks.length ? Math.round((completedBlocks / currentBlocks.length) * 100) : 0;
  const menstrualSetting = menstrualSettings[student.name];
  const menstrualStatus = menstrualCycleStatus(menstrualSetting);
  const cycleLoadAdjustment = student.avatarGender === "female" && menstrualStatus?.isMenstruating ? menstrualSetting : null;
  const completedCyclePlans = Object.entries(cyclePlans).filter(([name,rawPlan]) => {
    const practitioner = adminStudents.find(item => item.name === name);
    if (!practitioner?.active || practitioner.quarantined) return false;
    const plan = normalizeCyclePlan(rawPlan);
    return plan.completed.length >= plan.totalCycles * plan.workoutIds.length;
  });
  const pendingRemovalStudent = pendingPractitionerRemoval ? adminStudents[pendingPractitionerRemoval.index] : null;
  const pendingRemovalTrajectory = pendingRemovalStudent ? (() => {
    const name = pendingRemovalStudent.name;
    const trainingDates = trainingLog[name] || [];
    const historyEntries = workoutHistory[name] || [];
    const awards = achievementAwards.filter(award => award.student === name);
    const plan = cyclePlans[name] ? normalizeCyclePlan(cyclePlans[name]) : null;
    const timelineDates = [...trainingDates, ...historyEntries.map(entry => entry.date)].filter(Boolean).sort();
    return {
      workouts: trainingDates.length,
      xp: trainingDates.length * 200,
      achievements: awards.length,
      kudos: awards.reduce((total, award) => total + award.kudos.length, 0),
      records: historyEntries.length,
      completedSessions: plan?.completed.length || 0,
      prescribedSessions: plan ? plan.totalCycles * plan.workoutIds.length : 0,
      firstTraining: timelineDates[0] || "",
      lastTraining: timelineDates[timelineDates.length - 1] || "",
    };
  })() : null;

  useEffect(() => {
    const defaultProfiles = students.map((item, index) => ({
      ...item,
      birthDate: "",
      active: true,
      quarantined: false,
      avatarGender: index % 2 === 0 ? "female" : "male",
    }));
    let nextProfiles = defaultProfiles;
    const stored = window.localStorage.getItem("rpg-terra-practitioners");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) nextProfiles = parsed.map((item, index) => ({
          ...item,
          quarantined: Boolean(item.quarantined),
          avatarGender: item.avatarGender || (index % 2 === 0 ? "female" : "male"),
        }));
      } catch {
        window.localStorage.removeItem("rpg-terra-practitioners");
      }
    }
    if (!window.localStorage.getItem(demoPractitionerMigrationKey)) {
      const additions = defaultProfiles.filter((item) => ["Beatriz", "Davi"].includes(item.name) && !nextProfiles.some((profile) => profile.name === item.name));
      nextProfiles = [...nextProfiles, ...additions];
      window.localStorage.setItem(demoPractitionerMigrationKey, "1");
    }
    setAdminStudents(nextProfiles);
    window.localStorage.setItem("rpg-terra-practitioners", JSON.stringify(nextProfiles));
    setPractitionersLoaded(true);
  }, []);

  useEffect(() => {
    if (!practitionersLoaded) return;
    window.localStorage.setItem("rpg-terra-practitioners", JSON.stringify(adminStudents));
  }, [adminStudents, practitionersLoaded]);

  useEffect(() => {
    setDoneBlocks([]);
    setEditingLoad(null);
    setLoadDraft("");
    setExerciseEdit(null);
  }, [studentPrescriptionSignature]);

  useEffect(() => {
    if (profileTab !== "history" || !highlightedHistoryId) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`history-record-${highlightedHistoryId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [profileTab, highlightedHistoryId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("area") !== "treinador") return;
    setTrainerStandalone(true);
    setAdminTab("exercises");
    setShowAdmin(true);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const name = params.get("praticante");
    if (!name) return;
    setActiveStudent({
      name,
      className: params.get("classe") || "Forjador",
      level: Number(params.get("nivel")) || 1,
      initials: params.get("iniciais") || name.slice(0, 2).toUpperCase(),
      color: params.get("cor") || "ember",
      avatarGender: params.get("genero") || "female",
      pin: params.get("pin") || "0000",
    });
    setIsPractitionerTab(true);
    setScreen("pin");
  }, []);

  useEffect(() => {
    function readWorkoutLibrary() {
      const stored = window.localStorage.getItem("rpg-terra-workout-library");
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as Array<WorkoutTemplate & { tier?: WorkoutTier }>;
          if (Array.isArray(parsed) && parsed.length) {
            const normalized = parsed.map(workout => ({
              ...workout,
              tier: normalizeWorkoutTier(workout.tier, defaultWorkoutLibrary.find(item => item.id === workout.id)?.tier || "escudeiro"),
            }));
            setWorkoutLibrary(normalized);
            window.localStorage.setItem("rpg-terra-workout-library", JSON.stringify(normalized));
          }
          return;
        } catch {
          window.localStorage.removeItem("rpg-terra-workout-library");
        }
      }
      window.localStorage.setItem("rpg-terra-workout-library", JSON.stringify(defaultWorkoutLibrary));
      setWorkoutLibrary(defaultWorkoutLibrary);
    }
    readWorkoutLibrary();
    const handleLocalSync = (event: Event) => {
      const message = (event as CustomEvent<TrainingSyncMessage>).detail;
      if (!message || message.type === "library") readWorkoutLibrary();
    };
    const handleVisibility = () => { if (document.visibilityState === "visible") readWorkoutLibrary(); };
    const channel = "BroadcastChannel" in window ? new BroadcastChannel(trainingSyncChannelName) : null;
    const handleChannelSync = (event: MessageEvent<TrainingSyncMessage>) => {
      if (event.data?.type === "library") readWorkoutLibrary();
    };
    channel?.addEventListener("message", handleChannelSync);
    window.addEventListener("storage", readWorkoutLibrary);
    window.addEventListener("focus", readWorkoutLibrary);
    window.addEventListener(trainingSyncChannelName, handleLocalSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("storage", readWorkoutLibrary);
      window.removeEventListener("focus", readWorkoutLibrary);
      window.removeEventListener(trainingSyncChannelName, handleLocalSync);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.removeEventListener("message", handleChannelSync);
      channel?.close();
    };
  }, []);

  useEffect(() => {
    function readCycleData() {
      const demoPlans: CyclePlans = {
        Beatriz: {
          totalCycles: 3,
          workoutIds: defaultWorkoutLibrary.slice(0, 4).map((workout) => workout.id),
          completed: [
            { workout: "A", workoutId: defaultWorkoutLibrary[0].id, workoutName: defaultWorkoutLibrary[0].name, date: localIsoDate(new Date(Date.now() - 8 * 86400000)) },
            { workout: "B", workoutId: defaultWorkoutLibrary[1].id, workoutName: defaultWorkoutLibrary[1].name, date: localIsoDate(new Date(Date.now() - 6 * 86400000)) },
            { workout: "C", workoutId: defaultWorkoutLibrary[2].id, workoutName: defaultWorkoutLibrary[2].name, date: localIsoDate(new Date(Date.now() - 3 * 86400000)) },
          ],
          assignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)),
          updatedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
        },
        Davi: {
          totalCycles: 1,
          workoutIds: defaultWorkoutLibrary.slice(0, 2).map((workout) => workout.id),
          completed: [
            { workout: "A", workoutId: defaultWorkoutLibrary[0].id, workoutName: defaultWorkoutLibrary[0].name, date: localIsoDate(new Date(Date.now() - 5 * 86400000)) },
            { workout: "B", workoutId: defaultWorkoutLibrary[1].id, workoutName: defaultWorkoutLibrary[1].name, date: localIsoDate(new Date(Date.now() - 1 * 86400000)) },
          ],
          assignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)),
          updatedAt: new Date(Date.now() - 9 * 86400000).toISOString(),
        },
      };
      const storedPlans = window.localStorage.getItem("rpg-terra-cycle-plans");
      if (storedPlans) {
        try {
          const parsed = JSON.parse(storedPlans) as Record<string, Partial<CyclePlan>>;
          let normalized = Object.fromEntries(Object.entries(parsed).map(([name, plan]) => [name, normalizeCyclePlan(plan)])) as CyclePlans;
          if (!window.localStorage.getItem(demoSequenceMigrationKey)) {
            normalized = Object.fromEntries(Object.entries(normalized).map(([name,plan]) => {
              const sequenceLength = demoSequenceLengths[name];
              if (!sequenceLength) return [name,plan];
              const workoutIds = defaultWorkoutLibrary.slice(0,sequenceLength).map(workout => workout.id);
              const sequenceChanged = plan.workoutIds.length !== workoutIds.length || plan.workoutIds.some((id,index) => id !== workoutIds[index]);
              return [name,{...plan,workoutIds,completed:sequenceChanged ? [] : plan.completed,assignedAt:sequenceChanged ? localIsoDate() : plan.assignedAt}];
            })) as CyclePlans;
            window.localStorage.setItem(demoSequenceMigrationKey,"1");
          }
          if (!window.localStorage.getItem(demoCycleMigrationKey)) {
            normalized = {
              ...normalized,
              ...Object.fromEntries(Object.entries(demoPlans).filter(([name]) => !normalized[name])),
            };
            window.localStorage.setItem(demoCycleMigrationKey, "1");
          }
          setCyclePlans(normalized);
          window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(normalized));
        } catch {
          window.localStorage.removeItem("rpg-terra-cycle-plans");
        }
      } else {
        const seeded: CyclePlans = {
          Ana: { totalCycles: 6, workoutIds: defaultSequenceIds, completed: [{workout:"A",workoutId:defaultSequenceIds[0],workoutName:defaultWorkoutLibrary[0].name,date:localIsoDate(new Date(Date.now()-4*86400000))},{workout:"B",workoutId:defaultSequenceIds[1],workoutName:defaultWorkoutLibrary[1].name,date:localIsoDate(new Date(Date.now()-2*86400000))}], assignedAt: localIsoDate() },
          Carlos: { totalCycles: 4, workoutIds: defaultSequenceIds.slice(0,2), completed: [], assignedAt: localIsoDate() },
          Luiza: { totalCycles: 6, workoutIds: defaultSequenceIds.slice(0,2), completed: [], assignedAt: localIsoDate() },
          Marcos: { totalCycles: 5, workoutIds: defaultSequenceIds, completed: [], assignedAt: localIsoDate() },
          ...demoPlans,
        };
        window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(seeded));
        window.localStorage.setItem(demoSequenceMigrationKey,"1");
        window.localStorage.setItem(demoCycleMigrationKey,"1");
        setCyclePlans(seeded);
      }
      const storedLoads = window.localStorage.getItem("rpg-terra-exercise-loads");
      if (storedLoads) setExerciseLoadHistory(JSON.parse(storedLoads));
      else {
        const seededLoads: ExerciseLoadHistory = { Ana: {
          "Levantamento terra": [{load:"60 kg",date:localIsoDate()},{load:"50 kg",date:localIsoDate(new Date(Date.now()-14*86400000))}],
          "Kettlebell swing": [{load:"20 kg",date:localIsoDate()},{load:"16 kg",date:localIsoDate(new Date(Date.now()-10*86400000))}],
        }};
        window.localStorage.setItem("rpg-terra-exercise-loads", JSON.stringify(seededLoads));
        setExerciseLoadHistory(seededLoads);
      }
    }
    readCycleData();
    const handleLocalSync = (event: Event) => {
      const message = (event as CustomEvent<TrainingSyncMessage>).detail;
      if (!message || message.type === "prescription") readCycleData();
    };
    const handleVisibility = () => { if (document.visibilityState === "visible") readCycleData(); };
    const channel = "BroadcastChannel" in window ? new BroadcastChannel(trainingSyncChannelName) : null;
    const handleChannelSync = (event: MessageEvent<TrainingSyncMessage>) => {
      if (event.data?.type === "prescription") readCycleData();
    };
    channel?.addEventListener("message", handleChannelSync);
    window.addEventListener("storage", readCycleData);
    window.addEventListener("focus", readCycleData);
    window.addEventListener(trainingSyncChannelName, handleLocalSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("storage", readCycleData);
      window.removeEventListener("focus", readCycleData);
      window.removeEventListener(trainingSyncChannelName, handleLocalSync);
      document.removeEventListener("visibilitychange", handleVisibility);
      channel?.removeEventListener("message", handleChannelSync);
      channel?.close();
    };
  }, []);

  useEffect(() => {
    function readExerciseSubstitutions() {
      const stored = window.localStorage.getItem("rpg-terra-exercise-substitutions");
      if (!stored) {
        setExerciseSubstitutions({});
        return;
      }
      try {
        const parsed = JSON.parse(stored) as ExerciseSubstitutions;
        setExerciseSubstitutions(parsed && typeof parsed === "object" ? parsed : {});
      } catch {
        window.localStorage.removeItem("rpg-terra-exercise-substitutions");
        setExerciseSubstitutions({});
      }
    }
    readExerciseSubstitutions();
    window.addEventListener("storage", readExerciseSubstitutions);
    window.addEventListener("focus", readExerciseSubstitutions);
    return () => {
      window.removeEventListener("storage", readExerciseSubstitutions);
      window.removeEventListener("focus", readExerciseSubstitutions);
    };
  }, []);

  useEffect(() => {
    function readLog() {
      const addDemoActivities = !window.localStorage.getItem(demoActivityMigrationKey);
      const stored = window.localStorage.getItem("rpg-terra-training-log");
      const today = new Date().getDate();
      const makeDates = (days: number[]) => days.filter(day => day <= today).map(day => `${monthPrefix}-${String(day).padStart(2,"0")}`);
      let nextLog: TrainingLog;
      if (stored) {
        try {
          nextLog = JSON.parse(stored) as TrainingLog;
        } catch {
          nextLog = {};
        }
      } else {
        nextLog = { Ana: makeDates([1,2,4,5,7,8,10]), Luiza: makeDates([1,3,5,7,9]), Carlos: makeDates([2,4,6,8]), Marcos: makeDates([1,4,8]) };
      }
      if (addDemoActivities) {
        if (!nextLog.Beatriz) nextLog.Beatriz = makeDates([2,4,6,8,11,13]);
        if (!nextLog.Davi) nextLog.Davi = makeDates([5,9]);
      }
      window.localStorage.setItem("rpg-terra-training-log", JSON.stringify(nextLog));
      setTrainingLog(nextLog);

      let libraryForHistory = defaultWorkoutLibrary;
      let loadsForHistory: ExerciseLoadHistory = {};
      try {
        const storedLibrary = window.localStorage.getItem("rpg-terra-workout-library");
        const parsedLibrary = storedLibrary ? JSON.parse(storedLibrary) as WorkoutTemplate[] : null;
        if (Array.isArray(parsedLibrary) && parsedLibrary.length) libraryForHistory = parsedLibrary;
      } catch { /* mantém a biblioteca padrão para recuperar registros antigos */ }
      try {
        const storedLoads = window.localStorage.getItem("rpg-terra-exercise-loads");
        if (storedLoads) loadsForHistory = JSON.parse(storedLoads) as ExerciseLoadHistory;
      } catch { /* registros antigos continuam legíveis sem a carga em cache */ }

      const storedHistory = window.localStorage.getItem("rpg-terra-workout-history");
      const historySeed = { Ana: [
        { date: localIsoDate(new Date(Date.now()-4*86400000)), workoutId: defaultSequenceIds[0], workoutName: defaultWorkoutLibrary[0].name, letter: "A", sequence: "ABC", cycleNumber: 1 },
        { date: localIsoDate(new Date(Date.now()-2*86400000)), workoutId: defaultSequenceIds[1], workoutName: defaultWorkoutLibrary[1].name, letter: "B", sequence: "ABC", cycleNumber: 1 },
      ] };
      let cachedHistory: WorkoutHistory;
      try {
        cachedHistory = normalizeWorkoutHistory(storedHistory ? JSON.parse(storedHistory) : historySeed, libraryForHistory, loadsForHistory);
      } catch {
        cachedHistory = normalizeWorkoutHistory(historySeed, libraryForHistory, loadsForHistory);
      }
      if (addDemoActivities) {
        const scenarioHistory = normalizeWorkoutHistory({
          Beatriz: [
            { date: localIsoDate(new Date(Date.now() - 8 * 86400000)), workoutId: defaultWorkoutLibrary[0].id, workoutName: defaultWorkoutLibrary[0].name, letter: "A", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 6 * 86400000)), workoutId: defaultWorkoutLibrary[1].id, workoutName: defaultWorkoutLibrary[1].name, letter: "B", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 3 * 86400000)), workoutId: defaultWorkoutLibrary[2].id, workoutName: defaultWorkoutLibrary[2].name, letter: "C", sequence: "ABCD", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 12 * 86400000)) },
          ],
          Davi: [
            { date: localIsoDate(new Date(Date.now() - 5 * 86400000)), workoutId: defaultWorkoutLibrary[0].id, workoutName: defaultWorkoutLibrary[0].name, letter: "A", sequence: "AB", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)) },
            { date: localIsoDate(new Date(Date.now() - 1 * 86400000)), workoutId: defaultWorkoutLibrary[1].id, workoutName: defaultWorkoutLibrary[1].name, letter: "B", sequence: "AB", cycleNumber: 1, prescriptionAssignedAt: localIsoDate(new Date(Date.now() - 9 * 86400000)) },
          ],
        }, libraryForHistory, loadsForHistory);
        cachedHistory = mergeWorkoutHistory(cachedHistory, scenarioHistory);
        window.localStorage.setItem(demoActivityMigrationKey, "1");
      }
      window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(cachedHistory));
      setWorkoutHistory(cachedHistory);

      void (async () => {
        try {
          const response = await fetch("/api/workout-history", { cache: "no-store" });
          if (!response.ok) throw new Error("Histórico indisponível");
          const payload = await response.json() as { entries?: WorkoutHistoryEntry[] };
          const remoteHistory = normalizeWorkoutHistory(payload.entries || [], libraryForHistory, loadsForHistory);
          const remoteIds = new Set(flattenWorkoutHistory(remoteHistory).map((entry) => entry.id));
          const missingEntries = flattenWorkoutHistory(cachedHistory).filter((entry) => !remoteIds.has(entry.id));
          if (missingEntries.length) await persistWorkoutHistory(missingEntries);
          const mergedHistory = mergeWorkoutHistory(remoteHistory, cachedHistory);
          setWorkoutHistory(mergedHistory);
          window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(mergedHistory));
          setHistoryStorage("synced");
        } catch {
          setHistoryStorage("local");
        }
      })();
    }
    readLog();
    window.addEventListener("storage", readLog);
    window.addEventListener("focus", readLog);
    return () => { window.removeEventListener("storage", readLog); window.removeEventListener("focus", readLog); };
  }, [monthPrefix]);

  useEffect(() => {
    const stored = window.localStorage.getItem("rpg-terra-achievements");
    const today = localIsoDate();
    let nextAwards: AchievementAward[];
    try {
      nextAwards = stored ? JSON.parse(stored) as AchievementAward[] : [
        { id: "award-ana-1", student: "Ana", achievementId: "five-bars", date: today, kudos: ["Luiza", "Carlos"] },
        { id: "award-luiza-1", student: "Luiza", achievementId: "10k", date: today, kudos: ["Ana"] },
        { id: "award-carlos-1", student: "Carlos", achievementId: "support", date: today, kudos: [] },
      ];
    } catch {
      nextAwards = [];
    }
    if (!window.localStorage.getItem(demoAchievementMigrationKey)) {
      if (!nextAwards.some((award) => award.id === "award-beatriz-demo")) nextAwards.push({ id: "award-beatriz-demo", student: "Beatriz", achievementId: "marathon", date: localIsoDate(new Date(Date.now() - 2 * 86400000)), kudos: ["Ana", "Luiza"] });
      if (!nextAwards.some((award) => award.id === "award-davi-demo")) nextAwards.push({ id: "award-davi-demo", student: "Davi", achievementId: "one-bar", date: localIsoDate(new Date(Date.now() - 1 * 86400000)), kudos: ["Carlos"] });
      window.localStorage.setItem(demoAchievementMigrationKey, "1");
    }
    window.localStorage.setItem("rpg-terra-achievements", JSON.stringify(nextAwards));
    setAchievementAwards(nextAwards);
  }, []);

  useEffect(() => {
    function readMenstrualSettings() {
      const stored = window.localStorage.getItem("rpg-terra-menstrual-settings");
      let nextSettings: MenstrualSettings = {};
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as MenstrualSettings;
          nextSettings = parsed && typeof parsed === "object" ? parsed : {};
        } catch {
          window.localStorage.removeItem("rpg-terra-menstrual-settings");
        }
      }
      if (!window.localStorage.getItem(demoMenstrualMigrationKey)) {
        if (!nextSettings.Beatriz) nextSettings.Beatriz = {
          startDate: localIsoDate(new Date(Date.now() - 26 * 86400000)),
          cycleLength: 28,
          periodLength: 4,
          loadPercent: 70,
          periodActive: true,
        };
        window.localStorage.setItem(demoMenstrualMigrationKey, "1");
      }
      window.localStorage.setItem("rpg-terra-menstrual-settings", JSON.stringify(nextSettings));
      setMenstrualSettings(nextSettings);
    }
    readMenstrualSettings();
    window.addEventListener("storage", readMenstrualSettings);
    window.addEventListener("focus", readMenstrualSettings);
    return () => { window.removeEventListener("storage", readMenstrualSettings); window.removeEventListener("focus", readMenstrualSettings); };
  }, []);

  function chooseStudent(item: typeof students[number]) {
    const gender = "avatarGender" in item ? String(item.avatarGender) : "female";
    const params = new URLSearchParams({ praticante: item.name, classe: item.className, nivel: String(item.level), iniciais: item.initials, cor: item.color, genero: gender, pin: item.pin });
    window.open(`${window.location.pathname}?${params.toString()}`, "_blank");
  }

  function enterDigit(digit: string) {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) setTimeout(() => {
      if (next === student.pin) {
        setPinError(false);
        setProfileTab("achievements");
        setScreen("workout");
      } else {
        setPinError(true);
        setPin("");
      }
    }, 180);
  }

  function exitSession() {
    if (isPractitionerTab || trainerStandalone) {
      window.close();
      return;
    }
    setPin("");
    setDoneBlocks([]);
    setExerciseEdit(null);
    setScreen("select");
  }

  function addStudent(event: React.FormEvent) {
    event.preventDefault();
    if (!newStudent.name.trim() || !newStudent.birthDate) return;
    const initials = newStudent.name.trim().split(" ").slice(0, 2).map(part => part[0]).join("").toUpperCase();
    setAdminStudents([...adminStudents, { name: newStudent.name.trim(), className: newStudent.className, birthDate: newStudent.birthDate, level: 1, initials, color: "ember", pin: "0000", active: true, quarantined: false, avatarGender: newStudent.avatarGender }]);
    setNewStudent({ name: "", className: "Forjador", birthDate: "", avatarGender: "female" });
    setShowNewPractitioner(false);
  }

  function addExercise(event: React.FormEvent) {
    event.preventDefault();
    if (!newExercise.name.trim() || !newExercise.prescription.trim()) return;
    setAdminExercises([...adminExercises, { id: createId("catalog-exercise"), ...newExercise, name: newExercise.name.trim(), prescription: newExercise.prescription.trim() }]);
    setNewExercise({ name: "", category: "Força", movementPattern: "", prescription: "" });
  }

  function saveAdminExerciseEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingAdminExercise?.name.trim() || !editingAdminExercise.prescription.trim()) return;
    setAdminExercises(adminExercises.map(item => item.id === editingAdminExercise.id ? {
      ...editingAdminExercise,
      name: editingAdminExercise.name.trim(),
      prescription: editingAdminExercise.prescription.trim(),
    } : item));
    setEditingAdminExercise(null);
  }

  function confirmExerciseRemoval() {
    if (!pendingExerciseRemoval) return;
    setAdminExercises(adminExercises.filter(item => item.id !== pendingExerciseRemoval.id));
    setPendingExerciseRemoval(null);
  }

  function resetExerciseListView() {
    setExerciseSortMode("alphabetical");
    setExerciseCategoryFilter("Todas");
    setExerciseMovementFilter("Todos");
  }

  function openTrainerArea() {
    const trainerUrl = new URL(window.location.href);
    trainerUrl.search = "";
    trainerUrl.hash = "";
    trainerUrl.searchParams.set("area", "treinador");
    window.open(trainerUrl.toString(), "_blank", "noopener,noreferrer");
  }

  function closeTrainerArea() {
    if (trainerStandalone) {
      window.close();
      return;
    }
    resetExerciseListView();
    setEditingAdminExercise(null);
    setPendingExerciseRemoval(null);
    setShowAdmin(false);
  }

  function openExerciseAdminTab() {
    resetExerciseListView();
    setAdminTab("exercises");
  }

  function openWorkoutAdminTab() {
    const selectedStudent = adminStudents.some((item) => item.active && item.name === cyclePrescription.student)
      ? cyclePrescription.student
      : adminStudents.find((item) => item.active)?.name || cyclePrescription.student;
    setAdminTab("workouts");
    selectPrescriptionStudent(selectedStudent);
  }

  function historyForCompletion(completion: CycleCompletion, completionIndex: number) {
    if (completion.historyEntryId) {
      const exactEntry = studentWorkoutHistory.find((entry) => entry.id === completion.historyEntryId);
      if (exactEntry) return exactEntry;
    }

    const matchingEntries = studentWorkoutHistory
      .filter((entry) => entry.date === completion.date && entry.letter === completion.workout && (!completion.workoutId || entry.workoutId === completion.workoutId))
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    const previousMatches = studentCycle.completed.slice(0, completionIndex).filter((item) =>
      item.date === completion.date && item.workout === completion.workout && (!completion.workoutId || item.workoutId === completion.workoutId),
    ).length;
    return matchingEntries[previousMatches] || matchingEntries[0] || null;
  }

  function openCompletedWorkoutRecord(completion: CycleCompletion, completionIndex: number) {
    const entry = historyForCompletion(completion, completionIndex);
    setPendingHistoryDelete(null);
    setProfileTab("history");
    if (!entry) {
      setHighlightedHistoryId(null);
      setHistoryNotice("O treino foi concluído, mas o registro detalhado desta sessão ainda não está disponível.");
      return;
    }
    setHighlightedHistoryId(entry.id);
    setHistoryNotice(`Registro de ${new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR")} aberto a partir do ciclo de treino.`);
  }

  function completeWorkout() {
    if (completedBlocks !== currentBlocks.length || currentBlocks.length === 0) return;
    const today = localIsoDate();
    const completedAt = new Date().toISOString();
    const currentDates = trainingLog[student.name] || [];
    const nextLog = { ...trainingLog, [student.name]: [...currentDates, today] };
    window.localStorage.setItem("rpg-terra-training-log", JSON.stringify(nextLog));
    setTrainingLog(nextLog);
    const currentPlan = normalizeCyclePlan(cyclePlans[student.name]);
    const historyEntry: WorkoutHistoryEntry = {
      id: createId("history"),
      studentName: student.name,
      date: today,
      completedAt,
      workoutId: currentWorkout.id,
      workoutName: currentWorkout.name,
      letter: nextWorkoutLetter,
      sequence: studentSequence,
      cycleNumber: Math.floor(currentPlan.completed.length / studentWorkoutCount) + 1,
      prescriptionAssignedAt: currentPlan.assignedAt,
      ...(cycleLoadAdjustment ? { loadPercent: cycleLoadAdjustment.loadPercent } : {}),
      blocks: snapshotWorkoutBlocks(currentWorkout, student.name, exerciseLoadHistory, cycleLoadAdjustment?.loadPercent),
    };
    const nextHistory = { ...workoutHistory, [student.name]: [...(workoutHistory[student.name] || []), historyEntry] };
    window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(nextHistory));
    setWorkoutHistory(nextHistory);
    void persistWorkoutHistory([historyEntry]).then(() => setHistoryStorage("synced")).catch(() => setHistoryStorage("local"));
    if (currentPlan.completed.length < currentPlan.totalCycles * currentPlan.workoutIds.length) {
      const completion: CycleCompletion = { workout: nextWorkoutLetter, workoutId: currentWorkout.id, workoutName: currentWorkout.name, date: today, historyEntryId: historyEntry.id };
      const nextPlan = { ...currentPlan, completed: [...currentPlan.completed, completion] };
      const allPlans = { ...cyclePlans, [student.name]: nextPlan };
      setCyclePlans(allPlans);
      window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(allPlans));
    }
    setLastCompletedWorkout(currentWorkout.name);
    setDoneBlocks([]);
    setScreen("complete");
  }

  async function deleteWorkoutHistoryEntry(entry: WorkoutHistoryEntry) {
    setHistoryNotice("");
    try {
      const response = await fetch(`/api/workout-history?id=${encodeURIComponent(entry.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("delete failed");
      const nextEntries = (workoutHistory[entry.studentName] || []).filter((item) => item.id !== entry.id);
      const nextHistory = { ...workoutHistory, [entry.studentName]: nextEntries };
      setWorkoutHistory(nextHistory);
      window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(nextHistory));
      setPendingHistoryDelete(null);
      if (highlightedHistoryId === entry.id) setHighlightedHistoryId(null);
      setHistoryNotice("Registro excluído. A prescrição atual e o XP não foram alterados.");
      setHistoryStorage("synced");
    } catch {
      setHistoryNotice("Não foi possível excluir agora. O registro continua preservado.");
    }
  }

  function activePrescriptionExercises(exerciseName: string) {
    const normalizedName = normalizeExerciseSearch(exerciseName);
    const studentChanges = exerciseSubstitutions[student.name] || [];
    return studentCycle.workoutIds.flatMap((workoutId) => {
      const template = workoutLibrary.find((workout) => workout.id === workoutId)
        || defaultWorkoutLibrary.find((workout) => workout.id === workoutId);
      if (!template) return [];
      const prescribedWorkout = applyExerciseSubstitutions(
        template,
        studentChanges.filter((change) => change.workoutId === workoutId)
      );
      return prescribedWorkout.blocks.flatMap((block) => block.exercises);
    }).filter((exercise) => normalizeExerciseSearch(exercise.name) === normalizedName);
  }

  function loadHistoryForExercise(exerciseName: string) {
    return exerciseLoadEntries(exerciseLoadHistory[student.name] || {}, exerciseName);
  }

  function prescribedDefaultLoad(exerciseName: string) {
    const sharedExercise = activePrescriptionExercises(exerciseName)
      .find((exercise) => exercise.defaultLoad && exercise.defaultLoad !== "—");
    return sharedExercise?.defaultLoad || exerciseCatalogLoad(exerciseName);
  }

  function preferredExerciseLoad(exerciseName: string, ownDefaultLoad?: string) {
    return loadHistoryForExercise(exerciseName)[0]?.load
      || (ownDefaultLoad && ownDefaultLoad !== "—" ? ownDefaultLoad : "")
      || prescribedDefaultLoad(exerciseName);
  }

  function saveExerciseLoad(exercise: WorkoutExercise) {
    const value = loadDraft.trim();
    if (!value) return;
    const exerciseName = exercise.name;
    const studentLoads = exerciseLoadHistory[student.name] || {};
    const existing = loadHistoryForExercise(exerciseName);
    const defaultLoad = preferredExerciseLoad(exerciseName, exercise.defaultLoad);
    const history = existing.length || defaultLoad === "—" ? existing : [{ load: defaultLoad, date: localIsoDate() }];
    const normalizedName = normalizeExerciseSearch(exerciseName);
    const consolidatedLoads = Object.fromEntries(
      Object.entries(studentLoads).filter(([savedName]) => normalizeExerciseSearch(savedName) !== normalizedName)
    );
    const next: ExerciseLoadHistory = { ...exerciseLoadHistory, [student.name]: { ...consolidatedLoads, [exerciseName]: [{ load: value, date: localIsoDate() }, ...history] } };
    setExerciseLoadHistory(next);
    window.localStorage.setItem("rpg-terra-exercise-loads", JSON.stringify(next));
    setEditingLoad(null);
    setLoadDraft("");
  }

  function openExerciseEditor(blockId: string, exercise: WorkoutExercise) {
    setEditingLoad(null);
    setLoadDraft("");
    setExerciseEdit({
      step: "first-confirmation",
      workoutId: currentWorkout.id,
      blockId,
      original: { ...exercise },
      draft: { ...exercise },
    });
  }

  function updateExerciseEditName(value: string) {
    if (!exerciseEdit) return;
    const exact = adminExercises.find(item => normalizeExerciseSearch(item.name) === normalizeExerciseSearch(value));
    setExerciseEdit({
      ...exerciseEdit,
      draft: {
        ...exerciseEdit.draft,
        name: value,
        repetitions: exact?.prescription || exerciseEdit.draft.repetitions,
        defaultLoad: exact ? preferredExerciseLoad(exact.name) : "—",
      },
    });
  }

  function selectExerciseReplacement(item: AdminExercise) {
    if (!exerciseEdit) return;
    setExerciseEdit({
      ...exerciseEdit,
      draft: {
        ...exerciseEdit.draft,
        name: item.name,
        repetitions: item.prescription || exerciseEdit.draft.repetitions,
        defaultLoad: preferredExerciseLoad(item.name),
      },
    });
  }

  function confirmExerciseReplacement() {
    if (!exerciseEdit) return;
    const replacementName = exerciseEdit.draft.name.trim();
    const repetitions = exerciseEdit.draft.repetitions.trim();
    if (!replacementName || !repetitions || normalizeExerciseSearch(replacementName) === normalizeExerciseSearch(exerciseEdit.original.name)) return;
    const change: ExerciseSubstitution = {
      id: createId("exercise-change"),
      workoutId: exerciseEdit.workoutId,
      blockId: exerciseEdit.blockId,
      exerciseId: exerciseEdit.original.id,
      previousName: exerciseEdit.original.name,
      replacementName,
      repetitions,
      defaultLoad: exerciseEdit.draft.defaultLoad || "—",
      changedAt: new Date().toISOString(),
    };
    const next = {
      ...exerciseSubstitutions,
      [student.name]: [...(exerciseSubstitutions[student.name] || []), change],
    };
    setExerciseSubstitutions(next);
    window.localStorage.setItem("rpg-terra-exercise-substitutions", JSON.stringify(next));
    setDoneBlocks(current => current.filter(blockId => blockId !== exerciseEdit.blockId));
    setExerciseEdit(null);
  }

  function openMenstrualCycleEditor() {
    setMenstrualDraft(menstrualSetting ? {
      startDate: menstrualSetting.startDate,
      cycleLength: menstrualSetting.cycleLength,
      periodLength: "",
    } : { startDate: localIsoDate(), cycleLength: 28, periodLength: "" });
    setEditingMenstrualCycle(true);
  }

  function saveMenstrualCycle(event: React.FormEvent) {
    event.preventDefault();
    const configuredPeriodLength = Number(menstrualDraft.periodLength);
    if (!menstrualDraft.startDate || !Number.isFinite(configuredPeriodLength) || configuredPeriodLength < 1) return;
    const setting: MenstrualSetting = {
      startDate: menstrualDraft.startDate,
      cycleLength: Math.max(21, Math.min(40, Number(menstrualDraft.cycleLength) || 28)),
      periodLength: Math.max(1, Math.min(10, configuredPeriodLength)),
      loadPercent: 70,
      periodActive: true,
    };
    const next = { ...menstrualSettings, [student.name]: setting };
    setMenstrualSettings(next);
    window.localStorage.setItem("rpg-terra-menstrual-settings", JSON.stringify(next));
    setEditingMenstrualCycle(false);
  }

  function disableMenstrualCycle() {
    const next = { ...menstrualSettings };
    delete next[student.name];
    setMenstrualSettings(next);
    window.localStorage.setItem("rpg-terra-menstrual-settings", JSON.stringify(next));
    setEditingMenstrualCycle(false);
  }

  function endCurrentPeriod() {
    if (!menstrualSetting) return;
    const next = { ...menstrualSettings, [student.name]: { ...menstrualSetting, periodActive: false } };
    setMenstrualSettings(next);
    window.localStorage.setItem("rpg-terra-menstrual-settings", JSON.stringify(next));
  }

  function prescribeCycles(event: React.FormEvent) {
    event.preventDefault();
    const workoutIds = [...new Set(cyclePrescription.workoutIds)].filter(id => workoutLibrary.some(workout => workout.id === id)).slice(0, 4);
    if (workoutIds.length === 0) return;
    const totalCycles = Math.max(1, Number(cyclePrescription.totalCycles));
    const updatedAt = new Date().toISOString();
    const next = { ...cyclePlans, [cyclePrescription.student]: { totalCycles, workoutIds, completed: [], assignedAt: localIsoDate(), updatedAt } };
    setCyclePlans(next);
    window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(next));
    if (exerciseSubstitutions[cyclePrescription.student]?.length) {
      const nextSubstitutions = { ...exerciseSubstitutions };
      delete nextSubstitutions[cyclePrescription.student];
      setExerciseSubstitutions(nextSubstitutions);
      window.localStorage.setItem("rpg-terra-exercise-substitutions", JSON.stringify(nextSubstitutions));
    }
    setDoneBlocks([]);
    setPrescriptionNotice(`${cyclePrescription.student} recebeu a sequência ${sequenceLabel(workoutIds.length)} · ${totalCycles * workoutIds.length} sessões enviadas para a ficha.`);
    notifyTrainingSync({ type: "prescription", student: cyclePrescription.student, sentAt: Date.now() });
  }

  function selectPrescriptionStudent(name: string) {
    const plan = cyclePlans[name] ? normalizeCyclePlan(cyclePlans[name]) : undefined;
    setPrescriptionNotice("");
    setCyclePrescription({ student: name, totalCycles: plan?.totalCycles || 6, workoutIds: plan?.workoutIds || defaultSequenceIds });
  }

  function togglePrescriptionWorkout(id: string) {
    const selected = cyclePrescription.workoutIds.includes(id);
    if (!selected && cyclePrescription.workoutIds.length >= 4) return;
    setPrescriptionNotice("");
    setCyclePrescription({
      ...cyclePrescription,
      workoutIds: selected ? cyclePrescription.workoutIds.filter(workoutId => workoutId !== id) : [...cyclePrescription.workoutIds, id],
    });
  }

  function movePrescriptionWorkout(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= cyclePrescription.workoutIds.length) return;
    const workoutIds = [...cyclePrescription.workoutIds];
    [workoutIds[index], workoutIds[target]] = [workoutIds[target], workoutIds[index]];
    setCyclePrescription({ ...cyclePrescription, workoutIds });
  }

  function togglePractitioner(index: number) {
    setAdminStudents(adminStudents.map((item, itemIndex) => itemIndex === index ? { ...item, active: !item.active } : item));
  }

  function requestPractitionerRemoval(index: number, action: PractitionerRemovalState["action"]) {
    setRemovingPractitioner(false);
    setPendingPractitionerRemoval({ index, step: "initial", action });
  }

  function reviewPractitionerRemoval() {
    if (!pendingPractitionerRemoval) return;
    setPendingPractitionerRemoval({ ...pendingPractitionerRemoval, step: "trajectory" });
  }

  async function confirmPractitionerRemoval() {
    if (!pendingPractitionerRemoval) return;
    const removedStudent = adminStudents[pendingPractitionerRemoval.index];
    if (!removedStudent) {
      setPendingPractitionerRemoval(null);
      return;
    }

    setRemovingPractitioner(true);
    const name = removedStudent.name;
    if (pendingPractitionerRemoval.action === "quarantine") {
      const quarantinedStudents = adminStudents.map((item, itemIndex) => itemIndex === pendingPractitionerRemoval.index ? { ...item, active: false, quarantined: true } : item);
      const nextActiveStudent = quarantinedStudents.find(item => item.active && !item.quarantined);
      setAdminStudents(quarantinedStudents);
      window.localStorage.setItem("rpg-terra-practitioners", JSON.stringify(quarantinedStudents));
      if (cyclePrescription.student === name) setCyclePrescription({ ...cyclePrescription, student: nextActiveStudent?.name || "" });
      if (achievementForm.student === name) setAchievementForm({ ...achievementForm, student: nextActiveStudent?.name || "" });
      setPendingPractitionerRemoval(null);
      setRemovingPractitioner(false);
      return;
    }

    if (!removedStudent.quarantined) {
      setPendingPractitionerRemoval(null);
      setRemovingPractitioner(false);
      return;
    }

    const historyEntries = workoutHistory[name] || [];
    await Promise.allSettled(historyEntries.map(entry => fetch(`/api/workout-history?id=${encodeURIComponent(entry.id)}`, { method: "DELETE" })));

    const remainingStudents = adminStudents.filter((_, itemIndex) => itemIndex !== pendingPractitionerRemoval.index);
    const removeStudentKey = <T,>(record: Record<string, T>) => {
      const next = { ...record };
      delete next[name];
      return next;
    };
    const nextTrainingLog = removeStudentKey(trainingLog);
    const nextWorkoutHistory = removeStudentKey(workoutHistory);
    const nextCyclePlans = removeStudentKey(cyclePlans);
    const nextLoadHistory = removeStudentKey(exerciseLoadHistory);
    const nextSubstitutions = removeStudentKey(exerciseSubstitutions);
    const nextMenstrualSettings = removeStudentKey(menstrualSettings);
    const nextAwards = achievementAwards
      .filter(award => award.student !== name)
      .map(award => ({ ...award, kudos: award.kudos.filter(sender => sender !== name) }));

    setAdminStudents(remainingStudents);
    setTrainingLog(nextTrainingLog);
    setWorkoutHistory(nextWorkoutHistory);
    setCyclePlans(nextCyclePlans);
    setExerciseLoadHistory(nextLoadHistory);
    setExerciseSubstitutions(nextSubstitutions);
    setMenstrualSettings(nextMenstrualSettings);
    setAchievementAwards(nextAwards);
    window.localStorage.setItem("rpg-terra-practitioners", JSON.stringify(remainingStudents));
    window.localStorage.setItem("rpg-terra-training-log", JSON.stringify(nextTrainingLog));
    window.localStorage.setItem("rpg-terra-workout-history", JSON.stringify(nextWorkoutHistory));
    window.localStorage.setItem("rpg-terra-cycle-plans", JSON.stringify(nextCyclePlans));
    window.localStorage.setItem("rpg-terra-exercise-loads", JSON.stringify(nextLoadHistory));
    window.localStorage.setItem("rpg-terra-exercise-substitutions", JSON.stringify(nextSubstitutions));
    window.localStorage.setItem("rpg-terra-menstrual-settings", JSON.stringify(nextMenstrualSettings));
    window.localStorage.setItem("rpg-terra-achievements", JSON.stringify(nextAwards));

    const nextActiveStudent = remainingStudents.find(item => item.active) || remainingStudents[0];
    if (cyclePrescription.student === name) setCyclePrescription({ ...cyclePrescription, student: nextActiveStudent?.name || "" });
    if (achievementForm.student === name) setAchievementForm({ ...achievementForm, student: nextActiveStudent?.name || "" });
    setPendingPractitionerRemoval(null);
    setRemovingPractitioner(false);
  }

  function restorePractitioner(index: number) {
    setAdminStudents(adminStudents.map((item, itemIndex) => itemIndex === index ? { ...item, active: true, quarantined: false } : item));
  }

  function changePractitionerPin(index: number, pinValue: string) {
    const cleanPin = pinValue.replace(/\D/g, "").slice(0, 4);
    setAdminStudents(adminStudents.map((item, itemIndex) => itemIndex === index ? { ...item, pin: cleanPin } : item));
  }

  function awardAchievement(event: React.FormEvent) {
    event.preventDefault();
    const award: AchievementAward = { id: `award-${Date.now()}`, student: achievementForm.student, achievementId: achievementForm.achievementId, date: localIsoDate(), kudos: [] };
    const next = [award, ...achievementAwards];
    setAchievementAwards(next);
    window.localStorage.setItem("rpg-terra-achievements", JSON.stringify(next));
  }

  function toggleKudos(awardId: string) {
    const next = achievementAwards.map(award => award.id !== awardId ? award : { ...award, kudos: award.kudos.includes(student.name) ? award.kudos.filter(name => name !== student.name) : [...award.kudos, student.name] });
    setAchievementAwards(next);
    window.localStorage.setItem("rpg-terra-achievements", JSON.stringify(next));
  }

  function achievementFor(id: string) {
    return achievementCatalog.find(item => item.id === id) || achievementCatalog[0];
  }

  function openWorkoutBuilder(workout?: WorkoutTemplate) {
    setDuplicatingWorkoutName(null);
    setWorkoutDraft(workout ? JSON.parse(JSON.stringify(workout)) as WorkoutTemplate : blankWorkout());
    setShowAdmin(false);
    setShowGrimoire(true);
  }

  function duplicateWorkout(workout: WorkoutTemplate) {
    const duplicate: WorkoutTemplate = {
      ...JSON.parse(JSON.stringify(workout)) as WorkoutTemplate,
      id: "",
      name: `Cópia de ${workout.name}`,
      blocks: workout.blocks.map(block => ({
        ...block,
        id: createId("block"),
        exercises: block.exercises.map(exercise => ({ ...exercise, id: createId("exercise") })),
      })),
    };
    setDuplicatingWorkoutName(workout.name);
    setWorkoutDraft(duplicate);
    setShowAdmin(false);
    setShowGrimoire(true);
  }

  function closeWorkoutBuilder() {
    setDuplicatingWorkoutName(null);
    setShowGrimoire(false);
    if (trainerStandalone) {
      setAdminTab("workouts");
      setShowAdmin(true);
    }
  }

  function updateWorkoutBlock(blockId: string, changes: Partial<WorkoutBlock>) {
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.map(block => block.id === blockId ? { ...block, ...changes } : block) });
  }

  function addWorkoutBlock() {
    setWorkoutDraft({
      ...workoutDraft,
      blocks: [...workoutDraft.blocks, { id: createId("block"), name: `Bloco ${workoutDraft.blocks.length + 1}`, rounds: 3, exercises: [] }],
    });
  }

  function removeWorkoutBlock(blockId: string) {
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.filter(block => block.id !== blockId) });
  }

  function addExerciseToBlock(blockId: string) {
    const exercise: WorkoutExercise = { id: createId("exercise"), name: "", repetitions: "", defaultLoad: "—" };
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.map(block => block.id === blockId ? { ...block, exercises: [...block.exercises, exercise] } : block) });
  }

  function updateBlockExercise(blockId: string, exerciseId: string, changes: Partial<WorkoutExercise>) {
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.map(block => block.id === blockId ? { ...block, exercises: block.exercises.map(exercise => exercise.id === exerciseId ? { ...exercise, ...changes } : exercise) } : block) });
  }

  function removeBlockExercise(blockId: string, exerciseId: string) {
    setWorkoutDraft({ ...workoutDraft, blocks: workoutDraft.blocks.map(block => block.id === blockId ? { ...block, exercises: block.exercises.filter(exercise => exercise.id !== exerciseId) } : block) });
  }

  function saveGrimoireWorkout(event: React.FormEvent) {
    event.preventDefault();
    const validBlocks = workoutDraft.blocks.filter(block => block.name.trim() && block.exercises.length > 0 && block.exercises.every(exercise => exercise.name.trim() && exercise.repetitions.trim()));
    if (!workoutDraft.name.trim() || validBlocks.length !== workoutDraft.blocks.length || validBlocks.length === 0) return;
    const workout: WorkoutTemplate = {
      ...workoutDraft,
      id: workoutDraft.id || createId("workout"),
      name: workoutDraft.name.trim(),
      blocks: workoutDraft.blocks.map(block => ({ ...block, name: block.name.trim(), rounds: Math.max(1, Number(block.rounds) || 1), exercises: block.exercises.map(exercise => ({ ...exercise, repetitions: exercise.repetitions.trim() })) })),
    };
    const next = workoutDraft.id ? workoutLibrary.map(item => item.id === workoutDraft.id ? workout : item) : [...workoutLibrary, workout];
    setWorkoutLibrary(next);
    setWorkoutTierFilter(workout.tier);
    window.localStorage.setItem("rpg-terra-workout-library", JSON.stringify(next));
    notifyTrainingSync({ type: "library", sentAt: Date.now() });
    setWorkoutDraft(blankWorkout());
    setDuplicatingWorkoutName(null);
    setShowGrimoire(false);
    if (trainerStandalone) {
      setAdminTab("workouts");
      setShowAdmin(true);
    }
  }

  function workoutInUse(id: string) {
    return Object.values(cyclePlans).some(plan => normalizeCyclePlan(plan).workoutIds.includes(id));
  }

  function removeWorkout(id: string) {
    if (workoutInUse(id)) return;
    const next = workoutLibrary.filter(workout => workout.id !== id);
    setWorkoutLibrary(next);
    window.localStorage.setItem("rpg-terra-workout-library", JSON.stringify(next));
    notifyTrainingSync({ type: "library", sentAt: Date.now() });
    setCyclePrescription({ ...cyclePrescription, workoutIds: cyclePrescription.workoutIds.filter(workoutId => workoutId !== id) });
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={exitSession} aria-label={trainerStandalone ? "Fechar área do treinador" : "Voltar ao início"}>
          <img className="brand-logo" src="/terra-logo.png" alt="TERRA" />
        </button>
        {trainerStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeTrainerArea}>Fechar aba</button>
        ) : screen === "select" ? (
          <div className="top-actions">
            <button className="grimoire-top" onClick={() => openWorkoutBuilder()}><span aria-hidden="true">📖</span> Grimório</button>
            <button className="new-practitioner-top" onClick={() => setShowNewPractitioner(true)}>+ Novo praticante</button>
            <button className="admin-link" onClick={openTrainerArea}><span aria-hidden="true">↗</span> Acesso do treinador</button>
          </div>
        ) : (
          <button className="admin-link" onClick={exitSession}>Encerrar sessão</button>
        )}
      </header>

      {screen === "select" && !trainerStandalone && (
        <section className="select-screen page-enter">
          <div className="eyebrow">RPG TERRA · ESTAÇÃO DE TREINO</div>
          <h1>Quem vai treinar?</h1>
          <p className="lead">Escolha seu praticante. Os perfis aparecem por nível e, nos empates, por ordem alfabética.</p>
          <div className="student-grid">
            {sortedActiveStudents.map((item, index) => { const plan=normalizeCyclePlan(cyclePlans[item.name]); const sequence=sequenceLabel(plan.workoutIds.length); return (
              <button className="student-card" key={`${item.name}-${index}`} onClick={() => chooseStudent(item)}>
                <GameAvatar className={item.className} gender={item.avatarGender} level={item.level} />
                <span className="card-badges" aria-label="Últimas insígnias conquistadas">{achievementAwards.filter(award => award.student === item.name).slice(0,4).map(award => <i key={award.id} title={achievementFor(award.achievementId).name}>{achievementFor(award.achievementId).icon}</i>)}</span>
                <span className="student-footer"><span className="student-copy"><strong>{item.name}</strong><small>{item.className}</small></span><span className="student-stats"><span className="card-sequence">TREINO {sequence}</span><span className="level">NÍVEL <b>{item.level}</b></span></span></span>
              </button>
            )})}
          </div>
          <div className="station-note"><span>●</span> Estação disponível</div>
          {completedCyclePlans.length > 0 && <section className="completion-achievements" aria-label="Notificações de tarefas concluídas"><div className="completion-heading"><p className="eyebrow">FEITOS RECENTES</p><h2>Tarefas concluídas</h2></div><div className="completion-balloon-list">{completedCyclePlans.map(([name,rawPlan]) => { const practitioner=adminStudents.find(item=>item.name===name); const plan=normalizeCyclePlan(rawPlan); return <article className="completion-balloon" key={name}>{practitioner && <GameAvatar className={practitioner.className} gender={practitioner.avatarGender} level={practitioner.level} size="tiny" />}<span className="achievement-trophy">★</span><div><small>ACHIEVEMENT DESBLOQUEADO</small><strong>{name}</strong><p>Tarefas concluídas · {plan.totalCycles} ciclos {sequenceLabel(plan.workoutIds.length)} finalizados</p></div></article> })}</div></section>}
          <div className="home-summaries">
            <section className="loot-ranking"><div className="ranking-title"><div><p className="eyebrow">FREQUÊNCIA DO MÊS</p><h2>Dias treinados</h2></div><p>Zera no primeiro dia de cada mês.</p></div><div className="ranking-list">{ranking.map((item,index) => <div className={`ranking-row place-${index+1}`} key={item.name}><span className="rank-position">{index+1}</span><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="rank-name"><strong>{item.name}</strong><small>{item.className}</small></div><div className="loot-gems"><span>{Array.from({length:Math.min(item.points,8)}).map((_,pointIndex) => <i key={pointIndex}>◆</i>)}</span><b>{item.points}</b><small>dias</small></div></div>)}</div></section>
            <section className="home-badge-feed"><div className="ranking-title"><div><p className="eyebrow">INSÍGNIAS</p><h2>Conquistas recentes</h2></div><p>Últimas conquistas de todos.</p></div><div className="home-award-list">{visibleAchievementAwards.length ? visibleAchievementAwards.slice(0,8).map(award => { const badge=achievementFor(award.achievementId); const owner=adminStudents.find(item => item.name === award.student); return <article key={award.id}>{owner && <GameAvatar className={owner.className} gender={owner.avatarGender} level={owner.level} size="tiny" />}<span className="home-award-badge">{badge.icon}</span><div><strong>{award.student}</strong><small>conquistou <b>{badge.name}</b></small></div><time>{new Date(`${award.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}</time></article> }) : <p className="empty-message">As novas insígnias aparecerão aqui.</p>}</div></section>
          </div>
        </section>
      )}

      {screen === "pin" && (
        <section className="pin-screen page-enter">
          <button className="back" onClick={() => setScreen("select")}>← Voltar</button>
          <GameAvatar className={student.className} gender={student.avatarGender} level={student.level} size="small" />
          <p className="eyebrow">OLÁ, {student.name.toUpperCase()}</p>
          <h1>Digite seu PIN</h1>
          <div className="pin-dots" aria-label={`${pin.length} números digitados`}>
            {[0, 1, 2, 3].map(i => <span key={i} className={pin.length > i ? "filled" : ""} />)}
          </div>
          {pinError && <p className="pin-error">PIN incorreto. Tente novamente.</p>}
          <div className="keypad">
            {["1","2","3","4","5","6","7","8","9","", "0", "⌫"].map((key, i) =>
              key ? <button key={i} onClick={() => key === "⌫" ? setPin(pin.slice(0, -1)) : enterDigit(key)}>{key}</button> : <span key={i} />
            )}
          </div>
          <small className="prototype-hint">Digite o PIN definido pelo treinador.</small>
        </section>
      )}

      {screen === "workout" && (
        <section className="workout-screen page-enter">
          <aside className="character-panel">
            <GameAvatar className={student.className} gender={student.avatarGender} level={student.level} size="hero" />
            <p className="eyebrow">PRATICANTE</p>
            <h2>{student.name}</h2>
            <p className="class-name">{student.className} · Nível {student.level}</p>
            <span className="avatar-evolution-chip">Avatar {studentAvatarStage}/{avatarStages.length} · {studentAvatarStage < avatarStages.length ? `próxima evolução no nível ${studentAvatarStage * 6 + 1}` : "evolução máxima"}</span>
            <div className="xp-label"><span>Experiência</span><b>{totalXp.toLocaleString("pt-BR")} / {levelXpTarget.toLocaleString("pt-BR")} XP</b></div>
            <div className="xp-bar"><span style={{width:`${xpProgress}%`}} /></div>
            <div className="workout-counter"><span>Treinos realizados</span><strong>{totalWorkouts}</strong><small>200 XP por treino</small></div>
            <section className="sidebar-achievements"><p className="eyebrow">SALÃO DE CONQUISTAS</p><div className="sidebar-badge-title"><strong>Insígnias</strong><small>{studentAwards.length} conquistadas</small></div><div className="sidebar-badges">{studentAwards.length ? studentAwards.slice(0,6).map(award => { const badge=achievementFor(award.achievementId); return <span key={award.id} title={badge.name}><i>{badge.icon}</i><small>{badge.name}</small></span> }) : <small className="no-badges">Nenhuma insígnia ainda.</small>}</div></section>
          </aside>

          <div className={`quest-panel ${profileTab === "training" ? `workout-tier-view ${currentWorkoutTier}` : ""}`}>
            <nav className="profile-tabs" aria-label="Perfil do praticante">
              <button className={profileTab === "achievements" ? "active" : ""} onClick={() => { setProfileTab("achievements"); setHighlightedHistoryId(null); }}>Perfil</button>
              <button className={profileTab === "training" ? "active" : ""} onClick={() => setProfileTab("training")}>Treino de hoje</button>
              <button className={profileTab === "history" ? "active" : ""} onClick={() => { setProfileTab("history"); setHighlightedHistoryId(null); setHistoryNotice(""); }}>Registro de treinos</button>
            </nav>
            {profileTab === "achievements" ? (
              <div className="achievements-home">
                <section className="cycle-progress">
                  <div className="cycle-title"><div><p className="eyebrow">CICLO DE TREINO</p><h2>Sequência {studentSequence}</h2></div><strong>{Math.min(studentCycle.completed.length,totalCycleWorkouts)}<small> / {totalCycleWorkouts} treinos</small></strong></div>
                  <div className="cycle-grid" style={{"--cycle-count":studentWorkoutCount} as React.CSSProperties}>
                    <div className="cycle-grid-head"><span>Volta</span>{workoutLetters.slice(0,studentWorkoutCount).map(letter => <b key={letter}>{letter}</b>)}</div>
                    {Array.from({length:studentCycle.totalCycles},(_,cycleIndex) => <div className="cycle-row" key={cycleIndex}><span>{cycleIndex+1}</span>{workoutLetters.slice(0,studentWorkoutCount).map((letter,letterIndex) => {
                      const completionIndex=cycleIndex*studentWorkoutCount+letterIndex;
                      const completion=studentCycle.completed[completionIndex];
                      return completion ? <button type="button" className="complete" key={letter} onClick={() => openCompletedWorkoutRecord(completion, completionIndex)} aria-label={`Abrir registro do treino ${letter} concluído em ${new Date(`${completion.date}T12:00:00`).toLocaleDateString("pt-BR")}`}><b>{letter}</b><small>{new Date(`${completion.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</small><em>↗</em></button> : <i className={studentCycle.completed.length === completionIndex ? "next" : ""} key={letter}><b>{letter}</b><small>—</small></i>;
                    })}</div>)}
                  </div>
                  {studentCycle.completed.length > 0 && <p className="cycle-history-hint">Clique em um treino concluído para abrir o registro completo da sessão.</p>}
                </section>
                {student.avatarGender === "female" && <section className={`menstrual-cycle-panel ${menstrualSetting ? "is-active" : "is-optional"}`}>
                  <header className="menstrual-heading"><div><p className="eyebrow">CUIDADO OPCIONAL</p><h2>Ciclo menstrual</h2></div>{menstrualStatus && <strong>{menstrualStatus.day > 0 ? `DIA ${menstrualStatus.day}` : "AGENDADO"}<small>{menstrualStatus.day > 0 ? ` / ${menstrualStatus.cycleLength}` : ""}</small></strong>}</header>
                  {editingMenstrualCycle ? <form className="menstrual-form" onSubmit={saveMenstrualCycle}>
                    <label>Início do ciclo atual<input type="date" max={localIsoDate()} value={menstrualDraft.startDate} onInput={event => setMenstrualDraft({...menstrualDraft,startDate:(event.currentTarget as HTMLInputElement).value})} onChange={event => setMenstrualDraft({...menstrualDraft,startDate:event.target.value})} required /></label>
                    <label>Duração média do ciclo<input type="number" min="21" max="40" value={menstrualDraft.cycleLength} onChange={event => setMenstrualDraft({...menstrualDraft,cycleLength:Number(event.target.value)})} /><small>21 a 40 dias</small></label>
                    <label>Dias de menstruação no fim do ciclo<input type="number" min="1" max="10" placeholder="Informe" value={menstrualDraft.periodLength} onChange={event => setMenstrualDraft({...menstrualDraft,periodLength:event.target.value === "" ? "" : Number(event.target.value)})} required /><small>Obrigatório · últimos 1 a 10 dias</small></label>
                    <div className="menstrual-form-actions"><button type="button" className="secondary" onClick={() => setEditingMenstrualCycle(false)}>Cancelar</button><button className="primary" type="submit">Salvar ciclo</button></div>
                  </form> : menstrualSetting && menstrualStatus ? <>
                    <div className="menstrual-countdown"><div><strong>{menstrualStatus.isMenstruating ? "Período menstrual confirmado" : menstrualSetting.periodActive === false ? "Menstruação encerrada" : menstrualStatus.cycleExpired ? "Ciclo encerrado" : "Acompanhamento ativo"}</strong><small>{menstrualStatus.day === 0 ? `Menstruação prevista em ${menstrualStatus.daysUntilPeriod} ${menstrualStatus.daysUntilPeriod === 1 ? "dia" : "dias"}` : menstrualStatus.isMenstruating ? `${menstrualStatus.daysRemainingInPeriod} ${menstrualStatus.daysRemainingInPeriod === 1 ? "dia restante" : "dias restantes"}, incluindo hoje` : menstrualSetting.periodActive === false ? "Carga normal até registrar um novo ciclo" : menstrualStatus.cycleExpired ? "Registre o início do novo ciclo" : `Menstruação nos dias ${menstrualStatus.menstrualStartDay} a ${menstrualStatus.cycleLength} · começa em ${menstrualStatus.daysUntilPeriod} ${menstrualStatus.daysUntilPeriod === 1 ? "dia" : "dias"}`}</small></div><span>{menstrualStatus.progress}%</span></div>
                    <div className="menstrual-progress" aria-label={`Dia ${menstrualStatus.day} de ${menstrualStatus.cycleLength}`}><span style={{width:`${menstrualStatus.progress}%`}} /></div>
                    {menstrualStatus.isMenstruating ? <div className="menstrual-load-rule"><b>70%</b><span><strong>Carga do dia ativada</strong><small>A carga base permanece salva no histórico.</small></span></div> : <div className="menstrual-normal-rule"><b>100%</b><span><strong>Carga normal</strong><small>Os 70% serão aplicados somente nos últimos {menstrualStatus.periodLength} dias do ciclo.</small></span></div>}
                    <footer className="menstrual-actions"><small>Opcional · dados salvos somente neste navegador.</small><span><button className="secondary" onClick={openMenstrualCycleEditor}>Registrar novo ciclo</button>{menstrualStatus.isMenstruating && <button className="text-button" onClick={endCurrentPeriod}>Encerrar menstruação</button>}<button className="text-button" onClick={disableMenstrualCycle}>Desativar</button></span></footer>
                  </> : <div className="menstrual-empty"><div><strong>Acompanhar somente se você quiser</strong><p>Informe o primeiro dia do ciclo atual e a quantidade de dias de menstruação. A carga de 70% será aplicada somente no intervalo final calculado.</p><small>Nenhuma quantidade de dias vem preenchida: a praticante informa o próprio período.</small></div><button className="primary" onClick={openMenstrualCycleEditor}>Ativar acompanhamento</button></div>}
                  <p className="menstrual-note">Esta é uma estimativa opcional. Ajuste o treino com o treinador conforme sintomas e percepção de esforço.</p>
                </section>}
                <section className="received-kudos"><div className="kudos-heading"><div><p className="eyebrow">APOIO RECEBIDO</p><h2>Seus kudos</h2></div><strong>👏 {receivedKudos.length}</strong></div>{receivedKudos.length ? <div className="kudos-list">{receivedKudos.map((kudo,index) => { const sender=adminStudents.find(item => item.name === kudo.sender); const badge=achievementFor(kudo.achievementId); return <article key={`${kudo.awardId}-${kudo.sender}-${index}`}>{sender && <GameAvatar className={sender.className} gender={sender.avatarGender} level={sender.level} size="tiny" />}<div><strong>{kudo.sender} enviou kudos</strong><small>pela conquista {badge.name}</small></div><span>👏</span></article> })}</div> : <p className="empty-message">Quando um colega enviar kudos, o nome dele aparecerá aqui.</p>}</section>
                <div className="profile-columns">
                  <TrainingCalendar dates={studentTrainingDates} />
                  <section className="recent-workouts"><div className="calendar-heading"><strong>Últimos treinos</strong><small>atividades recentes</small></div>{recentWorkouts.length ? recentWorkouts.map((entry,index) => <article key={`${entry.date}-${entry.workoutId}-${index}`}><span>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}</span><div><strong>{entry.letter} · {entry.workoutName}</strong><small>Treino concluído · +200 XP</small></div></article>) : <p className="empty-message">Nenhum treino registrado.</p>}</section>
                </div>
                <section className="achievement-feed"><div className="feed-title"><div><p className="eyebrow">COMUNIDADE</p><h2>Conquistas dos colegas</h2></div><small>Envie kudos para celebrar</small></div>{visibleAchievementAwards.filter(award => award.student !== student.name).map(award => { const badge=achievementFor(award.achievementId); const colleague=adminStudents.find(item => item.name === award.student); const gaveKudos=award.kudos.includes(student.name); return <article className="feed-card" key={award.id}>{colleague && <GameAvatar className={colleague.className} gender={colleague.avatarGender} level={colleague.level} size="tiny" />}<span className="feed-badge">{badge.icon}</span><div><strong>{award.student} conquistou <b>{badge.name}</b></strong><small>{badge.description}</small></div><button className={gaveKudos ? "gave-kudos" : ""} onClick={() => toggleKudos(award.id)}>👏 {gaveKudos ? "Kudos enviado" : "Dar kudos"} <b>{award.kudos.length}</b></button></article>})}</section>
              </div>
            ) : profileTab === "history" ? (
              <section className="workout-history-view">
                <header className="workout-history-heading">
                  <div><p className="eyebrow">MEMÓRIA DE TREINAMENTO</p><h1>Registro de treinos</h1><p>Cada sessão concluída fica arquivada com os blocos, repetições e cargas usadas naquele dia, mesmo depois de uma nova prescrição.</p></div>
                  <div className="history-summary"><strong>{studentWorkoutHistory.length}</strong><small>{studentWorkoutHistory.length === 1 ? "sessão salva" : "sessões salvas"}</small><span className={`history-storage ${historyStorage}`}>{historyStorage === "synced" ? "Registro protegido" : historyStorage === "loading" ? "Sincronizando" : "Cópia local ativa"}</span></div>
                </header>
                <div className="history-readonly-note"><span>◇</span><div><strong>Retrato fixo da sessão</strong><small>As cargas arquivadas não podem ser editadas. Excluir um registro não altera o XP nem a prescrição atual.</small></div></div>
                {historyNotice && <p className="history-notice" aria-live="polite">{historyNotice}</p>}
                {studentWorkoutHistory.length ? <div className="workout-history-list">{studentWorkoutHistory.map((entry) => {
                  const exerciseTotal = entry.blocks.reduce((total, block) => total + block.exercises.length, 0);
                  const confirmingDelete = pendingHistoryDelete === entry.id;
                  return <article id={`history-record-${entry.id}`} className={`history-session-card ${highlightedHistoryId === entry.id ? "history-highlighted" : ""}`} key={entry.id}>
                    <header className="history-session-header">
                      <time dateTime={entry.date}><b>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit" })}</b><span>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(" de ", " ")}</span></time>
                      <div className="history-session-title"><small>SEQUÊNCIA {entry.sequence} · CICLO {entry.cycleNumber}</small><h2>{entry.letter} · {entry.workoutName}</h2><p>{entry.blocks.length} {entry.blocks.length === 1 ? "bloco" : "blocos"} · {exerciseTotal} {exerciseTotal === 1 ? "exercício" : "exercícios"}{entry.loadPercent ? ` · cargas do dia em ${entry.loadPercent}%` : ""}</p></div>
                      <div className="history-delete-area">{confirmingDelete ? <><small>Excluir definitivamente?</small><span><button type="button" className="secondary" onClick={() => setPendingHistoryDelete(null)}>Cancelar</button><button type="button" className="history-delete-confirm" onClick={() => void deleteWorkoutHistoryEntry(entry)}>Sim, excluir</button></span></> : <button type="button" className="history-delete-button" onClick={() => { setPendingHistoryDelete(entry.id); setHistoryNotice(""); }}>Excluir registro</button>}</div>
                    </header>
                    <div className="history-block-list">{entry.blocks.length ? entry.blocks.map((block, blockIndex) => <section className="history-block-card" key={`${entry.id}-${block.id}`}>
                      <header><span>{entry.letter}{blockIndex + 1}</span><div><small>BLOCO {blockIndex + 1}</small><strong>{block.name}</strong></div><b>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</b></header>
                      <div>{block.exercises.map((exercise, exerciseIndex) => <div className="history-exercise-row" key={`${entry.id}-${block.id}-${exercise.id}`}><span>{exerciseIndex + 1}</span><div><strong>{exercise.name}</strong><small>{exercise.repetitions}</small></div><aside><small>CARGA REGISTRADA</small><b>{exercise.load}</b>{exercise.baseLoad && <em>Base: {exercise.baseLoad}</em>}</aside></div>)}</div>
                    </section>) : <p className="history-legacy-note">Este registro antigo não possui detalhes de blocos e cargas.</p>}</div>
                    <footer><span>Prescrição iniciada em {new Date(`${entry.prescriptionAssignedAt}T12:00:00`).toLocaleDateString("pt-BR")}</span><b>Somente leitura</b></footer>
                  </article>;
                })}</div> : <div className="history-empty"><span>◇</span><h2>Nenhuma sessão arquivada</h2><p>Ao finalizar o próximo treino, blocos e cargas aparecerão aqui automaticamente.</p></div>}
              </section>
            ) : (<>
            <div className="quest-heading">
              <div><p className="eyebrow">TREINO DO DIA · SEQUÊNCIA {studentSequence}</p><h1>Treino {nextWorkoutLetter} · {currentWorkout.name}</h1><p>Conclua cada bloco depois de executar todas as voltas.</p></div>
              <div className="progress-ring" style={{"--progress": `${progress * 3.6}deg`} as React.CSSProperties}><span>{progress}%</span></div>
            </div>
            {cycleLoadAdjustment && <aside className="cycle-load-alert"><strong>{cycleLoadAdjustment.loadPercent}%</strong><div><small>CARGA DO DIA ATIVADA</small><b>Período menstrual confirmado</b><p>As cargas numéricas foram ajustadas para 70%. As cargas-base e todo o histórico permanecem preservados.</p></div></aside>}

            <div className="workout-block-list">
              {currentBlocks.map((block,blockIndex) => {
                const blockDone=doneBlocks.includes(block.id);
                const blockChanges=currentWorkoutChanges.filter(change => change.blockId === block.id);
                return <section className={`workout-block-card ${blockDone ? "block-done" : ""}`} key={block.id}>
                <header className="workout-block-header"><span className="block-code">{nextWorkoutLetter}{blockIndex+1}</span><div><small>BLOCO {blockIndex+1}</small><h3>{block.name}</h3><p>{block.rounds} {block.rounds === 1 ? "volta" : "voltas"}</p></div><button className="block-complete-button" onClick={() => setDoneBlocks(blockDone ? doneBlocks.filter(id => id !== block.id) : [...doneBlocks,block.id])}>{blockDone ? "✓ Bloco concluído" : "Concluir bloco"}</button></header>
                <div className="block-exercises">{block.exercises.map((exercise,exerciseIndex) => {
                  const history=loadHistoryForExercise(exercise.name);
                  const current=preferredExerciseLoad(exercise.name,exercise.defaultLoad);
                  const dayLoad=cycleLoadAdjustment ? adjustedNumericLoad(current,cycleLoadAdjustment.loadPercent) : null;
                  return <div className="block-exercise-row" key={exercise.id}>
                    <span className="exercise-order">{exerciseIndex+1}</span>
                    <div className="exercise-name"><strong>{exercise.name}</strong><small>{exercise.repetitions}</small><button type="button" className="exercise-edit-button" onClick={() => openExerciseEditor(block.id,exercise)}>Editar exercício</button></div>
                    <span className="load-editor">{editingLoad === exercise.id ? <span className="load-input"><input autoFocus value={loadDraft} onChange={e => setLoadDraft(e.target.value)} placeholder="Ex.: 30 kg" /><button onClick={() => saveExerciseLoad(exercise)}>Salvar</button></span> : <span className={`current-load ${dayLoad ? "cycle-adjusted" : ""}`}><small>{dayLoad ? "CARGA DO DIA · 70%" : "CARGA ATUAL"}</small><b>{dayLoad || current}</b>{dayLoad && <em>Base: {current}</em>}<button onClick={() => { setEditingLoad(exercise.id); setLoadDraft(current === "—" ? "" : current); }}>Editar carga</button></span>}
                      {history.length > 1 && <span className="load-history-strip" aria-label={`Histórico de cargas de ${exercise.name}`}>{history.slice(1).map((entry,historyIndex) => <span className="previous-load" key={`${entry.date}-${entry.load}-${historyIndex}`}><small>{new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</small><b>{entry.load}</b><em>{historyIndex === 0 ? "anterior" : `#${historyIndex+1}`}</em></span>)}</span>}
                    </span>
                  </div>
                })}</div>
                {blockChanges.length > 0 && <div className="block-change-log" aria-label={`Alterações do bloco ${blockIndex+1}`}>
                  {blockChanges.map(change => <article key={change.id}><span aria-hidden="true">↻</span><div><small>EXERCÍCIO MODIFICADO PELO TREINADOR · {new Date(change.changedAt).toLocaleDateString("pt-BR")}</small><strong>{change.previousName} <b>→</b> {change.replacementName}</strong></div></article>)}
                </div>}
              </section> })}
            </div>

            <footer className="quest-footer">
              <span>{completedBlocks} de {currentBlocks.length} blocos concluídos</span>
              <button className="primary" disabled={completedBlocks !== currentBlocks.length || currentBlocks.length === 0} onClick={completeWorkout}>Finalizar treino <b>+200 XP</b></button>
            </footer>
            </>)}
          </div>
        </section>
      )}

      {screen === "complete" && (
        <section className="complete-screen page-enter">
          <div className="complete-icon">✓</div>
          <p className="eyebrow">QUEST CONCLUÍDA</p>
          <h1>O trabalho foi feito.</h1>
          <p>{lastCompletedWorkout} foi concluído com sucesso.</p>
          <div className="reward"><small>RECOMPENSA</small><strong>+200 XP</strong><span>Treino registrado</span></div>
          <button className="primary" onClick={exitSession}>{isPractitionerTab ? "Fechar treino" : "Voltar à seleção de personagens"}</button>
        </section>
      )}

      {exerciseEdit && (
        <div className="modal-backdrop exercise-edit-backdrop" onClick={() => setExerciseEdit(null)}>
          <section className="exercise-edit-modal" role="dialog" aria-modal="true" aria-labelledby="exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição de exercício" onClick={() => setExerciseEdit(null)}>×</button>
            {exerciseEdit.step === "first-confirmation" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">↻</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 1ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Editar exercício?</h2></div></div>
              <div className="exercise-current-card"><small>EXERCÍCIO PRESCRITO</small><strong>{exerciseEdit.original.name}</strong><span>{exerciseEdit.original.repetitions}</span></div>
              <p className="exercise-edit-copy">Esta ação abre a troca somente para a prescrição atual de <b>{student.name}</b>. Todos os treinos já registrados continuam intactos.</p>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit(null)}>Cancelar</button><button type="button" className="primary" onClick={() => setExerciseEdit({...exerciseEdit,step:"selection"})}>Sim, editar exercício</button></div>
            </> : exerciseEdit.step === "selection" ? <>
              <div className="exercise-edit-heading"><span aria-hidden="true">⌕</span><div><p className="eyebrow">ESCOLHA DO SUBSTITUTO</p><h2 id="exercise-edit-title">Buscar novo exercício</h2></div></div>
              <p className="exercise-edit-copy">Digite qualquer parte do nome. A lista será filtrada a cada letra.</p>
              <div className="exercise-replacement-form">
                <div className="builder-field"><span className="builder-field-label">Novo exercício</span><ExerciseAutocomplete autoFocus exercise={exerciseEdit.draft} catalog={adminExercises} onNameChange={updateExerciseEditName} onSelect={selectExerciseReplacement} /></div>
                <label>Repetições<input value={exerciseEdit.draft.repetitions} onChange={event => setExerciseEdit({...exerciseEdit,draft:{...exerciseEdit.draft,repetitions:event.target.value}})} placeholder="Ex.: 3 × 10" /></label>
              </div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"first-confirmation"})}>Voltar</button><button type="button" className="primary" disabled={!exerciseEdit.draft.name.trim() || !exerciseEdit.draft.repetitions.trim() || normalizeExerciseSearch(exerciseEdit.draft.name) === normalizeExerciseSearch(exerciseEdit.original.name)} onClick={() => setExerciseEdit({...exerciseEdit,step:"final-confirmation"})}>Continuar</button></div>
            </> : <>
              <div className="exercise-edit-heading"><span aria-hidden="true">!</span><div><p className="eyebrow">ALTERAÇÃO DE PRESCRIÇÃO · 2ª CONFIRMAÇÃO</p><h2 id="exercise-edit-title">Tem certeza?</h2></div></div>
              <div className="exercise-change-preview"><div><small>EXERCÍCIO ATUAL</small><strong>{exerciseEdit.original.name}</strong><span>{exerciseEdit.original.repetitions}</span></div><b aria-hidden="true">→</b><div><small>NOVO EXERCÍCIO</small><strong>{exerciseEdit.draft.name.trim()}</strong><span>{exerciseEdit.draft.repetitions.trim()}</span></div></div>
              <p className="exercise-edit-copy">Ao confirmar, o bloco será reaberto caso já esteja concluído. A mudança ficará registrada abaixo dele como uma alteração feita pelo treinador.</p>
              <div className="history-safety-note"><span aria-hidden="true">◇</span><div><strong>O histórico está protegido</strong><small>Sessões anteriores com {exerciseEdit.original.name} não serão alteradas.</small></div></div>
              <div className="exercise-edit-actions"><button type="button" className="secondary" onClick={() => setExerciseEdit({...exerciseEdit,step:"selection"})}>Voltar</button><button type="button" className="primary" onClick={confirmExerciseReplacement}>Sim, confirmar alteração</button></div>
            </>}
          </section>
        </div>
      )}

      {showGrimoire && (
        <div className="modal-backdrop" onClick={closeWorkoutBuilder}>
          <section className="grimoire-modal" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={closeWorkoutBuilder}>×</button>
            <div className="grimoire-title"><span aria-hidden="true">📖</span><div><p className="eyebrow">BIBLIOTECA DE TREINOS</p><h2>{workoutDraft.id ? "Editar treino" : duplicatingWorkoutName ? "Duplicar treino" : "Novo treino"}</h2>{duplicatingWorkoutName && <small className="duplicate-workout-source">Baseado em “{duplicatingWorkoutName}” · edite antes de salvar a nova cópia</small>}</div></div>
            <form className="grimoire-form" onSubmit={saveGrimoireWorkout}>
              <div className="grimoire-fields">
                <label>Nome do treino<input value={workoutDraft.name} onChange={e => setWorkoutDraft({...workoutDraft, name:e.target.value})} placeholder="Ex.: Força de Base" /></label>
                <label>Nível do treino<select value={workoutDraft.tier} onChange={e => setWorkoutDraft({...workoutDraft, tier:e.target.value as WorkoutTier})}>{workoutTiers.map(tier => <option value={tier.value} key={tier.value}>{tier.label}</option>)}</select></label>
                <label>Disponível para<select value={workoutDraft.assignmentType} onChange={e => { const type=e.target.value as WorkoutTemplate["assignmentType"]; setWorkoutDraft({...workoutDraft, assignmentType:type, target:type === "class" ? "Forjador" : (adminStudents.find(item => item.active)?.name || "")}) }}><option value="class">Uma classe</option><option value="practitioner">Um praticante</option></select></label>
                <label>{workoutDraft.assignmentType === "class" ? "Classe" : "Praticante"}<select value={workoutDraft.target} onChange={e => setWorkoutDraft({...workoutDraft, target:e.target.value})}>{workoutDraft.assignmentType === "class" ? <>{trainingClasses.map(className => <option key={className}>{className}</option>)}<option>Todas</option></> : adminStudents.filter(item => item.active).map(item => <option key={item.name}>{item.name}</option>)}</select></label>
              </div>
              <div className="block-builder-list">
                {workoutDraft.blocks.map((block,blockIndex) => <section className="block-builder-card" key={block.id}>
                  <header><span>{String(blockIndex+1).padStart(2,"0")}</span><label>Nome do bloco<input value={block.name} onChange={e => updateWorkoutBlock(block.id,{name:e.target.value})} placeholder={`Bloco ${blockIndex+1}`} /></label><label className="rounds-field">Voltas<input type="number" min="1" max="20" value={block.rounds} onChange={e => updateWorkoutBlock(block.id,{rounds:Number(e.target.value)})} /></label>{workoutDraft.blocks.length > 1 && <button type="button" className="remove-button" onClick={() => removeWorkoutBlock(block.id)}>Remover bloco</button>}</header>
                  <div className="builder-exercises">{block.exercises.map((exercise,index) => <div className="builder-exercise-row" key={exercise.id}><span>{index+1}</span><div className="builder-field"><span className="builder-field-label">Exercício</span><ExerciseAutocomplete exercise={exercise} catalog={adminExercises} onNameChange={(value) => { const exact=adminExercises.find(item => normalizeExerciseSearch(item.name) === normalizeExerciseSearch(value)); updateBlockExercise(block.id,exercise.id,{name:value,defaultLoad:exact ? exercises.find(item => item.name === exact.name)?.load || "—" : "—"}); }} onSelect={(item) => updateBlockExercise(block.id,exercise.id,{name:item.name,repetitions:item.prescription || exercise.repetitions,defaultLoad:exercises.find(source => source.name === item.name)?.load || "—"})} /></div><label>Repetições<input value={exercise.repetitions} onChange={e => updateBlockExercise(block.id,exercise.id,{repetitions:e.target.value})} placeholder="Ex.: 8 cada ou 30s" /></label><button type="button" className="remove-button" onClick={() => removeBlockExercise(block.id,exercise.id)}>Remover</button></div>)}</div>
                  <button type="button" className="add-exercise-button" onClick={() => addExerciseToBlock(block.id)}>+ Adicionar exercício ao bloco</button>
                </section>)}
              </div>
              <button type="button" className="add-block-button" onClick={addWorkoutBlock}>+ Adicionar novo bloco</button>
              <div className="form-actions"><button type="button" className="secondary" onClick={closeWorkoutBuilder}>Cancelar</button><button className="primary" type="submit">{workoutDraft.id ? "Salvar alterações" : duplicatingWorkoutName ? "Salvar cópia" : "Adicionar à biblioteca"}</button></div>
            </form>
          </section>
        </div>
      )}

      {showNewPractitioner && (
        <div className="modal-backdrop" onClick={() => setShowNewPractitioner(false)}>
          <section className="practitioner-modal" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowNewPractitioner(false)}>×</button>
            <p className="eyebrow">NOVO PERSONAGEM</p>
            <h2>Novo praticante</h2>
            <form className="practitioner-form" onSubmit={addStudent}>
              <label>Classe<select value={newStudent.className} onChange={e => setNewStudent({...newStudent, className:e.target.value})}>{trainingClasses.map(className => <option key={className}>{className}</option>)}</select></label>
              <fieldset className="avatar-choice">
                <legend>Escolha o avatar</legend>
                <button type="button" className={newStudent.avatarGender === "female" ? "selected" : ""} aria-pressed={newStudent.avatarGender === "female"} onClick={() => setNewStudent({...newStudent, avatarGender:"female"})}>
                  <span className="avatar-choice-visual"><GameAvatar className={newStudent.className} gender="female" size="small" /></span>
                  <span className="avatar-choice-copy"><strong>Feminino</strong><small>{newStudent.className}</small></span>
                </button>
                <button type="button" className={newStudent.avatarGender === "male" ? "selected" : ""} aria-pressed={newStudent.avatarGender === "male"} onClick={() => setNewStudent({...newStudent, avatarGender:"male"})}>
                  <span className="avatar-choice-visual"><GameAvatar className={newStudent.className} gender="male" size="small" /></span>
                  <span className="avatar-choice-copy"><strong>Masculino</strong><small>{newStudent.className}</small></span>
                </button>
              </fieldset>
              <label>Nome<input value={newStudent.name} onChange={e => setNewStudent({...newStudent, name:e.target.value})} placeholder="Nome completo" /></label>
              <label className="birth-date-label">Data de nascimento<input type="date" min="1900-01-01" max={localIsoDate()} value={newStudent.birthDate} onClick={event => event.currentTarget.showPicker?.()} onChange={e => setNewStudent({...newStudent, birthDate:e.target.value})} required /><small>Escolha o dia, o mês e o ano no calendário.</small></label>
              <div className="form-actions"><button type="button" className="secondary" onClick={() => setShowNewPractitioner(false)}>Cancelar</button><button className="primary" type="submit">Salvar praticante</button></div>
            </form>
          </section>
        </div>
      )}

      {showAdmin && (
        <div className={trainerStandalone ? "trainer-page-shell page-enter" : "modal-backdrop"} onClick={trainerStandalone ? undefined : closeTrainerArea}>
          <section className={`admin-modal ${trainerStandalone ? "trainer-page" : ""}`} onClick={e => e.stopPropagation()}>
            {!trainerStandalone && <button className="modal-close" onClick={closeTrainerArea}>×</button>}
            <p className="eyebrow">MODO TREINADOR</p>
            <h2>Painel do treinador</h2>
            <div className="admin-tabs">
              <button className={adminTab === "exercises" ? "active" : ""} onClick={openExerciseAdminTab}>Exercícios <b>{adminExercises.length}</b></button>
              <button className={adminTab === "workouts" ? "active" : ""} onClick={openWorkoutAdminTab}>Treinos <b>{workoutLibrary.length}</b></button>
              <button className={adminTab === "practitioners" ? "active" : ""} onClick={() => setAdminTab("practitioners")}>Praticantes <b>{currentAdminStudents.length}</b></button>
              <button className={adminTab === "achievements" ? "active" : ""} onClick={() => setAdminTab("achievements")}>Conquistas <b>{achievementAwards.length}</b></button>
              <button className={adminTab === "avatars" ? "active" : ""} onClick={() => setAdminTab("avatars")}>Avatares <b>{trainingClasses.length * 2 * avatarStages.length}</b></button>
            </div>

            {adminTab === "exercises" && (
              <div className="admin-workspace">
                <form className="admin-form" onSubmit={addExercise}>
                  <div><p className="eyebrow">BIBLIOTECA</p><h3>Cadastrar exercício</h3></div>
                  <label>Nome do exercício<input value={newExercise.name} onChange={e => setNewExercise({...newExercise, name:e.target.value})} placeholder="Ex.: Goblet squat" /></label>
                  <label>Categoria<select value={newExercise.category} onChange={e => setNewExercise({...newExercise, category:e.target.value})}><option>Força</option><option>Auxiliar</option><option>Mobilidade</option><option>Metabólico</option><option>Controle corporal</option></select></label>
                  <label>Padrão de movimento <small>(opcional)</small><select value={newExercise.movementPattern} onChange={e => setNewExercise({...newExercise, movementPattern:e.target.value as ExerciseMovementPattern})}><option value="">Sem padrão de movimento</option>{movementPatterns.map(pattern => <option key={pattern}>{pattern}</option>)}</select></label>
                  <label>Prescrição padrão<input value={newExercise.prescription} onChange={e => setNewExercise({...newExercise, prescription:e.target.value})} placeholder="Ex.: 4 × 8" /></label>
                  <button className="primary" type="submit">Cadastrar exercício</button>
                </form>
                <div className="admin-list">
                  <div className="exercise-list-toolbar"><div><strong>Biblioteca de exercícios</strong><small>{visibleAdminExercises.length === adminExercises.length ? `${adminExercises.length} no total` : `${visibleAdminExercises.length} de ${adminExercises.length} exibidos`}</small></div><label>Organizar<select aria-label="Organizar exercícios" value={exerciseSortMode} onChange={event => setExerciseSortMode(event.target.value as "alphabetical" | "category")}><option value="alphabetical">Ordem alfabética</option><option value="category">Por categoria</option></select></label><label>Categoria<select aria-label="Filtrar exercícios por categoria" value={exerciseCategoryFilter} onChange={event => setExerciseCategoryFilter(event.target.value)}><option>Todas</option>{exerciseCategories.map(category => <option key={category}>{category}</option>)}</select></label><label>Padrão de movimento<select aria-label="Filtrar exercícios por padrão de movimento" value={exerciseMovementFilter} onChange={event => setExerciseMovementFilter(event.target.value)}><option>Todos</option><option value="Sem padrão">Sem padrão</option>{movementPatterns.map(pattern => <option key={pattern}>{pattern}</option>)}</select></label></div>
                  {visibleAdminExercises.length ? visibleAdminExercises.map((item, index) => <div className="admin-row exercise-admin-row" key={item.id}><span className="exercise-glyph">{String(index + 1).padStart(2,"0")}</span><div><strong>{item.name}</strong><small>{item.category} · {movementPatternLabel(item.movementPattern)}</small><small>{item.prescription}</small></div><div className="exercise-row-actions"><button type="button" className="secondary" aria-label={`Editar ${item.name}`} onClick={() => setEditingAdminExercise({...item})}>Editar</button><button type="button" className="remove-button" aria-label={`Remover ${item.name}`} onClick={() => setPendingExerciseRemoval(item)}>Remover</button></div></div>) : <div className="exercise-filter-empty"><strong>Nenhum exercício com estes filtros</strong><small>Escolha outro padrão de movimento ou outra categoria.</small></div>}
                </div>
              </div>
            )}

            {adminTab === "workouts" && (
              <div className="workouts-admin">
                {completedCyclePlans.length > 0 && <div className="cycle-alert"><span>!</span><div><strong>Ciclos concluídos</strong><small>{completedCyclePlans.map(([name]) => name).join(", ")} aguardando novos treinos.</small></div></div>}
                <form className="sequence-prescription" onSubmit={prescribeCycles}>
                  <div className="prescription-heading"><div><p className="eyebrow">PRESCRIÇÃO INDIVIDUAL</p><h3>Montar sequência de treinos</h3><small>Escolha de 1 a 4 treinos. A ordem selecionada define A, B, C e D.</small></div><div className="sequence-summary"><small>SEQUÊNCIA ATUAL</small><strong>{cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : "—"}</strong></div></div>
                  <div className="prescription-fields"><label>Praticante<select value={cyclePrescription.student} onChange={e => selectPrescriptionStudent(e.target.value)}>{adminStudents.filter(item=>item.active).map(item=><option key={item.name}>{item.name}</option>)}</select></label><label>Número de ciclos<input type="number" min="1" max="20" value={cyclePrescription.totalCycles} onChange={e=>setCyclePrescription({...cyclePrescription,totalCycles:Number(e.target.value)})} /></label></div>
                  <div className="workout-picker"><div className="list-heading"><strong>Selecione os treinos da sequência</strong><small>{cyclePrescription.workoutIds.length}/4 escolhidos</small></div><div className="workout-picker-grid">{workoutLibrary.map(workout => { const selectedIndex=cyclePrescription.workoutIds.indexOf(workout.id); const selected=selectedIndex >= 0; const exerciseCount=workout.blocks.reduce((sum,block)=>sum+block.exercises.length,0); return <button type="button" className={selected ? "selected" : ""} key={workout.id} onClick={() => togglePrescriptionWorkout(workout.id)}><span>{selected ? workoutLetters[selectedIndex] : "+"}</span><div><strong>{workout.name}</strong><small>{workout.blocks.length} blocos · {exerciseCount} exercícios</small></div><b>{selected ? "Selecionado" : "Adicionar"}</b></button> })}</div></div>
                  {cyclePrescription.workoutIds.length > 0 && <div className="sequence-order"><small>ORDEM DA SEQUÊNCIA</small><div>{cyclePrescription.workoutIds.map((id,index) => { const workout=workoutLibrary.find(item=>item.id===id); return <span key={id}><b>{workoutLetters[index]}</b><em>{workout?.name || "Treino"}</em><i><button type="button" aria-label={`Mover ${workout?.name} para a esquerda`} disabled={index===0} onClick={()=>movePrescriptionWorkout(index,-1)}>←</button><button type="button" aria-label={`Mover ${workout?.name} para a direita`} disabled={index===cyclePrescription.workoutIds.length-1} onClick={()=>movePrescriptionWorkout(index,1)}>→</button></i></span> })}</div></div>}
                  <div className="prescription-actions"><p>{cyclePrescription.totalCycles} ciclos × {cyclePrescription.workoutIds.length} treinos = <strong>{cyclePrescription.totalCycles*cyclePrescription.workoutIds.length} sessões</strong></p><button className="primary" type="submit" disabled={cyclePrescription.workoutIds.length===0}>Prescrever sequência {cyclePrescription.workoutIds.length ? sequenceLabel(cyclePrescription.workoutIds.length) : ""}</button></div>
                  {prescriptionNotice && <div className="prescription-sync-confirmation" role="status" aria-live="polite"><span>✓</span><div><strong>Prescrição sincronizada</strong><small>{prescriptionNotice}</small></div></div>}
                </form>
                <div className="student-cycle-list">{adminStudents.filter(item=>item.active).map(item=>{ const rawPlan=cyclePlans[item.name]; if(!rawPlan) return null; const plan=normalizeCyclePlan(rawPlan); const count=plan.workoutIds.length; const total=plan.totalCycles*count; const nextIndex=plan.completed.length%count; const nextTemplate=workoutLibrary.find(workout=>workout.id===plan.workoutIds[nextIndex]); return <div key={item.name}><strong>{item.name} · {sequenceLabel(count)}</strong><span>{Math.min(plan.completed.length,total)} / {total} treinos</span><progress max={total} value={plan.completed.length} /><small>{plan.completed.length >= total ? "Ciclo concluído · prescrever novos treinos" : `Próximo: ${workoutLetters[nextIndex]} · ${nextTemplate?.name || "Treino"}`}</small></div>})}</div>
                <div className="section-toolbar"><div><strong>Biblioteca de treinos</strong><small>Crie modelos com blocos, voltas, exercícios e repetições</small></div><button className="primary" onClick={() => openWorkoutBuilder()}>+ Novo treino</button></div>
                <div className="workout-tier-filter" role="group" aria-label="Filtrar biblioteca por nível do treino">
                  {workoutTiers.map(tier => {
                    const active = workoutTierFilter === tier.value;
                    const count = workoutLibrary.filter(workout => normalizeWorkoutTier(workout.tier) === tier.value).length;
                    return <button type="button" className={`${tier.value} ${active ? "active" : ""}`} aria-pressed={active} title={tier.description} key={tier.value} onClick={() => setWorkoutTierFilter(active ? "all" : tier.value)}><span><strong>{tier.label}</strong><small>{tier.description}</small></span><b>{count}</b></button>;
                  })}
                  <p>{workoutTierFilter === "all" ? "Todos os níveis estão visíveis." : `Exibindo somente treinos ${workoutTierMeta(workoutTierFilter).label}. Clique novamente no nível ativo para ver todos.`}</p>
                </div>
                {visibleWorkoutLibrary.length ? <div className="workout-library-grid">{visibleWorkoutLibrary.map((workout,index) => { const tier=normalizeWorkoutTier(workout.tier); const exerciseCount=workout.blocks.reduce((sum,block)=>sum+block.exercises.length,0); const inUse=workoutInUse(workout.id); return <article key={workout.id}><header><span>{String(index+1).padStart(2,"0")}</span><div><strong>{workout.name}</strong><small>{workout.assignmentType === "class" ? "Classe" : "Praticante"}: {workout.target}</small></div><em className={`workout-tier-badge ${tier}`}>{workoutTierMeta(tier).label}</em></header><div className="template-stats"><span><b>{workout.blocks.length}</b> blocos</span><span><b>{exerciseCount}</b> exercícios</span></div><div className="template-blocks">{workout.blocks.map((block,blockIndex)=><p key={block.id}><b>{blockIndex+1}</b><span>{block.name}</span><small>{block.rounds}× · {block.exercises.length} exercícios</small></p>)}</div><footer><button className="secondary" onClick={()=>openWorkoutBuilder(workout)}>Editar</button><button className="duplicate-workout-button" aria-label={`Duplicar ${workout.name}`} onClick={()=>duplicateWorkout(workout)}>Duplicar</button><button className="remove-button" disabled={inUse} title={inUse ? "Este treino está em uma prescrição ativa" : "Remover treino"} onClick={()=>removeWorkout(workout.id)}>{inUse ? "Em uso" : "Remover"}</button></footer></article> })}</div> : <div className="workout-tier-empty"><span>◇</span><strong>Nenhum treino neste nível</strong><small>Crie um novo treino ou escolha outro selo da biblioteca.</small></div>}
              </div>
            )}

            {adminTab === "practitioners" && (
              <div className="practitioner-management">
                <header className="practitioner-management-header">
                  <div><p className="eyebrow">GESTÃO DE PERFIS</p><h3>{practitionerView === "current" ? "Todos os praticantes" : "Quarentena"}</h3><small>{practitionerView === "current" ? `${currentAdminStudents.filter(({item}) => item.active).length} ativos · ${currentAdminStudents.filter(({item}) => !item.active).length} desativados` : "Perfis ocultos, com todos os dados preservados"}</small></div>
                  <button type="button" className={`quarantine-view-button ${practitionerView === "quarantine" ? "active" : ""}`} onClick={() => setPractitionerView(practitionerView === "current" ? "quarantine" : "current")}>{practitionerView === "current" ? <><span aria-hidden="true">▣</span> Quarentena <b>{quarantinedAdminStudents.length}</b></> : <>← Voltar aos praticantes</>}</button>
                </header>
                {practitionerView === "current" ? <>
                  <div className="list-heading"><strong>Perfis cadastrados</strong><small>Remover envia para a quarentena</small></div>
                  {currentAdminStudents.length ? currentAdminStudents.map(({item,index}) => <div className={`management-row ${item.active ? "" : "inactive"}`} key={`${item.name}-${index}`}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div><strong>{item.name}</strong><small>{item.className} · Nível {item.level} · Avatar {avatarStageForLevel(item.level)}/{avatarStages.length}</small></div><label className="pin-manager">PIN<input aria-label={`PIN de ${item.name}`} inputMode="numeric" maxLength={4} value={item.pin} onChange={e => changePractitionerPin(index,e.target.value)} /></label><span className="status">{item.active ? "Ativo" : "Desativado"}</span><button className="secondary" aria-label={`${item.active ? "Desativar" : "Reativar"} ${item.name}`} onClick={() => togglePractitioner(index)}>{item.active ? "Desativar" : "Reativar"}</button><button className="remove-button" aria-label={`Remover praticante ${item.name}`} title="Enviar para a quarentena" onClick={() => requestPractitionerRemoval(index,"quarantine")}>Remover</button></div>) : <div className="quarantine-empty"><span>◇</span><strong>Nenhum praticante cadastrado</strong></div>}
                </> : <>
                  <div className="quarantine-explainer"><span aria-hidden="true">▣</span><div><strong>Área de proteção</strong><small>Os praticantes daqui não aparecem na seleção, no ranking nem nas prescrições. Restaure o perfil ou faça a exclusão definitiva.</small></div></div>
                  {quarantinedAdminStudents.length ? <div className="quarantine-list">{quarantinedAdminStudents.map(({item,index}) => { const workouts=(trainingLog[item.name] || []).length; const records=(workoutHistory[item.name] || []).length; return <article className="quarantine-card" key={`${item.name}-${index}`}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="quarantine-person"><span>EM QUARENTENA</span><strong>{item.name}</strong><small>{item.className} · Nível {item.level}</small></div><div className="quarantine-stats"><span><b>{workouts}</b> treinos</span><span><b>{(workouts*200).toLocaleString("pt-BR")}</b> XP</span><span><b>{records}</b> registros</span></div><div className="quarantine-actions"><button type="button" className="restore-practitioner-button" onClick={() => restorePractitioner(index)}>Restaurar perfil</button><button type="button" className="remove-button" aria-label={`Remover definitivamente ${item.name}`} onClick={() => requestPractitionerRemoval(index,"permanent")}>Remover definitivamente</button></div></article> })}</div> : <div className="quarantine-empty"><span>◇</span><strong>A quarentena está vazia</strong><small>Nenhum perfil está aguardando decisão.</small></div>}
                </>}
              </div>
            )}

            {adminTab === "achievements" && (
              <div className="achievement-admin">
                <form className="admin-form achievement-form" onSubmit={awardAchievement}><div><p className="eyebrow">INSÍGNIAS</p><h3>Lançar conquista</h3></div><label>Praticante<select value={achievementForm.student} onChange={e => setAchievementForm({...achievementForm,student:e.target.value})}>{adminStudents.filter(item => item.active).map(item => <option key={item.name}>{item.name}</option>)}</select></label><label>Conquista<select value={achievementForm.achievementId} onChange={e => setAchievementForm({...achievementForm,achievementId:e.target.value})}>{achievementCatalog.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><div className="award-preview"><span>{achievementFor(achievementForm.achievementId).icon}</span><div><strong>{achievementFor(achievementForm.achievementId).name}</strong><small>{achievementFor(achievementForm.achievementId).description}</small></div></div><button className="primary" type="submit">Conceder insígnia</button></form>
                <div className="admin-list"><div className="list-heading"><strong>Conquistas lançadas</strong><small>{achievementAwards.length} no total</small></div>{achievementAwards.map(award => { const badge=achievementFor(award.achievementId); return <div className="admin-row award-admin-row" key={award.id}><span>{badge.icon}</span><div><strong>{award.student} · {badge.name}</strong><small>{new Date(`${award.date}T12:00:00`).toLocaleDateString("pt-BR")} · {award.kudos.length} kudos</small></div></div> })}</div>
              </div>
            )}

            {adminTab === "avatars" && (
              <div className="avatar-admin-gallery">
                <header className="avatar-gallery-intro">
                  <div><p className="eyebrow">GALERIA DE EVOLUÇÃO</p><h3>Avatares das classes</h3><p>O visual muda automaticamente a cada seis níveis. São oito evoluções com paletas próprias; o kettlebell do Tank e o halter do Forjador ganham energia e aura junto com o praticante.</p></div>
                  <div className="avatar-gallery-stats"><span><b>{trainingClasses.length}</b> classes</span><span><b>{avatarStages.length * 2}</b> por classe</span><span><b>{trainingClasses.length * avatarStages.length * 2}</b> avatares</span></div>
                </header>
                {trainingClasses.map(className => <section className={`avatar-class-gallery ${avatarClassSlug(className)}`} key={className}>
                  <header><div><small>CLASSE DE TREINAMENTO</small><h4>{className}</h4></div><span>{avatarStages.length} evoluções · masculino e feminino{className === "Tank" ? " · kettlebell evolutivo" : className === "Forjador" ? " · halter evolutivo" : ""}</span></header>
                  <div className="avatar-stage-grid">{avatarStages.map(stage => <article className="avatar-stage-card" key={stage.stage}>
                    <div className="avatar-stage-pair">
                      <span><GameAvatar className={className} gender="male" level={stage.minLevel} size="gallery" /><small>Masculino</small></span>
                      <span><GameAvatar className={className} gender="female" level={stage.minLevel} size="gallery" /><small>Feminino</small></span>
                    </div>
                    <footer><b>{stage.stage}. {stage.name}</b><small>{stage.maxLevel ? `Níveis ${stage.minLevel}–${stage.maxLevel}` : `Nível ${stage.minLevel}+`}</small></footer>
                  </article>)}</div>
                </section>)}
              </div>
            )}
          </section>
        </div>
      )}

      {pendingPractitionerRemoval && pendingRemovalStudent && pendingRemovalTrajectory && (
        <div className="modal-backdrop practitioner-removal-backdrop" onClick={() => { if (!removingPractitioner) setPendingPractitionerRemoval(null); }}>
          <section className={`practitioner-removal-modal ${pendingPractitionerRemoval.step === "trajectory" ? "trajectory-step" : "initial-step"}`} role="alertdialog" aria-modal="true" aria-labelledby="practitioner-removal-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação de remoção" disabled={removingPractitioner} onClick={() => setPendingPractitionerRemoval(null)}>×</button>
            {pendingPractitionerRemoval.step === "initial" ? <>
              <div className={`practitioner-removal-icon ${pendingPractitionerRemoval.action === "quarantine" ? "quarantine" : ""}`} aria-hidden="true">{pendingPractitionerRemoval.action === "quarantine" ? "▣" : "!"}</div>
              <p className="eyebrow">{pendingPractitionerRemoval.action === "quarantine" ? "CONFIRMAÇÃO DE QUARENTENA" : "PRIMEIRA CONFIRMAÇÃO DEFINITIVA"}</p>
              <h2 id="practitioner-removal-title">{pendingPractitionerRemoval.action === "quarantine" ? `Enviar ${pendingRemovalStudent.name} para a quarentena?` : `Excluir ${pendingRemovalStudent.name} definitivamente?`}</h2>
              <p className="practitioner-removal-copy">{pendingPractitionerRemoval.action === "quarantine" ? <>O perfil sairá das áreas de alunos e ficará guardado em segurança. <strong>Nenhum dado será apagado.</strong></> : <>Você iniciou a exclusão permanente deste perfil. <strong>Nada será apagado nesta etapa.</strong></>}</p>
              <div className="practitioner-removal-safety"><span>◇</span><div><strong>Próximo passo: revisar a trajetória</strong><small>{pendingPractitionerRemoval.action === "quarantine" ? "Você verá o resumo antes de confirmar o envio para a quarentena." : "Você verá todos os dados antes da última confirmação definitiva."}</small></div></div>
              <div className="practitioner-removal-actions"><button type="button" className="secondary" onClick={() => setPendingPractitionerRemoval(null)}>Cancelar</button><button type="button" className="removal-review-button" onClick={reviewPractitionerRemoval}>{pendingPractitionerRemoval.action === "quarantine" ? "Sim, revisar quarentena" : "Sim, revisar exclusão"}</button></div>
            </> : <>
              <p className="eyebrow">{pendingPractitionerRemoval.action === "quarantine" ? "REVISÃO ANTES DA QUARENTENA" : "SEGUNDA E ÚLTIMA CONFIRMAÇÃO"}</p>
              <h2 id="practitioner-removal-title">Trajetória de {pendingRemovalStudent.name}</h2>
              <p className="practitioner-removal-copy">{pendingPractitionerRemoval.action === "quarantine" ? "Confira o resumo antes de ocultar o praticante e preservar sua trajetória na quarentena." : "Confira o resumo antes de apagar o praticante e toda a sua trajetória definitivamente."}</p>
              <div className="trajectory-identity"><GameAvatar className={pendingRemovalStudent.className} gender={pendingRemovalStudent.avatarGender} level={pendingRemovalStudent.level} size="small" /><div><span>{pendingRemovalStudent.quarantined ? "EM QUARENTENA" : pendingRemovalStudent.active ? "PRATICANTE ATIVO" : "PRATICANTE DESATIVADO"}</span><strong>{pendingRemovalStudent.name}</strong><small>{pendingRemovalStudent.className} · Nível {pendingRemovalStudent.level} · Avatar {avatarStageForLevel(pendingRemovalStudent.level)}/{avatarStages.length}</small>{pendingRemovalStudent.birthDate && <em>Nascimento: {new Date(`${pendingRemovalStudent.birthDate}T12:00:00`).toLocaleDateString("pt-BR")}</em>}</div></div>
              <div className="trajectory-summary-grid">
                <article><strong>{pendingRemovalTrajectory.workouts}</strong><small>treinos realizados</small></article>
                <article><strong>{pendingRemovalTrajectory.xp.toLocaleString("pt-BR")}</strong><small>XP acumulado</small></article>
                <article><strong>{pendingRemovalTrajectory.achievements}</strong><small>insígnias recebidas</small></article>
                <article><strong>{pendingRemovalTrajectory.kudos}</strong><small>kudos recebidos</small></article>
                <article><strong>{pendingRemovalTrajectory.records}</strong><small>registros salvos</small></article>
                <article><strong>{pendingRemovalTrajectory.completedSessions}{pendingRemovalTrajectory.prescribedSessions ? `/${pendingRemovalTrajectory.prescribedSessions}` : ""}</strong><small>sessões do ciclo</small></article>
              </div>
              <div className="trajectory-period"><div><small>PRIMEIRO TREINO</small><strong>{pendingRemovalTrajectory.firstTraining ? new Date(`${pendingRemovalTrajectory.firstTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div><span>→</span><div><small>ÚLTIMO TREINO</small><strong>{pendingRemovalTrajectory.lastTraining ? new Date(`${pendingRemovalTrajectory.lastTraining}T12:00:00`).toLocaleDateString("pt-BR") : "Nenhum registro"}</strong></div></div>
              <div className={`practitioner-removal-warning ${pendingPractitionerRemoval.action === "quarantine" ? "quarantine-preserve" : ""}`}><span>{pendingPractitionerRemoval.action === "quarantine" ? "▣" : "!"}</span><p>{pendingPractitionerRemoval.action === "quarantine" ? <><strong>Todos os dados serão preservados.</strong> O perfil ficará oculto da seleção, do ranking e das prescrições, mas poderá ser restaurado pela Quarentena.</> : <><strong>Esta ação não poderá ser desfeita.</strong> O perfil, PIN, treinos, cargas, ciclos, registros, conquistas, kudos e dados de acompanhamento serão apagados.</>}</p></div>
              <div className="practitioner-removal-actions"><button type="button" className="secondary" disabled={removingPractitioner} onClick={() => setPendingPractitionerRemoval({...pendingPractitionerRemoval, step:"initial"})}>Voltar</button><button type="button" className={pendingPractitionerRemoval.action === "quarantine" ? "quarantine-practitioner-final" : "remove-practitioner-final"} disabled={removingPractitioner} onClick={() => void confirmPractitionerRemoval()}>{removingPractitioner ? pendingPractitionerRemoval.action === "quarantine" ? "Enviando…" : "Removendo dados…" : pendingPractitionerRemoval.action === "quarantine" ? "Enviar para a quarentena" : "Remover definitivamente"}</button></div>
            </>}
          </section>
        </div>
      )}

      {editingAdminExercise && (
        <div className="modal-backdrop library-exercise-backdrop" onClick={() => setEditingAdminExercise(null)}>
          <section className="library-exercise-modal" role="dialog" aria-modal="true" aria-labelledby="library-exercise-edit-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar edição" onClick={() => setEditingAdminExercise(null)}>×</button>
            <p className="eyebrow">BIBLIOTECA DE EXERCÍCIOS</p>
            <h2 id="library-exercise-edit-title">Editar exercício</h2>
            <p className="library-exercise-note">A alteração vale para a biblioteca e para as próximas prescrições. Treinos já registrados permanecem como foram executados.</p>
            <form className="library-exercise-form" onSubmit={saveAdminExerciseEdit}>
              <label>Nome do exercício<input autoFocus value={editingAdminExercise.name} onChange={event => setEditingAdminExercise({...editingAdminExercise,name:event.target.value})} /></label>
              <label>Categoria<select value={editingAdminExercise.category} onChange={event => setEditingAdminExercise({...editingAdminExercise,category:event.target.value})}><option>Força</option><option>Auxiliar</option><option>Mobilidade</option><option>Metabólico</option><option>Controle corporal</option></select></label>
              <label>Padrão de movimento <small>(opcional)</small><select value={editingAdminExercise.movementPattern} onChange={event => setEditingAdminExercise({...editingAdminExercise,movementPattern:event.target.value as ExerciseMovementPattern})}><option value="">Sem padrão de movimento</option>{movementPatterns.map(pattern => <option key={pattern}>{pattern}</option>)}</select></label>
              <label>Prescrição padrão<input value={editingAdminExercise.prescription} onChange={event => setEditingAdminExercise({...editingAdminExercise,prescription:event.target.value})} /></label>
              <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setEditingAdminExercise(null)}>Cancelar</button><button type="submit" className="primary">Salvar alterações</button></div>
            </form>
          </section>
        </div>
      )}

      {pendingExerciseRemoval && (
        <div className="modal-backdrop library-exercise-backdrop" onClick={() => setPendingExerciseRemoval(null)}>
          <section className="library-exercise-modal library-exercise-confirm" role="alertdialog" aria-modal="true" aria-labelledby="library-exercise-remove-title" onClick={event => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Fechar confirmação" onClick={() => setPendingExerciseRemoval(null)}>×</button>
            <div className="library-confirm-icon" aria-hidden="true">!</div>
            <p className="eyebrow">CONFIRMAÇÃO NECESSÁRIA</p>
            <h2 id="library-exercise-remove-title">Remover exercício?</h2>
            <p>Você está prestes a remover <strong>{pendingExerciseRemoval.name}</strong> da biblioteca. Essa ação não altera o histórico dos treinos já concluídos.</p>
            <div className="library-exercise-actions"><button type="button" className="secondary" onClick={() => setPendingExerciseRemoval(null)}>Cancelar</button><button type="button" className="remove-confirm-button" onClick={confirmExerciseRemoval}>Sim, remover exercício</button></div>
          </section>
        </div>
      )}
    </main>
  );
}
