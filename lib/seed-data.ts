// Dados iniciais/demonstração e constantes do app (valores idênticos aos que viviam em app/page.tsx).
import { AVATAR_STAGES } from "../app/avatar-catalog.mjs";
import { INITIAL_PROFILE_PIN } from "../app/profile-pin.mjs";
import { TRAINING_CLASSES } from "../app/practitioner-registration.mjs";
import { CURRENT_SEASON } from "../app/season-config.mjs";
import { WORKOUT_TIERS } from "../app/workout-tiers.mjs";
import type { AdminExercise, MovementPattern, PractitionerProfile, WorkoutTemplate, WorkoutTier } from "../types";
import { normalizeIdentityForId } from "./utils";

export const trainingClasses = TRAINING_CLASSES;
export const avatarStages = AVATAR_STAGES;

export const students = [
  { name: "Ana", className: "Forjador", level: 7, initials: "AN", color: "ember", pin: INITIAL_PROFILE_PIN },
  { name: "Carlos", className: "Corredor", level: 4, initials: "CA", color: "stone", pin: INITIAL_PROFILE_PIN },
  { name: "Luiza", className: "Sábio", level: 9, initials: "LU", color: "moss", pin: INITIAL_PROFILE_PIN },
  { name: "Marcos", className: "Lutador", level: 6, initials: "MA", color: "iron", pin: INITIAL_PROFILE_PIN },
  { name: "Beatriz", className: "Calis", level: 14, initials: "BE", color: "moss", pin: INITIAL_PROFILE_PIN },
  { name: "Davi", className: "Tank", level: 5, initials: "DA", color: "stone", pin: INITIAL_PROFILE_PIN },
];

export function createDefaultPractitionerProfiles() {
  return students.map((item, index) => ({
    ...item,
    id: `practitioner-${normalizeIdentityForId(item.name)}`,
    birthDate: "",
    role: "practitioner" as const,
    active: true,
    quarantined: false,
    avatarGender: (index % 2 === 0 ? "female" : "male") as "female" | "male",
    xpBalance: 0,
    xpTotal: 0,
    progressionSeasonId: CURRENT_SEASON.id,
  }));
}

export const defaultPractitionerProfiles: PractitionerProfile[] = createDefaultPractitionerProfiles();

export const exercises = [
  { block: "A", name: "Levantamento terra", prescription: "4 × 6" },
  { block: "A", name: "Stiff com halteres", prescription: "3 × 10" },
  { block: "A", name: "Prancha frontal", prescription: "4 × 30s" },
  { block: "B", name: "Remada no TRX", prescription: "3 × 10" },
  { block: "B", name: "Passada com suporte", prescription: "3 × 8" },
  { block: "C", name: "Kettlebell swing", prescription: "5 × 15" },
];

export const defaultMovementPatterns: Record<string, MovementPattern> = {
  "Levantamento terra": "Dominante de quadril",
  "Stiff com halteres": "Dominante de quadril",
  "Prancha frontal": "Anti-hiperextensão",
  "Remada no TRX": "Puxar horizontal",
  "Passada com suporte": "Dominante de joelho base alternada",
  "Kettlebell swing": "Dominante de quadril",
};

export const defaultAdminExercises: AdminExercise[] = exercises.map((item,index) => ({
  id: `catalog-exercise-${index}`,
  name: item.name,
  category: item.block === "A" ? "Força" : item.block === "B" ? "Auxiliar" : "Metabólico",
  movementPattern: defaultMovementPatterns[item.name] || "",
  prescription: item.prescription,
  laterality: "bilateral",
}));

export const blankAdminExercise = (): Omit<AdminExercise,"id"> => ({ name:"", category:"", movementPattern:"", prescription:"", laterality:"bilateral", measureType:"repetitions", equipmentId:"", movementPatternId:"", categoryId:"", achievementFamilyIds:[], isTestData:false, instruction:"" });

