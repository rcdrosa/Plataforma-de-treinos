// F1 (segundo lote regras-ricardo-lgpd): os dados antigos guardados pelo NOME que a migração da Parte B deixou em
// pendentesPorNome (nome de dois ou mais alunos, ou de nenhum aluno) — lista, "Atribuir a este aluno" e "Descartar".
//
// Atribuir usa o MESMO caminho da migração (migrarDocumentoPorAluno de chave-aluno.mjs): o grupo volta para o
// documento com a chave do nome e a migração roda com um índice em que esse nome é só do aluno escolhido. Por isso o
// resultado é exatamente o que a migração daria se o nome fosse único: datas, registros, trocas e cargas se juntam
// sem repetir e sem perder o que o aluno já tinha; registros do histórico passam a dizer o id do aluno (o nome fica
// de rótulo).
// Plano não se junta (um substitui o outro). Se o aluno já tem plano diferente, nada muda até o professor escolher:
//   "manter" -> o plano do aluno fica; o plano guardado pelo nome continua em pendentesPorNome, com o motivo;
//   "trocar" -> o plano guardado vai para o aluno; o plano que ele tinha vai para pendentesPorNome, com o motivo.
//   O guardado com motivo fica numa chave própria ("guardado:<data>:<nome>") com { motivo, nome, alunoId, em, valor }.
// Descartar tira o grupo do documento (para o histórico, a nuvem marca as linhas como removidas: deleted_at; A1: os ids
// descartados entram ANTES na lista de exclusões explícitas da fila, sem a qual a nuvem traria os registros de volta).
// Regra pura, sem navegador: o armazenamento vem de fora (no app, appStorage, que avisa a nuvem).
import { propriaDe, temPropria } from "../../compartilhado/utilitarios/propriedade-propria.mjs";
import { alunosGuardados, DOCUMENTOS_POR_ALUNO, indiceAlunos, migrarDocumentoPorAluno, PENDENTES_POR_NOME, semPendentes } from "./chave-aluno.mjs";
import { alunoExcluido } from "./arquivo-aluno.mjs";
import { idsQueSairam, registrarExclusoesHistorico } from "../nuvem/exclusoes-historico.mjs";

export const FRASE_DESCARTE_PENDENTE = "descartar dados";
export const PREFIXO_GUARDADO = "guardado:";
const PLANOS_KEY = "terra-planos-ciclo";
const HISTORICO_KEY = "terra-historico-treinos";

/** Nome de cada tipo de dado na tela, na ordem em que aparecem. */
export const TIPOS_PENDENTES = Object.freeze({
  "terra-planos-ciclo": "Plano de treino",
  "terra-registro-frequencia": "Frequência",
  "terra-historico-treinos": "Histórico de treinos",
  "terra-exercicios-substituicoes": "Trocas de exercício",
  "terra-exercicios-cargas": "Cargas",
});
/** Texto curto do motivo de um dado guardado depois de um conflito de plano. */
export const MOTIVOS_GUARDADO = Object.freeze({
  "plano-do-aluno-mantido": "Plano guardado pelo nome que não foi usado: o aluno escolhido já tinha um plano e ele foi mantido.",
  "plano-do-aluno-substituido": "Plano que o aluno tinha antes de receber o plano guardado pelo nome.",
});

const objeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const data = (valor) => (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}/.test(valor) ? valor.slice(0, 10) : null);

function lerDocumento(storage, chave) {
  const raw = storage.getItem(chave);
  if (raw === null || raw === undefined) return null;
  try { const valor = JSON.parse(raw); return objeto(valor) ? valor : null; } catch { return null; }
}

/** Guardado depois de um conflito de plano: { motivo, nome, alunoId, em, valor }. */
function ehGuardado(chave, valor) {
  return typeof chave === "string" && chave.startsWith(PREFIXO_GUARDADO) && objeto(valor) && typeof valor.motivo === "string" && "valor" in valor;
}

/** Quantos registros e quais datas há num valor guardado, conforme o documento. */
function resumoDoValor(chaveDocumento, valor) {
  const lista = Array.isArray(valor) ? valor : [];
  switch (chaveDocumento) {
    case "terra-planos-ciclo": {
      if (!objeto(valor)) return { registros: 0, datas: [] };
      const feitos = Array.isArray(valor.completed) ? valor.completed : [];
      return { registros: 1, datas: [valor.assignedAt, valor.updatedAt, ...feitos.map((item) => item?.date)] };
    }
    case "terra-registro-frequencia":
      return { registros: lista.length, datas: lista };
    case "terra-historico-treinos":
      return { registros: lista.length, datas: lista.map((item) => item?.date || item?.completedAt) };
    case "terra-exercicios-substituicoes":
      return { registros: lista.length, datas: lista.map((item) => item?.changedAt) };
    case "terra-exercicios-cargas": {
      if (!objeto(valor)) return { registros: 0, datas: [] };
      const cargas = Object.values(valor).flatMap((itens) => (Array.isArray(itens) ? itens : []));
      return { registros: cargas.length, datas: cargas.map((item) => item?.date || item?.recordedAt) };
    }
    default:
      return { registros: lista.length, datas: [] };
  }
}

