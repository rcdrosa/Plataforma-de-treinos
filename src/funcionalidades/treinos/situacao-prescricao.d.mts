export const MENSAGEM_AGUARDANDO_PRESCRICAO: string;
export const MENSAGEM_FIM_PRESCRICAO: string;
export function baseDoPlanoGuardado(plan: unknown, legado?: string[]): { totalCycles: number; workoutIds: string[] };
export type SituacaoPrescricaoAluno = { estado: "aguardando" | "encerrada" | "ativa"; mensagem: string };
export function situacaoPrescricaoAluno(plan: unknown, opcoes?: { permiteRepetir?: boolean }): SituacaoPrescricaoAluno;
