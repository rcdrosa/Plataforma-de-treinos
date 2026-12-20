// Jogo Kids: o que acontece numa parada (regras puras). Baú: charada + senha de 2 dígitos (tentativas ilimitadas)
// e depois o exercício. Monstro: o exercício de cara e depois pedra, papel e tesoura contra jogadas PRÉ-GRAVADAS
// (empate não conta como partida; no máximo 2 partidas; perdeu a 1ª = tarefinha; perdeu a 2ª = "Siga sua jornada!",
// o monstro vai embora sem ser derrotado).
import { LUGARES_REAIS, SEQUENCIAS_MONSTRO, TAREFINHAS } from "./config/temporada-1.mjs";

export const JOGADAS = Object.freeze(["pedra", "papel", "tesoura"]);
const LETRA = Object.freeze({ P: "pedra", A: "papel", T: "tesoura" });
const VENCE = Object.freeze({ pedra: "tesoura", tesoura: "papel", papel: "pedra" });

/** Lugar do mundo real do baú (charada e senha). */
export function lugarReal(id) {
  return LUGARES_REAIS.find((l) => l.id === id) || LUGARES_REAIS[0];
}

/** Só aceita exatamente os 2 dígitos da senha. */
export function conferirSenha(idLugar, digitado) {
  return String(digitado ?? "").trim() === lugarReal(idLugar).senha;
}

/** Resultado de uma jogada para a criança: "vitoria" | "derrota" | "empate". */
export function resultadoJogada(crianca, monstro) {
  if (crianca === monstro) return "empate";
  return VENCE[crianca] === monstro ? "vitoria" : "derrota";
}

/** Tarefinha sorteada para o monstro (não conta como treino). */
export function textoTarefinha(indice) {
  return TAREFINHAS[((Number(indice) || 0) % TAREFINHAS.length + TAREFINHAS.length) % TAREFINHAS.length];
}

/** Estado novo do encontro com um monstro (fases: exercicio -> jogar -> [tarefinha -> jogar] -> fim). */
export function novoEncontroMonstro(indiceSequencia) {
  const seq = SEQUENCIAS_MONSTRO[((Number(indiceSequencia) || 0) % SEQUENCIAS_MONSTRO.length + SEQUENCIAS_MONSTRO.length) % SEQUENCIAS_MONSTRO.length];
  return { fase: "exercicio", sequencia: seq, cursor: 0, partidas: 0, jogadas: [], resultado: null };
}

export function concluirExercicioMonstro(estado) {
  if (estado.fase !== "exercicio") return estado;
  return { ...estado, fase: "jogar" };
}

export function concluirTarefinha(estado) {
  if (estado.fase !== "tarefinha") return estado;
  return { ...estado, fase: "jogar" };
}

/**
 * Uma jogada da criança. Devolve { estado, jogada } com jogada = { crianca, monstro, resultado }.
 * Empate: gasta uma jogada da sequência, não conta partida. Vitória: fim, "derrotado". Derrota na 1ª partida:
 * tarefinha; na 2ª: fim, "foi-embora".
 */
export function jogar(estado, escolha) {
  if (estado.fase !== "jogar" || !JOGADAS.includes(escolha)) return { estado, jogada: null };
  const monstro = LETRA[estado.sequencia[estado.cursor % estado.sequencia.length]];
  const resultado = resultadoJogada(escolha, monstro);
  const jogada = { crianca: escolha, monstro, resultado };
  const base = { ...estado, cursor: estado.cursor + 1, jogadas: [...estado.jogadas, jogada] };
  if (resultado === "empate") return { estado: base, jogada };
  const partidas = estado.partidas + 1;
  if (resultado === "vitoria") return { estado: { ...base, partidas, fase: "fim", resultado: "derrotado" }, jogada };
  if (partidas >= 2) return { estado: { ...base, partidas, fase: "fim", resultado: "foi-embora" }, jogada };
  return { estado: { ...base, partidas, fase: "tarefinha" }, jogada };
}
