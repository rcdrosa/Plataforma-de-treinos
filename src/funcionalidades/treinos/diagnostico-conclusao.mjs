// Diagnóstico permanente da conclusão do treino (M-20261230-01, item 1.4). Depois de cada conclusão o app lê de
// volta, do armazenamento deste navegador, os 4 itens que a conclusão grava (registro no histórico, sessão no plano,
// dia na frequência, XP do treino) e se a fila de envio da nuvem ainda tem cada chave. Vai para o console
// (console.info) e, pela captura do console, para o campo console_erros do relato de erro. Não muda nenhum dado.
// Regra pura: recebe o armazenamento (no app: appStorage), não toca em window.
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";
import { treinoXpRecompensaId } from "../gamificacao/recompensas-xp.mjs";

export const PREFIXO_DIAGNOSTICO = "[diagnóstico]";
const FILA_NUVEM = "terra-nuvem-fila-v1";
const CHAVES = { historico: "terra-historico-treinos", plano: "terra-planos-ciclo", frequencia: "terra-registro-frequencia", xp: "terra-alunos" };

function lerJson(storage, chave) {
  try { const raw = storage.getItem(chave); return raw ? JSON.parse(raw) : null; } catch { return undefined; }
}
const lista = (valor) => (Array.isArray(valor) ? valor : []);

/** { historico, plano, frequencia, xp } (true/false; null = documento ilegível) e { naFila: [itens] }. */
export function diagnosticoConclusao(storage, { alunoId, entryId, data }) {
  const historico = lerJson(storage, CHAVES.historico), planos = lerJson(storage, CHAVES.plano);
  const frequencia = lerJson(storage, CHAVES.frequencia), alunos = lerJson(storage, CHAVES.xp);
  const objeto = (v) => v && typeof v === "object" && !Array.isArray(v);
  const itens = {
    historico: historico === undefined ? null : lista(objeto(historico) ? propriaDe(historico, alunoId) : null).some((e) => e?.id === entryId),
    plano: planos === undefined ? null : lista(objeto(planos) ? propriaDe(planos, alunoId)?.completed : null).some((c) => c?.historyEntryId === entryId),
    frequencia: frequencia === undefined ? null : lista(objeto(frequencia) ? propriaDe(frequencia, alunoId) : null).includes(data),
    xp: alunos === undefined ? null : lista(lista(alunos).find((a) => a?.id === alunoId)?.xpRewardIds).includes(treinoXpRecompensaId(alunoId, entryId)),
  };
  const fila = lerJson(storage, FILA_NUVEM);
  const pendentes = new Set(lista(objeto(fila) ? fila.pending : null));
  const naFila = Object.entries(CHAVES).filter(([, chave]) => pendentes.has(chave)).map(([nome]) => nome);
  return { ...itens, naFila, filaLegivel: fila !== undefined };
}

/** Uma linha curta para o console e para o relato de erro (sem nome do aluno: só os ids). */
export function textoDiagnosticoConclusao(d, { alunoId, entryId }) {
  const sim = (v) => (v === null ? "ilegível" : v ? "sim" : "NÃO");
  return `${PREFIXO_DIAGNOSTICO} conclusão ${entryId} (aluno ${alunoId}): histórico ${sim(d.historico)}, plano ${sim(d.plano)}, frequência ${sim(d.frequencia)}, xp ${sim(d.xp)}; na fila da nuvem: ${d.filaLegivel ? (d.naFila.length ? d.naFila.join(", ") : "nada (já enviado ou nuvem desligada)") : "fila ilegível"}`;
}
