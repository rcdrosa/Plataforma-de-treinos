// Dados iniciais do app. Desde o lote "modo-base-real" o app NÃO semeia nenhum dado ao abrir: com o armazenamento
// local vazio e a nuvem vazia ele abre com nenhum aluno, nenhum treino, nenhum exercício e só o cartão do administrador.
// Os alunos Ana, Carlos, Luiza, Marcos, Beatriz e Davi, os 4 treinos de demonstração e os 6 exercícios iniciais
// saíram daqui (estão no histórico do git, commit 3984c18). Quem já tem esses dados guardados continua com eles:
// o app só parou de CRIAR.
import { AVATAR_STAGES } from "../../funcionalidades/gamificacao/catalogo-avatares.mjs";
import { TREINO_CLASSES } from "../../funcionalidades/alunos/cadastro-aluno.mjs";
import { NIVEIS_TREINO } from "../../funcionalidades/treinos/niveis-treino.mjs";
import type { AdminExercicio, PerfilAluno, ModeloTreino, NivelTreino } from "../tipos";

export const treinoClasses = TREINO_CLASSES;
export const avatarStages = AVATAR_STAGES;

/** Lista de alunos inicial: vazia. Os cadastros são feitos um por um pelo administrador. */
export const defaultPerfisAluno: PerfilAluno[] = [];
/** Catálogo de exercícios inicial: vazio. */
export const defaultAdminExercicios: AdminExercicio[] = [];
/** Biblioteca de treinos inicial: vazia. */
export const defaultBibliotecaTreinos: ModeloTreino[] = [];
/** Sequência padrão de treinos de um plano: vazia (não há treino de demonstração). */
export const defaultSequenciaIds: string[] = [];

/** "Nenhum treino": o treino que as telas usam quando não há treino nenhum na biblioteca (sem id e sem blocos). */
export const TREINO_NENHUM: ModeloTreino = { id: "", name: "", tier: "escudeiro", blocks: [] };

export const blankAdminExercicio = (): Omit<AdminExercicio,"id"> => ({ name:"", category:"", movementPattern:"", prescription:"", laterality:"bilateral", measureType:"repetitions", equipmentId:"", movementPatternId:"", categoryId:"", achievementFamilyIds:[], isTestData:false, instruction:"" });

export const niveisTreino = NIVEIS_TREINO as { value: NivelTreino; label: string; description: string }[];

export function blankTreino(): ModeloTreino {
  return {
    id: "",
    name: "",
    tier: "escudeiro",
    blocks: [{ id: "", name: "Bloco 1", rounds: 3, exercises: [] }],
  };
}
