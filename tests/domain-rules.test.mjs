import assert from "node:assert/strict";
import test from "node:test";

import {
  applyExerciseSubstitutions,
  adjustedNumericLoad,
  exerciseLoadEntries,
  snapshotWorkoutBlocks,
} from "../features/exercises/rules.ts";
import {
  menstrualCycleStatus,
  menstrualLoadPercent,
} from "../features/menstrual-cycle/rules.ts";
import {
  experienceForWorkouts,
  normalizeCyclePlan,
  sequenceLabel,
  workoutProgress,
} from "../features/workouts/rules.ts";
import { createStorageAdapter } from "../lib/storage/local-storage.ts";

test("calcula XP atual e limita o progresso a 100%", () => {
  assert.deepEqual(experienceForWorkouts(7, 2), {
    totalXp: 1400,
    levelXpTarget: 2000,
    progress: 70,
  });
  assert.equal(experienceForWorkouts(10, 1).progress, 100);
});

test("preserva sequências AB, ABC e ABCD e avança após o último treino", () => {
  assert.equal(sequenceLabel(2), "AB");
  assert.equal(sequenceLabel(3), "ABC");
  assert.equal(sequenceLabel(4), "ABCD");
  assert.deepEqual(workoutProgress(1, 2), { nextIndex: 1, nextLetter: "B", cycleNumber: 1 });
  assert.deepEqual(workoutProgress(2, 2), { nextIndex: 0, nextLetter: "A", cycleNumber: 2 });
  assert.deepEqual(workoutProgress(3, 3), { nextIndex: 0, nextLetter: "A", cycleNumber: 2 });
  assert.deepEqual(workoutProgress(4, 4), { nextIndex: 0, nextLetter: "A", cycleNumber: 2 });
});

test("normaliza plano ausente e limita a sequência a quatro itens", () => {
  assert.deepEqual(normalizeCyclePlan(undefined, ["a", "b"], "2026-07-18"), {
    totalCycles: 6,
    workoutIds: ["a", "b"],
    completed: [],
    assignedAt: "2026-07-18",
    updatedAt: "2026-07-18",
  });
  assert.deepEqual(
    normalizeCyclePlan({ totalCycles: 0, workoutIds: ["a", "b", "c", "d", "e"] }, ["z"], "2026-07-18").workoutIds,
    ["a", "b", "c", "d"],
  );
});

test("reaproveita a carga mais recente pelo nome normalizado", () => {
  const entries = exerciseLoadEntries({
    "Supino inclinado": [{ load: "20 kg", date: "2026-07-01" }],
    "SUPINO INCLINÁDO": [
      { load: "24 kg", date: "2026-07-18" },
      { load: "20 kg", date: "2026-07-01" },
    ],
  }, "supino inclinado");
  assert.deepEqual(entries, [
    { load: "24 kg", date: "2026-07-18" },
    { load: "20 kg", date: "2026-07-01" },
  ]);
  assert.deepEqual(exerciseLoadEntries({}, "Sem histórico"), []);
});

test("substitui somente o exercício indicado e preserva o treino original", () => {
  const workout = {
    id: "w",
    name: "AB",
    tier: "escudeiro",
    assignmentType: "class",
    target: "Todas",
    blocks: [{
      id: "b",
      name: "Bloco",
      rounds: 3,
      exercises: [
        { id: "e1", name: "Terra", repetitions: "6", defaultLoad: "60 kg" },
        { id: "e2", name: "Prancha", repetitions: "30s", defaultLoad: "—" },
      ],
    }],
  };
  const result = applyExerciseSubstitutions(workout, [{
    id: "s",
    workoutId: "w",
    blockId: "b",
    exerciseId: "e1",
    previousName: "Terra",
    replacementName: "Stiff",
    repetitions: "8",
    defaultLoad: "40 kg",
    changedAt: "2026-07-18T00:00:00.000Z",
  }]);
  assert.equal(result.blocks[0].exercises[0].name, "Stiff");
  assert.equal(result.blocks[0].exercises[1].name, "Prancha");
  assert.equal(workout.blocks[0].exercises[0].name, "Terra");
});

test("snapshot de conclusão é imutável e usa carga do praticante em outro treino", () => {
  const workout = {
    id: "w2",
    name: "Outro treino",
    tier: "escudeiro",
    assignmentType: "class",
    target: "Todas",
    blocks: [{
      id: "b",
      name: "Bloco",
      rounds: 3,
      exercises: [{ id: "e", name: "Terra", repetitions: "5", defaultLoad: "50 kg" }],
    }],
  };
  const snapshot = snapshotWorkoutBlocks(
    workout,
    "Ana",
    { Ana: { Terra: [{ load: "80 kg", date: "2026-07-18" }] } },
    () => "40 kg",
  );
  workout.blocks[0].exercises[0].name = "Alterado depois";
  assert.equal(snapshot[0].exercises[0].name, "Terra");
  assert.equal(snapshot[0].exercises[0].load, "80 kg");
});

test("reduz carga numérica a 70% somente na janela menstrual", () => {
  assert.equal(menstrualLoadPercent, 70);
  assert.equal(adjustedNumericLoad("60 kg", menstrualLoadPercent), "42 kg");
  assert.equal(adjustedNumericLoad("Corpo", menstrualLoadPercent), null);
  const setting = {
    startDate: "2026-06-21",
    cycleLength: 28,
    periodLength: 4,
    loadPercent: 70,
    periodActive: true,
  };
  assert.equal(menstrualCycleStatus(setting, "2026-07-15")?.isMenstruating, true);
  assert.equal(menstrualCycleStatus(setting, "2026-07-14")?.isMenstruating, false);
  assert.equal(menstrualCycleStatus({ ...setting, periodActive: false }, "2026-07-15")?.isMenstruating, false);
});

test("calcula ciclo na troca do mês e lida com configuração ausente ou incompleta", () => {
  const setting = {
    startDate: "2026-01-31",
    cycleLength: 28,
    periodLength: 4,
    loadPercent: 70,
  };
  assert.equal(menstrualCycleStatus(setting, "2026-02-01")?.day, 2);
  assert.equal(menstrualCycleStatus(undefined, "2026-02-01"), null);
  assert.equal(menstrualCycleStatus({ ...setting, periodLength: 0 }, "2026-02-01"), null);
  assert.equal(menstrualCycleStatus(setting, "2026-02-28")?.cycleExpired, true);
});

test("adaptador local preserva strings, ausência, gravação e remoção", () => {
  const values = new Map();
  const storage = createStorageAdapter({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  });
  assert.equal(storage.get("ausente"), null);
  storage.set("json", "{inválido");
  assert.equal(storage.get("json"), "{inválido");
  storage.remove("json");
  assert.equal(storage.get("json"), null);
});
