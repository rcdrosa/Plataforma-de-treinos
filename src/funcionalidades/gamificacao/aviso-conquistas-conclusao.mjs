// M-20261230-01, item 2: quando a sessão que ativou as conquistas some do histórico, a conclusão
// continua sem conceder nada (falha fechada; ver tests/ativacao-conquistas-reais.test.mjs), mas
// a tela de treino concluído mostra o mesmo aviso que a Galeria já mostra, em vez de ficar muda.
// Regra pura: não lê nem grava nada.
export const MENSAGEM_ANCORA_CONQUISTAS_AUSENTE = "A sessão que ativou as conquistas não foi localizada. O histórico foi preservado e nenhuma contagem foi ampliada.";

export function avisoConquistasConclusao(resultado) {
  if (!resultado || typeof resultado !== "object") return null;
  return resultado.processed === false && resultado.reason === "activation_anchor_missing" ? MENSAGEM_ANCORA_CONQUISTAS_AUSENTE : null;
}