/**
 * Todos os grupos guardados em pendentesPorNome, documento por documento (na ordem de TIPOS_PENDENTES):
 * [{ chaveDocumento, chavePendente, nome, tipo, registros, inicio, fim, descartado? }]. Sem pendentes: [].
 */
export function listarPendentes(storage) {
  const grupos = [];
  for (const chaveDocumento of DOCUMENTOS_POR_ALUNO) {
    const documento = lerDocumento(storage, chaveDocumento);
    const pendentes = documento ? propriaDe(documento, PENDENTES_POR_NOME) : undefined;
    if (!objeto(pendentes)) continue;
    for (const [chavePendente, bruto] of Object.entries(pendentes)) {
      const guardado = ehGuardado(chavePendente, bruto) ? bruto : null;
      const valor = guardado ? guardado.valor : bruto;
      const { registros, datas } = resumoDoValor(chaveDocumento, valor);
      const validas = datas.map(data).filter(Boolean).sort();
      grupos.push({
        chaveDocumento,
        chavePendente,
        nome: guardado ? String(guardado.nome || "") : chavePendente,
        tipo: TIPOS_PENDENTES[chaveDocumento],
        registros,
        inicio: validas[0] || null,
        fim: validas.at(-1) || null,
        ...(guardado ? { descartado: { motivo: guardado.motivo, alunoId: guardado.alunoId || null, em: guardado.em || null } } : {}),
      });
    }
  }
  return grupos;
}

/** Alunos que podem receber dados: cadastrados e não excluídos de vez. */
export function alunosParaAtribuir(alunos) {
  return (Array.isArray(alunos) ? alunos : []).filter((aluno) => objeto(aluno) && typeof aluno.id === "string" && aluno.id && !alunoExcluido(aluno));
}

function chaveLivre(pendentes, em, nome) {
  const base = `${PREFIXO_GUARDADO}${em}:${nome}`;
  let chave = base, n = 2;
  while (pendentes.has(chave)) chave = `${base}:${n++}`;
  return chave;
}

/**
 * Revisão do segundo lote: no histórico, um registro do grupo que já traz o id de um aluno cadastrado (studentId)
 * pertence a esse aluno. Ele não vai para o aluno escolhido nem para o descarte: vai para o grupo do próprio id
 * (sem repetir registro com o mesmo id). Assim a linha na nuvem e o grupo local apontam para o mesmo aluno.
 * Devolve { valor: os registros que seguem com o grupo, documento: com os de dono já no lugar }.
 */
function separarRegistrosComDono(chaveDocumento, valor, documento, idsReais, alunoEscolhido) {
  if (chaveDocumento !== HISTORICO_KEY || !Array.isArray(valor)) return { valor, documento };
  const seguem = [];
  const saida = { ...documento };
  for (const registro of valor) {
    const dono = objeto(registro) && typeof registro.studentId === "string" ? registro.studentId : "";
    if (!dono || dono === alunoEscolhido || !idsReais.has(dono)) { seguem.push(registro); continue; }
    const atual = Array.isArray(propriaDe(saida, dono)) ? saida[dono] : [];
    saida[dono] = atual.some((item) => objeto(item) && item.id === registro.id) ? atual : [...atual, registro];
  }
  return seguem.length === valor.length ? { valor, documento } : { valor: seguem, documento: saida };
}

/**
 * Pura. Atribui o grupo `chavePendente` de pendentesPorNome ao aluno `alunoId`, no documento (já no formato por id).
 * opcoes: { escolhaPlano?: "manter" | "trocar", agora?: string (ISO) }.
 * Devolve { aplicado: true, documento } ou { aplicado: false, motivo, planoAtual?, planoGuardado? }:
 *   "nao-encontrado" | "aluno-invalido" | "nome-invalido" | "conflito-plano" (falta a escolha) | "ja-guardado".
 */
