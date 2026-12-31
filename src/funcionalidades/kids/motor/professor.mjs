// Planeta Terrinha: o Professor Terrinha na fonte da Vila (regras puras: que tira e que quadro mostrar).
// Longe da criança, ele faz o CICLO_TERRINHA (flexão, polichinelo, barra, água; `voltas` de 6 quadros cada, a
// `quadrosPorSegundo`). Perto (PERTO_PROFESSOR × raioConversa), para, vira para ela e acena (terrinha_base 4).
// Na conversa, "fala" (terrinha_base 5). O joinha aparece na comemoração (pose final terrinha_comemoracao_poses 0).
import { CICLO_TERRINHA } from "../config/temporada-1.mjs";

/** Quantas vezes o raio da conversa conta como "perto" (para de se exercitar e acena). */
export const PERTO_PROFESSOR = 4;
export const QUADRO_BASE = Object.freeze({ frente: 0, costas: 1, esquerda: 2, direita: 3, acena: 4, fala: 5, joinha: 6 });

/**
 * `t`: segundos; `distancia`: px do cenário entre a criança e ele; `raio`: raioConversa; `conversando`: a conversa
 * começou. `cicloSempre` (C4, PROFESSOR_DESENHO na temporada): o ciclo continua em loop perto da criança, sem parar
 * para acenar. Devolve { tira: "terrinha_base" | "terrinha_<exercicio>", quadro }.
 */
export function quadroDoProfessor(t, distancia, raio, conversando, ciclo = CICLO_TERRINHA, { cicloSempre = false } = {}) {
  if (conversando) return { tira: "terrinha_base", quadro: QUADRO_BASE.fala };
  if (!cicloSempre && distancia <= raio * PERTO_PROFESSOR) return { tira: "terrinha_base", quadro: QUADRO_BASE.acena };
  const porExercicio = ciclo.voltas * 6; // quadros
  const k = Math.floor(Math.max(0, t) * ciclo.quadrosPorSegundo) % (porExercicio * ciclo.exercicios.length);
  return { tira: `terrinha_${ciclo.exercicios[Math.floor(k / porExercicio)]}`, quadro: k % 6 };
}
