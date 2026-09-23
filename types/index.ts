export type Screen = "select" | "pin" | "workout" | "complete";
export type MovementPattern =
  | "Dominante de quadril"
  | "Dominante de quadril unilateral"
  | "Dominante de joelho"
  | "Dominante de joelho unilateral"
  | "Puxar vertical"
  | "Puxar horizontal"
  | "Empurrar vertical"
  | "Empurrar horizontal"
  | "Antiflexão lateral"
  | "Anti-hiperextensão"
  | "Carregar"
  | "Dominante de joelho base alternada"
  | "Abdominal"
  | "Isométrico";
export type WorkoutLetter = "A" | "B" | "C" | "D";
export type ExerciseLaterality = "bilateral" | "unilateral";
export type PrescriptionMode = "exact" | "range";
export type PrescriptionUnit = "rep" | "s" | "m";
export type ExercisePrescriptionFields = { laterality?: ExerciseLaterality; prescriptionMode?: PrescriptionMode; prescriptionUnit?: PrescriptionUnit; exactValue?: number; rangeMin?: number; rangeMax?: number };
export type WorkoutExercise = ExercisePrescriptionFields & { id: string; name: string; repetitions: string; catalogExerciseId?: string; exerciseId?: string; achievementFamilyId?: string; achievementFamilyIds?: string[]; measureType?: ExerciseMeasureType };
export type WorkoutBlock = { id: string; name: string; rounds: number; exercises: WorkoutExercise[] };
export type ExerciseMovementPattern = MovementPattern | "";
export type ExerciseMeasureType = "repetitions" | "time" | "distance";
export type AdminExercise = ExercisePrescriptionFields & { id: string; name: string; category: string; movementPattern: ExerciseMovementPattern; prescription: string; measureType?: ExerciseMeasureType; equipmentId?: string; movementPatternId?: string; categoryId?: string; achievementFamilyIds?: string[]; isTestData?: boolean; instruction?: string; createdAt?: string; updatedAt?: string };
export type PractitionerProfile = { id: string; name: string; role: "practitioner"; classId?: string; className: string; level: number; xpBalance?: number; xpTotal?: number; progressionSeasonId?: string; xpRewardIds?: string[]; activeSpecialXpRewardIds?: string[]; initials: string; color: string; pin: string; birthDate?: string; active: boolean; quarantined: boolean; avatarGender: "female" | "male"; isTestData?: boolean };
export type AchievementDefinitionType = "continuous" | "streak";
export type AchievementDefinitionStatus = "active" | "archived";
export type AchievementMilestone = { id: string; value: number; presentationValue: number; order: number; label: string; levelKey: string; unit: string };
export type AchievementDefinition = { id: string; name: string; description: string; type: AchievementDefinitionType; ruleKey: string; metricKey: string; storageUnit: string; presentationUnit: string; milestones: AchievementMilestone[]; displayOrder: number; status: AchievementDefinitionStatus; structuralVersion: number; familyId?: string; symbolKey: string; ruleConfig?: Record<string, unknown>; seasonal?: Record<string, unknown> };
export type AchievementCatalog = { schemaVersion: number; evaluatorActivationDate: string | null; definitions: AchievementDefinition[] };
export type WorkoutTier = "escudeiro" | "aventureiro" | "lendario";
export type WorkoutTemplate = {
  id: string;
  name: string;
  tier: WorkoutTier;
  assignmentType?: "class" | "practitioner";
  target?: string;
  isTestData?: boolean;
  blocks: WorkoutBlock[];
};
export type QuarantinedWorkout = { workout: WorkoutTemplate; archivedAt: string; essential: boolean };
export type CycleCompletion = { workout: WorkoutLetter; workoutId?: string; workoutName?: string; date: string; historyEntryId?: string };
export type FreeWorkoutSelection = { schemaVersion: number; practitionerId: string; prescriptionSignature: string; workoutId: string };
export type CyclePlan = { totalCycles: number; workoutIds: string[]; workoutSnapshots?: Record<string, WorkoutTemplate>; completed: CycleCompletion[]; assignedAt: string; updatedAt?: string; nextWorkoutSelection?: FreeWorkoutSelection };
export type CyclePlans = Record<string, CyclePlan>;
export type LoadEntry = { load: string; date: string; recordedAt?: string };
export type ExerciseLoadHistory = Record<string, Record<string, LoadEntry[]>>;
export type ExerciseSubstitution = {
  id: string;
  workoutId: string;
  blockId: string;
  exerciseId: string;
  previousName: string;
  replacementName: string;
  replacementCatalogExerciseId?: string;
  repetitions: string;
  laterality?: ExerciseLaterality;
  prescriptionMode?: PrescriptionMode;
  prescriptionUnit?: PrescriptionUnit;
  exactValue?: number;
  rangeMin?: number;
  rangeMax?: number;
  changedAt: string;
  prescriptionId?: string;
};
export type ExerciseSubstitutions = Record<string, ExerciseSubstitution[]>;
export type ExerciseEditState = {
  step: "first-confirmation" | "master-pin" | "selection" | "final-confirmation";
  workoutId: string;
  blockId: string;
  original: WorkoutExercise;
  draft: WorkoutExercise;
};
export type WorkoutHistoryExercise = ExercisePrescriptionFields & { id: string; name: string; repetitions: string; load: string; catalogExerciseId?: string; exerciseId?: string; achievementFamilyId?: string; achievementFamilyIds?: string[]; measureType?: ExerciseMeasureType };
export type WorkoutHistoryBlock = { id: string; name: string; rounds: number; completed?: boolean; exercises: WorkoutHistoryExercise[] };
export type WorkoutHistoryEntry = {
  id: string;
  executionId?: string;
  studentId?: string;
  studentName: string;
  date: string;
  completedAt: string;
  workoutId: string;
  workoutName: string;
  workoutTier?: WorkoutTier;
  letter: WorkoutLetter;
  sequence: string;
  cycleNumber: number;
  cyclePosition?: number;
  prescriptionAssignedAt: string;
  xpGranted?: number;
  hadCoffee?: boolean;
  hadTea?: boolean;
  completionStatus?: "partial";
  totalBlockCount?: number;
  completedBlockIds?: string[];
  incompleteBlockIds?: string[];
  incompleteBlocks?: Array<{ id: string; name: string }>;
  blocks: WorkoutHistoryBlock[];
};
export type WorkoutHistory = Record<string, WorkoutHistoryEntry[]>;
export type PractitionerRemovalState = { index: number; step: "initial" | "trajectory"; action: "quarantine" | "permanent" };
export type TrainingSyncMessage = { type: "library" | "prescription"; student?: string; sentAt: number };
export type TrainingLog = Record<string, string[]>;