export const defaultCatalogExerciseIds: Record<string, string> = {
  "Levantamento terra": "catalog-exercise-0",
  "Stiff com halteres": "catalog-exercise-1",
  "Prancha frontal": "catalog-exercise-2",
  "Remada no TRX": "catalog-exercise-3",
  "Passada com suporte": "catalog-exercise-4",
  "Kettlebell swing": "catalog-exercise-5",
};

export const workoutTiers = WORKOUT_TIERS as { value: WorkoutTier; label: string; description: string }[];

export const rawDefaultWorkoutLibrary: WorkoutTemplate[] = [
  {
    id: "workout-forja",
    name: "Fundamentos da Forja",
    tier: "escudeiro",
    blocks: [
      { id: "forja-principal", name: "Força principal", rounds: 4, exercises: [
        { id: "forja-terra", name: "Levantamento terra", repetitions: "6 rep" },
        { id: "forja-prancha", name: "Prancha frontal", repetitions: "30s" },
      ] },
      { id: "forja-auxiliar", name: "Força auxiliar", rounds: 3, exercises: [
        { id: "forja-remada", name: "Remada no TRX", repetitions: "10 rep" },
        { id: "forja-passada", name: "Passada com suporte", repetitions: "8 cada" },
      ] },
      { id: "forja-final", name: "Finalizador", rounds: 5, exercises: [
        { id: "forja-swing", name: "Kettlebell swing", repetitions: "15 rep" },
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
        { id: "corredor-passada", name: "Passada com suporte", repetitions: "8 cada" },
        { id: "corredor-prancha", name: "Prancha frontal", repetitions: "35s" },
      ] },
      { id: "corredor-puxada", name: "Puxada e quadril", rounds: 4, exercises: [
        { id: "corredor-remada", name: "Remada no TRX", repetitions: "10 rep" },
        { id: "corredor-swing", name: "Kettlebell swing", repetitions: "12 rep" },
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
        { id: "sabio-prancha", name: "Prancha frontal", repetitions: "40s" },
        { id: "sabio-remada", name: "Remada no TRX", repetitions: "12 rep" },
      ] },
      { id: "sabio-forca", name: "Força consciente", rounds: 4, exercises: [
        { id: "sabio-terra", name: "Levantamento terra", repetitions: "5 rep" },
        { id: "sabio-passada", name: "Passada com suporte", repetitions: "8 cada" },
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
        { id: "ritmo-swing", name: "Kettlebell swing", repetitions: "15 rep" },
      ] },
      { id: "ritmo-resistencia", name: "Resistência", rounds: 3, exercises: [
        { id: "ritmo-remada", name: "Remada no TRX", repetitions: "12 rep" },
        { id: "ritmo-prancha", name: "Prancha frontal", repetitions: "45s" },
      ] },
    ],
  },
];

export const defaultWorkoutLibrary: WorkoutTemplate[] = rawDefaultWorkoutLibrary.map(workout => ({
  ...workout,
  blocks: workout.blocks.map(block => ({
    ...block,
    exercises: block.exercises.map(exercise => ({
      ...exercise,
      catalogExerciseId: defaultCatalogExerciseIds[exercise.name],
      laterality: "bilateral",
    })),
  })),
}));

export const defaultSequenceIds = defaultWorkoutLibrary.slice(0, 3).map(workout => workout.id);
export const demoSequenceLengths: Record<string, number> = { Ana: 3, Carlos: 2, Luiza: 2, Marcos: 3, Beatriz: 4, Davi: 2 };
export const demoSequenceMigrationKey = "rpg-terra-demo-sequences-v22";
export const demoPractitionerMigrationKey = "rpg-terra-demo-practitioners-v44";
export const defaultPinMigrationKey = "rpg-terra-default-pin-v1";
export const demoCycleMigrationKey = "rpg-terra-demo-cycles-v44";
export const demoActivityMigrationKey = "rpg-terra-demo-activities-v44";

export function blankWorkout(): WorkoutTemplate {
  return {
    id: "",
    name: "",
    tier: "escudeiro",
    blocks: [{ id: "", name: "Bloco 1", rounds: 3, exercises: [] }],
  };
}