export function atribuirPendente(chaveDocumento, documento, chavePendente, alunoId, alunos, opcoes = {}) {
  const agora = opcoes.agora || new Date().toISOString();
  const pendentesGuardados = objeto(documento) ? propriaDe(documento, PENDENTES_POR_NOME) : undefined;
  if (!objeto(pendentesGuardados) || !temPropria(pendentesGuardados, chavePendente)) return { aplicado: false, motivo: "nao-encontrado" };
  const validos = alunosParaAtribuir(alunos);
  const alvo = validos.find((aluno) => aluno.id === alunoId);
  if (!alvo) return { aplicado: false, motivo: "aluno-invalido" };
  const bruto = pendentesGuardados[chavePendente];
  const guardado = ehGuardado(chavePendente, bruto) ? bruto : null;
  const nome = guardado ? String(bruto.nome || "") : chavePendente;
  const indiceReal = indiceAlunos(alunos);
  // a chave do nome volta para o documento só para a migração; ela não pode parecer um id nem ser um id de aluno
  if (!nome || nome === PENDENTES_POR_NOME || /^practitioner-/.test(nome) || indiceReal.ids.has(nome)) return { aplicado: false, motivo: "nome-invalido" };

  const restantes = new Map(Object.entries(pendentesGuardados).filter(([chave]) => chave !== chavePendente));
  const separado = separarRegistrosComDono(chaveDocumento, guardado ? bruto.valor : bruto, semPendentes(documento), indiceReal.ids, alunoId);
  const valor = separado.valor;
  const ids = { ...separado.documento };
  if (chaveDocumento === PLANOS_KEY && objeto(propriaDe(ids, alunoId)) && !igual(ids[alunoId], valor)) {
    const escolha = opcoes.escolhaPlano;
    if (escolha !== "manter" && escolha !== "trocar") return { aplicado: false, motivo: "conflito-plano", planoAtual: ids[alunoId], planoGuardado: valor };
    if (escolha === "manter") {
      if (guardado) return { aplicado: false, motivo: "ja-guardado" };
      restantes.set(chaveLivre(restantes, agora, nome), { motivo: "plano-do-aluno-mantido", nome, alunoId, em: agora, valor });
      return { aplicado: true, documento: { ...ids, [PENDENTES_POR_NOME]: Object.fromEntries(restantes) } };
    }
    // "trocar": o plano que o aluno tinha fica guardado, com o motivo; o guardado pelo nome segue pela migração
    restantes.set(chaveLivre(restantes, agora, String(alvo.name || alvo.id)), { motivo: "plano-do-aluno-substituido", nome: String(alvo.name || ""), alunoId, em: agora, valor: ids[alunoId] });
    delete ids[alunoId];
  }
  const entrada = { ...ids, [nome]: valor, ...(restantes.size ? { [PENDENTES_POR_NOME]: Object.fromEntries(restantes) } : {}) };
  // o mesmo caminho da migração: um índice em que este nome é só deste aluno
  const indice = { ids: indiceReal.ids, porNome: new Map([[nome, [alunoId]]]), vazio: false };
  const migrado = migrarDocumentoPorAluno(chaveDocumento, entrada, indice);
  return { aplicado: true, documento: migrado.documento };
}

/**
 * Pelo armazenamento (no app: appStorage). Lê o documento já migrado com a lista de alunos guardada, atribui e grava.
 * Devolve o resultado de atribuirPendente (sem o documento).
 */
export function atribuirPendenteGuardado(storage, chaveDocumento, chavePendente, alunoId, opcoes = {}) {
  if (!DOCUMENTOS_POR_ALUNO.includes(chaveDocumento)) return { aplicado: false, motivo: "nao-encontrado" };
  const alunos = alunosGuardados(storage);
  const bruto = lerDocumento(storage, chaveDocumento);
  if (!bruto) return { aplicado: false, motivo: "nao-encontrado" };
  const documento = migrarDocumentoPorAluno(chaveDocumento, bruto, alunos).documento;
  const resultado = atribuirPendente(chaveDocumento, documento, chavePendente, alunoId, alunos, opcoes);
  if (!resultado.aplicado) return resultado;
  storage.setItem(chaveDocumento, JSON.stringify(resultado.documento));
  return { aplicado: true };
}

/**
 * Pura. Tira o grupo de pendentesPorNome (o campo sai se ficar vazio). Com `idsReais` (Set dos ids cadastrados),
 * registros de histórico do grupo que já trazem o id de um aluno vão para esse aluno em vez de sair.
 */
export function descartarPendente(documento, chavePendente, idsReais = new Set(), chaveDocumento = "") {
  const pendentes = objeto(documento) ? propriaDe(documento, PENDENTES_POR_NOME) : undefined;
  if (!objeto(pendentes) || !temPropria(pendentes, chavePendente)) return { aplicado: false, motivo: "nao-encontrado" };
  const restantes = Object.fromEntries(Object.entries(pendentes).filter(([chave]) => chave !== chavePendente));
  const bruto = pendentes[chavePendente];
  const saida = separarRegistrosComDono(chaveDocumento, ehGuardado(chavePendente, bruto) ? bruto.valor : bruto, semPendentes(documento), idsReais, "").documento;
  return { aplicado: true, documento: Object.keys(restantes).length ? { ...saida, [PENDENTES_POR_NOME]: restantes } : saida };
}

/** Pelo armazenamento, só com a frase "descartar dados" digitada. */
export function descartarPendenteGuardado(storage, chaveDocumento, chavePendente, frase) {
  if (frase !== FRASE_DESCARTE_PENDENTE) return { aplicado: false, motivo: "frase" };
  if (!DOCUMENTOS_POR_ALUNO.includes(chaveDocumento)) return { aplicado: false, motivo: "nao-encontrado" };
  const documento = lerDocumento(storage, chaveDocumento);
  const resultado = descartarPendente(documento, chavePendente, indiceAlunos(alunosGuardados(storage)).ids, chaveDocumento);
  if (!resultado.aplicado) return resultado;
  if (chaveDocumento === HISTORICO_KEY && !registrarExclusoesHistorico(storage, idsQueSairam(documento, resultado.documento, PENDENTES_POR_NOME))) return { aplicado: false, motivo: "fila" };
  storage.setItem(chaveDocumento, JSON.stringify(resultado.documento));
  return { aplicado: true };
}
