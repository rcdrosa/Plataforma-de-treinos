export type Tela = "select" | "pin" | "workout" | "complete";
export type MovimentoPattern =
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
export type LetraTreino = "A" | "B" | "C" | "D";
export type LateralidadeExercicio = "bilateral" | "unilateral";
export type PrescricaoMode = "exact" | "range";
export type PrescricaoUnit = "rep" | "s" | "m";
export type PrescricaoExercicioFields = { laterality?: LateralidadeExercicio; prescriptionMode?: PrescricaoMode; prescriptionUnit?: PrescricaoUnit; exactValue?: number; rangeMin?: number; rangeMax?: number };
export type ExercicioTreino = PrescricaoExercicioFields & { id: string; name: string; repetitions: string; catalogExerciseId?: string; exerciseId?: string; achievementFamilyId?: string; achievementFamilyIds?: string[]; measureType?: ExercicioMeasureType };
export type BlocoTreino = { id: string; name: string; rounds: number; exercises: ExercicioTreino[] };
export type MovimentoExercicioPattern = MovimentoPattern | "";
export type ExercicioMeasureType = "repetitions" | "time" | "distance";
export type AdminExercicio = PrescricaoExercicioFields & { id: string; name: string; category: string; movementPattern: MovimentoExercicioPattern; prescription: string; measureType?: ExercicioMeasureType; equipmentId?: string; movementPatternId?: string; categoryId?: string; achievementFamilyIds?: string[]; isTestData?: boolean; instruction?: string; createdAt?: string; updatedAt?: string };
export type PerfilAluno = { id: string; name: string; nickname?: string; role: "practitioner"; classId?: string; className: string; level: number; xpBalance?: number; xpTotal?: number; progressionSeasonId?: string; xpRewardIds?: string[]; activeSpecialXpRewardIds?: string[]; initials: string; color: string; pin: string; active: boolean; quarantined: boolean; avatarVariant: "a" | "b"; isTestData?: boolean; removedNumber?: number; removedAt?: string; removedNumberReserved?: number };
export type ConquistaDefinitionType = "continuous" | "streak";
export type ConquistaDefinitionStatus = "active" | "archived";
export type MarcoConquista = { id: string; value: number; presentationValue: number; order: number; label: string; levelKey: string; unit: string };
export type ConquistaDefinition = { id: string; name: string; description: string; type: ConquistaDefinitionType; ruleKey: string; metricKey: string; storageUnit: string; presentationUnit: string; milestones: MarcoConquista[]; displayOrder: number; status: ConquistaDefinitionStatus; structuralVersion: number; familyId?: string; symbolKey: string; ruleConfig?: Record<string, unknown>; seasonal?: Record<string, unknown> };
export type CatalogoConquistas = { schemaVersion: number; evaluatorActivationDate: string | null; definitions: ConquistaDefinition[] };
export type NivelTreino = "escudeiro" | "aventureiro" | "lendario";
export type ModeloTreino = {
  id: string;
  name: string;
  tier: NivelTreino;
  assignmentType?: "class" | "practitioner";
  target?: string;
  isTestData?: boolean;
  /** C14: quem criou (id do professor ou "guild-master"). Ausente = do professor administrador. */
  createdById?: string;
  blocks: BlocoTreino[];
};
export type TreinoQuarentenado = { workout: ModeloTreino; archivedAt: string; essential?: boolean /* só em registros antigos; ignorado */ };
export type ConclusaoCiclo = { workout: LetraTreino; workoutId?: string; workoutName?: string; date: string; historyEntryId?: string };
export type FreeTreinoSelection = { schemaVersion: number; practitionerId: string; prescriptionSignature: string; workoutId: string };
export type PlanoCiclo = { totalCycles: number; workoutIds: string[]; workoutSnapshots?: Record<string, ModeloTreino>; completed: ConclusaoCiclo[]; assignedAt: string; updatedAt?: string; nextWorkoutSelection?: FreeTreinoSelection };
export type PlanosCiclo = Record<string, PlanoCiclo>;
export type CargaEntry = { load: string; date: string; recordedAt?: string };
export type HistoricoCargasExercicios = Record<string, Record<string, CargaEntry[]>>;
export type SubstituicaoExercicio = {
  id: string;
  workoutId: string;
  blockId: string;
  exerciseId: string;
  previousName: string;
  replacementName: string;
  replacementCatalogExerciseId?: string;
  repetitions: string;
  laterality?: LateralidadeExercicio;
  prescriptionMode?: PrescricaoMode;
  prescriptionUnit?: PrescricaoUnit;
  exactValue?: number;
  rangeMin?: number;
  rangeMax?: number;
  changedAt: string;
  prescriptionId?: string;
};
export type SubstituicoesExercicio = Record<string, SubstituicaoExercicio[]>;
export type ExercicioEditState = {
  step: "first-confirmation" | "master-pin" | "selection" | "final-confirmation";
  workoutId: string;
  blockId: string;
  original: ExercicioTreino;
  draft: ExercicioTreino;
};
export type ExercicioHistoricoTreino = PrescricaoExercicioFields & { id: string; name: string; repetitions: string; load: string; catalogExerciseId?: string; exerciseId?: string; achievementFamilyId?: string; achievementFamilyIds?: string[]; measureType?: ExercicioMeasureType };
export type BlocoHistoricoTreino = { id: string; name: string; rounds: number; completed?: boolean; exercises: ExercicioHistoricoTreino[] };
export type RegistroTreino = {
  id: string;
  executionId?: string;
  studentId?: string;
  studentName: string;
  date: string;
  completedAt: string;
  workoutId: string;
  workoutName: string;
  workoutTier?: NivelTreino;
  letter: LetraTreino;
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
  blocks: BlocoHistoricoTreino[];
};
export type HistoricoTreinos = Record<string, RegistroTreino[]>;
export type RemocaoAlunoState = { index: number; alunoId?: string; step: "initial" | "trajectory"; action: "quarantine" | "permanent" };
export type TreinoSyncMessage = { type: "library" | "prescription"; student?: string; sentAt: number };
export type RegistroFrequencia = Record<string, string[]>;
