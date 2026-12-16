export const MENSAGEM_AGUARDANDO_PRESCRICAO: string;
export function baseDoPlanoGuardado(plan: unknown, legado?: string[]): { totalCycles: number; workoutIds: string[] };
export type SituacaoPrescricaoAluno = { estado: "aguardando" | "ativa"; mensagem: string };
export function situacaoPrescricaoAluno(plan: unknown): SituacaoPrescricaoAluno;
