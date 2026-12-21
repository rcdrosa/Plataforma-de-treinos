// "Apagar sem deixar registro" (item 2.2 do lote modo-base-real), só para o administrador.
//
// Diferente de "Excluir de vez" (arquivo-aluno.mjs, regra decidida pelo Ricardo, que NÃO mudou): aquela só anonimiza e deixa
// "Aluno removido NNN" para o aluno REAL que já treinou. Esta remove o aluno inteiro, por id, sem criar "Aluno removido",
// e só vale para quem NUNCA concluiu treino (cadastrado por engano ou de teste). Quem tem histórico não pode: a regra
// do Ricardo continua valendo para ele.
//
// Sai (por id do aluno): o cadastro (terra-alunos), o vínculo com treinadores, plano, frequência, histórico (vazio),
// cargas, trocas de exercício, anotações de exercício, XP, inventário e ativações de conquistas e avisos de conquista.
// Não toca em mais ninguém. Os reconhecimentos especiais (IndexedDB, só deste navegador) não são tocados aqui: o app
// recusa a ação enquanto o aluno tiver algum (ver `temReconhecimentoEspecial` no controlador).
import { propriaDe, temPropria } from "../../compartilhado/utilitarios/propriedade-propria.mjs";
import { ALUNOS_KEY, lerDocumentoPorAluno, textoDocumentoPorAluno } from "./chave-aluno.mjs";
import { removerVinculoAluno } from "./arquivo-aluno.mjs";
import { TREINADORES_STORAGE_KEY } from "../treinadores/perfis-treinador.mjs";

export const FRASE_APAGAR_SEM_REGISTRO = "apagar sem registro";

const HISTORICO_KEY = "terra-historico-treinos";
const PLANOS_KEY = "terra-planos-ciclo";
const FREQUENCIA_KEY = "terra-registro-frequencia";
const CARGAS_KEY = "terra-exercicios-cargas";
const SUBSTITUICOES_KEY = "terra-exercicios-substituicoes";
const NOTAS_KEY = "terra-exercicios-notas";
const INVENTARIO_KEY = "terra-conquistas-inventario-v1";
const ATIVACOES_REAIS_KEY = "terra-conquistas-ativacoes-v1";
const ATIVACOES_TESTE_KEY = "terra-conquistas-ativacoes-teste-v1";
const XP_KEY = "terra-xp-recompensas-v1";
const NOTIFICACOES_KEY = "terra-conquistas-notificacoes-v1";

const ehObjeto = (valor) => Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);

export const fraseApagarSemRegistroConfere = (texto) => typeof texto === "string" && texto.trim() === FRASE_APAGAR_SEM_REGISTRO;

function lerJson(storage, chave) {
  const bruto = storage.getItem(chave);
  if (bruto === null || bruto === undefined) return null;
  try { return JSON.parse(bruto); } catch { return undefined; }
}

function semChave(mapa, chave) {
  if (!ehObjeto(mapa) || !temPropria(mapa, chave)) return mapa;
  const copia = { ...mapa };
  delete copia[chave];
  return copia;
}

function semAluno(documento, campoLista, alunoId) {
  if (!ehObjeto(documento) || !Array.isArray(documento[campoLista])) return documento;
  const lista = documento[campoLista];
  const nova = lista.filter((item) => item?.practitionerId !== alunoId);
  return nova.length === lista.length ? documento : { ...documento, [campoLista]: nova };
}

/**
 * O aluno pode ser apagado sem registro? Só se existir e NUNCA concluiu treino: nada no histórico, nada de concluído
 * no plano e nenhuma data na frequência. Devolve { pode, motivo? } (motivo: nao-encontrado | tem-historico).
 */
export function alunoSemTreinoConcluido(storage, alunoId) {
  const alunos = lerJson(storage, ALUNOS_KEY);
  if (!Array.isArray(alunos) || !alunos.some((aluno) => ehObjeto(aluno) && aluno.id === alunoId)) return { pode: false, motivo: "nao-encontrado" };
  const historico = lerDocumentoPorAluno(storage, HISTORICO_KEY, { alunos }).mapa || {};
  const planos = lerDocumentoPorAluno(storage, PLANOS_KEY, { alunos }).mapa || {};
  const frequencia = lerDocumentoPorAluno(storage, FREQUENCIA_KEY, { alunos }).mapa || {};
  const registros = propriaDe(historico, alunoId);
  const plano = propriaDe(planos, alunoId);
  const datas = propriaDe(frequencia, alunoId);
  const treinou = (Array.isArray(registros) && registros.length > 0)
    || (ehObjeto(plano) && Array.isArray(plano.completed) && plano.completed.length > 0)
    || (Array.isArray(datas) && datas.length > 0);
  return treinou ? { pode: false, motivo: "tem-historico" } : { pode: true };
}

/**
 * Apaga o aluno e tudo que é dele, pelo armazenamento (no app: appStorage, que avisa a nuvem).
 * Exige a frase digitada. Documentos primeiro, a lista de alunos por último: se parar no meio, repetir termina.
 * Devolve { aplicado, motivo? } (motivo: frase | nao-encontrado | tem-historico).
 */
export function apagarAlunoSemRegistro(storage, alunoId, frase) {
  if (!fraseApagarSemRegistroConfere(frase)) return { aplicado: false, motivo: "frase" };
  const permissao = alunoSemTreinoConcluido(storage, alunoId);
  if (!permissao.pode) return { aplicado: false, motivo: permissao.motivo };
  const alunos = lerJson(storage, ALUNOS_KEY);

  for (const chave of [HISTORICO_KEY, PLANOS_KEY, FREQUENCIA_KEY, CARGAS_KEY, SUBSTITUICOES_KEY]) {
    const lido = lerDocumentoPorAluno(storage, chave, { alunos });
    if (!lido.mapa || !temPropria(lido.mapa, alunoId)) continue;
    storage.setItem(chave, textoDocumentoPorAluno(storage, chave, semChave(lido.mapa, alunoId)));
  }

  const notas = lerJson(storage, NOTAS_KEY);
  if (ehObjeto(notas)) {
    const prefixo = `${encodeURIComponent(alunoId)}|`;
    const restantes = Object.fromEntries(Object.entries(notas).filter(([chave]) => !chave.startsWith(prefixo)));
    if (Object.keys(restantes).length !== Object.keys(notas).length) storage.setItem(NOTAS_KEY, JSON.stringify(restantes));
  }

  for (const [chave, campo] of [[INVENTARIO_KEY, "inventories"], [ATIVACOES_REAIS_KEY, "activations"], [ATIVACOES_TESTE_KEY, "activations"], [XP_KEY, "profiles"], [NOTIFICACOES_KEY, "profiles"]]) {
    const documento = lerJson(storage, chave);
    const novo = semAluno(documento, campo, alunoId);
    if (novo !== documento && novo) storage.setItem(chave, JSON.stringify(novo));
  }

  const treinadores = lerJson(storage, TREINADORES_STORAGE_KEY);
  if (Array.isArray(treinadores)) {
    const novos = removerVinculoAluno(treinadores, alunoId);
    if (novos !== treinadores) storage.setItem(TREINADORES_STORAGE_KEY, JSON.stringify(novos));
  }

  storage.setItem(ALUNOS_KEY, JSON.stringify(alunos.filter((aluno) => !(ehObjeto(aluno) && aluno.id === alunoId))));
  return { aplicado: true };
}
