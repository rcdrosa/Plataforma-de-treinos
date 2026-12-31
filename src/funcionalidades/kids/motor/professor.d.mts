export const PERTO_PROFESSOR: number;
export const QUADRO_BASE: Readonly<{ frente: number; costas: number; esquerda: number; direita: number; acena: number; fala: number; joinha: number }>;
export function quadroDoProfessor(t: number, distancia: number, raio: number, conversando: boolean, ciclo?: { exercicios: readonly string[]; voltas: number; quadrosPorSegundo: number }, opcoes?: { cicloSempre?: boolean }): { tira: string; quadro: number };
