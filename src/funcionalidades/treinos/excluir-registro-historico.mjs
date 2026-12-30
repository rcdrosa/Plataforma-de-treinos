// A1 (M-20261230-02): excluir UM registro de treino pela tela (2 etapas com a frase digitada, em acesso assistido).
// Parte do histórico GUARDADO agora (e não da cópia na memória da tela, que pode estar velha: gravá-la apagaria aqui
// registros feitos em outra aba), tira só o registro pedido e registra o id na lista de exclusões explícitas, para a
// nuvem marcá-lo como apagado (deleted_at). Regra pura: o armazenamento vem de fora (no app, appStorage).
import { lerDocumentoPorAluno, textoDocumentoPorAluno } from "../alunos/chave-aluno.mjs";
import { registrarExclusoesHistorico, retirarExclusoesHistorico } from "../nuvem/exclusoes-historico.mjs";
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";

const HISTORICO_KEY = "terra-historico-treinos";

/**
 * Devolve { aplicado, historico (mapa por aluno, como ficou guardado), motivo? }.
 * Registro que não está aqui, ou lista de exclusões que não pôde ser gravada (fila ilegível): nada é gravado.
 */
export function excluirRegistroHistoricoGuardado(storage, registroId) {
  const id = typeof registroId === "string" ? registroId : "";
  const mapa = id ? lerDocumentoPorAluno(storage, HISTORICO_KEY).mapa : null;
  if (!mapa) return { aplicado: false, motivo: "nao-encontrado", historico: mapa };
  const grupo = Object.keys(mapa).find((chave) => { const lista = propriaDe(mapa, chave); return Array.isArray(lista) && lista.some((item) => item?.id === id); });
  if (grupo === undefined) return { aplicado: false, motivo: "nao-encontrado", historico: mapa };
  // a exclusão fica registrada ANTES de o registro sair daqui: sem o registro, a nuvem traria o registro de volta
  if (!registrarExclusoesHistorico(storage, [id])) return { aplicado: false, motivo: "fila", historico: mapa };
  const proximo = { ...mapa, [grupo]: propriaDe(mapa, grupo).filter((item) => item?.id !== id) };
  try { storage.setItem(HISTORICO_KEY, textoDocumentoPorAluno(storage, HISTORICO_KEY, proximo)); }
  catch (erro) {
    // o registro continua aqui: a exclusão que não aconteceu sai da lista (senão um sumiço futuro, sem pedido, o apagaria)
    retirarExclusoesHistorico(storage, [id]);
    throw erro;
  }
  return { aplicado: true, historico: proximo };
}
