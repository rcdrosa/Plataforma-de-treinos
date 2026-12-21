// C5 (regra do Ricardo): sem prescrição não existe plano padrão. Regras puras (não leem o navegador).

export const MENSAGEM_AGUARDANDO_PRESCRICAO = "Aguardando a prescrição do seu treinador";

const ehObjeto = (valor) => Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);

/**
 * Ciclos e treinos de um plano GUARDADO. Sem plano: nenhum ciclo, nenhum treino (antes: 6 ciclos da sequência padrão).
 * Plano guardado mantém os treinos dele (no máximo 4). Lista vazia guardada fica vazia.
 * Formato antigo sem o campo workoutIds: era a sequência padrão da época (`legado`), e o aluno mantém esse plano.
 */
export function baseDoPlanoGuardado(plan, legado = []) {
  if (!ehObjeto(plan)) return { totalCycles: 0, workoutIds: [] };
  const workoutIds = Array.isArray(plan.workoutIds) ? plan.workoutIds.slice(0, 4) : [...legado];
  return { totalCycles: Math.max(1, Number(plan.totalCycles) || 6), workoutIds };
}

// C6: fim da prescrição (todos os treinos prescritos feitos).
export const MENSAGEM_FIM_PRESCRICAO = "Fale com seu treinador para uma nova prescrição";

/**
 * Situação da prescrição vista pelo aluno: "aguardando" (sem treino prescrito), "encerrada" (todos os treinos
 * feitos; C6) ou "ativa". `permiteRepetir`: perfil de teste que pode repetir o ciclo concluído continua "ativa".
 */
export function situacaoPrescricaoAluno(plan, { permiteRepetir = false } = {}) {
  if (!ehObjeto(plan) || !Array.isArray(plan.workoutIds) || plan.workoutIds.length === 0 || !(Number(plan.totalCycles) > 0)) {
    return { estado: "aguardando", mensagem: MENSAGEM_AGUARDANDO_PRESCRICAO };
  }
  const feitos = Array.isArray(plan.completed) ? plan.completed.length : 0;
  if (!permiteRepetir && feitos >= Number(plan.totalCycles) * plan.workoutIds.length) {
    return { estado: "encerrada", mensagem: MENSAGEM_FIM_PRESCRICAO };
  }
  return { estado: "ativa", mensagem: "" };
}
