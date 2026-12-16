// Dados iniciais/demonstração e constantes do app (valores idênticos aos que viviam em src/app/page.tsx).
import { AVATAR_STAGES } from "../../funcionalidades/gamificacao/catalogo-avatares.mjs";
import { INITIAL_PERFIL_PIN } from "../../funcionalidades/alunos/pin-perfil.mjs";
import { TREINO_CLASSES } from "../../funcionalidades/alunos/cadastro-aluno.mjs";
import { CURRENT_TEMPORADA } from "../../funcionalidades/gamificacao/configuracao-temporada.mjs";
import { NIVEIS_TREINO } from "../../funcionalidades/treinos/niveis-treino.mjs";
import type { AdminExercicio, MovimentoPattern, PerfilAluno, ModeloTreino, NivelTreino } from "../tipos";
import { normalizeIdentityForId } from "../utilitarios/utilitarios";

export const treinoClasses = TREINO_CLASSES;
export const avatarStages = AVATAR_STAGES;

export const alunos = [
  { name: "Ana", className: "Forjador", level: 7, initials: "AN", color: "ember", pin: INITIAL_PERFIL_PIN },
  { name: "Carlos", className: "Corredor", level: 4, initials: "CA", color: "stone", pin: INITIAL_PERFIL_PIN },
  { name: "Luiza", className: "Sábio", level: 9, initials: "LU", color: "moss", pin: INITIAL_PERFIL_PIN },
  { name: "Marcos", className: "Lutador", level: 6, initials: "MA", color: "iron", pin: INITIAL_PERFIL_PIN },
  { name: "Beatriz", className: "Calis", level: 14, initials: "BE", color: "moss", pin: INITIAL_PERFIL_PIN },
  { name: "Davi", className: "Tank", level: 5, initials: "DA", color: "stone", pin: INITIAL_PERFIL_PIN },
];

export function createDefaultPerfisAluno() {
  return alunos.map((item, index) => ({
    ...item,
    id: `practitioner-${normalizeIdentityForId(item.name)}`,
    birthDate: "",
    role: "practitioner" as const,
    active: true,
    quarantined: false,
    avatarGender: (index % 2 === 0 ? "female" : "male") as "female" | "male",
    xpBalance: 0,
    xpTotal: 0,
    progressionSeasonId: CURRENT_TEMPORADA.id,
  }));
}

export const defaultPerfisAluno: PerfilAluno[] = createDefaultPerfisAluno();

export const exercicios = [
  { block: "A", name: "Levantamento terra", prescription: "4 × 6" },
  { block: "A", name: "Stiff com halteres", prescription: "3 × 10" },
  { block: "A", name: "Prancha frontal", prescription: "4 × 30s" },
  { block: "B", name: "Remada no TRX", prescription: "3 × 10" },
  { block: "B", name: "Passada com suporte", prescription: "3 × 8" },
  { block: "C", name: "Kettlebell swing", prescription: "5 × 15" },
];

export const defaultMovimentoPatterns: Record<string, MovimentoPattern> = {
  "Levantamento terra": "Dominante de quadril",
  "Stiff com halteres": "Dominante de quadril",
  "Prancha frontal": "Anti-hiperextensão",
  "Remada no TRX": "Puxar horizontal",
  "Passada com suporte": "Dominante de joelho base alternada",
  "Kettlebell swing": "Dominante de quadril",
};

export const defaultAdminExercicios: AdminExercicio[] = exercicios.map((item,index) => ({
  id: `catalog-exercise-${index}`,
  name: item.name,
  category: item.block === "A" ? "Força" : item.block === "B" ? "Auxiliar" : "Metabólico",
  movementPattern: defaultMovimentoPatterns[item.name] || "",
  prescription: item.prescription,
  laterality: "bilateral",
}));

export const blankAdminExercicio = (): Omit<AdminExercicio,"id"> => ({ name:"", category:"", movementPattern:"", prescription:"", laterality:"bilateral", measureType:"repetitions", equipmentId:"", movementPatternId:"", categoryId:"", achievementFamilyIds:[], isTestData:false, instruction:"" });

export const defaultExercicioCatalogoIds: Record<string, string> = {
  "Levantamento terra": "catalog-exercise-0",
  "Stiff com halteres": "catalog-exercise-1",
  "Prancha frontal": "catalog-exercise-2",
  "Remada no TRX": "catalog-exercise-3",
  "Passada com suporte": "catalog-exercise-4",
  "Kettlebell swing": "catalog-exercise-5",
};

export const niveisTreino = NIVEIS_TREINO as { value: NivelTreino; label: string; description: string }[];

export const rawDefaultBibliotecaTreinos: ModeloTreino[] = [
  {
    id: "workout-forja",
    name: "Fundamentos de Força",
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
    name: "Base de Corrida",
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

export const defaultBibliotecaTreinos: ModeloTreino[] = rawDefaultBibliotecaTreinos.map(workout => ({
  ...workout,
  blocks: workout.blocks.map(bloco => ({
    ...bloco,
    exercises: bloco.exercises.map(exercicio => ({
      ...exercicio,
      catalogExerciseId: defaultExercicioCatalogoIds[exercicio.name],
      laterality: "bilateral",
    })),
  })),
}));

export const defaultSequenciaIds = defaultBibliotecaTreinos.slice(0, 3).map(workout => workout.id);
export const demoSequenciaLengths: Record<string, number> = { Ana: 3, Carlos: 2, Luiza: 2, Marcos: 3, Beatriz: 4, Davi: 2 };
/**
 * Dados de demonstração escritos por NOME (Ana, Carlos…) passam a ser guardados pelo ID fixo do aluno de
 * demonstração (`practitioner-ana`…). Nome que não é de demonstração fica como está (a migração comum resolve).
 */
export function demoPorId<T>(porNome: Record<string, T>): Record<string, T> {
  const idPorNome = new Map(defaultPerfisAluno.map(item => [item.name, item.id]));
  return Object.fromEntries(Object.entries(porNome).map(([nome, valor]) => [idPorNome.get(nome) || nome, valor]));
}
export const demoSequenciaMigrationKey = "terra-demo-sequencias-v22";
export const demoAlunoMigrationKey = "terra-demo-alunos-v44";
export const defaultPinMigrationKey = "terra-pin-padrao-v1";
export const demoCicloMigrationKey = "terra-demo-ciclos-v44";
export const demoActivityMigrationKey = "terra-demo-atividades-v44";

export function blankTreino(): ModeloTreino {
  return {
    id: "",
    name: "",
    tier: "escudeiro",
    blocks: [{ id: "", name: "Bloco 1", rounds: 3, exercises: [] }],
  };
}
