// Dados de cada aluno guardados pelo ID dele, não pelo nome (Parte B do lote regras-ricardo-lgpd).
//
// Os documentos abaixo eram { [nome do aluno]: dados }. Renomear o aluno soltava os dados e dois alunos com o
// mesmo nome dividiam plano, frequência e histórico. Agora são { [id do aluno]: dados }.
//
// Migração (roda na leitura de cada documento e em toda gravação feita por aqui; é idempotente):
//   - chave que já é id de um aluno da lista ............ fica;
//   - chave com cara de id ("practitioner-…") ........... fica (pode ser de um aluno que ainda não chegou da nuvem);
//   - chave = nome de UM aluno ............................ vai para o id dele (se o id já tinha dados, mescla sem perder);
//   - nome de DOIS ou mais alunos, ou de nenhum ........... NÃO adivinha: a chave vai inteira, como estava, para o
//     campo `pendentesPorNome` do próprio documento (nada é apagado) e o conflito é devolvido em `conflitos`.
//   O que está em `pendentesPorNome` não é redistribuído sozinho depois (decisão humana).
// Nenhuma chave do localStorage muda de nome: muda só o formato do conteúdo. O backup continua igual.
// Sem lista de alunos válida a migração não roda (para nada virar pendente por engano).
import { propriaDe, temPropria } from "../../compartilhado/utilitarios/propriedade-propria.mjs";

export const PENDENTES_POR_NOME = "pendentesPorNome";
export const ALUNOS_KEY = "terra-alunos";
export const DOCUMENTOS_POR_ALUNO = Object.freeze([
  "terra-planos-ciclo",
  "terra-registro-frequencia",
  "terra-historico-treinos",
  "terra-exercicios-substituicoes",
  "terra-exercicios-cargas",
]);

const objeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const pareceId = (chave) => /^practitioner-/.test(chave);
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Índice dos alunos: ids conhecidos e, para cada nome exato, os ids que o usam. */
export function indiceAlunos(alunos) {
  const ids = new Set(), porNome = new Map();
  for (const item of Array.isArray(alunos) ? alunos : []) {
    if (!objeto(item) || typeof item.id !== "string" || !item.id) continue;
    ids.add(item.id);
    if (typeof item.name !== "string" || !item.name) continue;
    porNome.set(item.name, [...(porNome.get(item.name) || []), item.id]);
  }
  return { ids, porNome, vazio: ids.size === 0 };
}
const comoIndice = (alunos) => (alunos && alunos.ids instanceof Set ? alunos : indiceAlunos(alunos));

// ---------- como juntar dois valores do mesmo aluno (chave por nome + chave por id) sem perder nada ----------
const carimbo = (plano) => String((objeto(plano) && (plano.updatedAt || plano.assignedAt)) || "");
function mesclarPlanos(atual, chegando) {
  if (!objeto(atual)) return chegando;
  if (!objeto(chegando)) return atual;
  return carimbo(chegando) > carimbo(atual) ? chegando : atual;
}
/** Datas: união que respeita repetição (dois treinos no mesmo dia continuam dois). */
function mesclarDatas(atual, chegando) {
  if (!Array.isArray(atual)) return chegando;
  if (!Array.isArray(chegando)) return atual;
  const sobra = new Map();
  for (const data of atual) sobra.set(data, (sobra.get(data) || 0) + 1);
  const extras = [];
  for (const data of chegando) {
    const resto = sobra.get(data) || 0;
    if (resto > 0) sobra.set(data, resto - 1); else extras.push(data);
  }
  return extras.length ? [...atual, ...extras].sort() : atual;
}
/** Listas de registros com id (histórico, trocas): união pelo id; sem id, pelo conteúdo. */
function mesclarListaPorId(atual, chegando) {
  if (!Array.isArray(atual)) return chegando;
  if (!Array.isArray(chegando)) return atual;
  const chave = (item) => (objeto(item) && typeof item.id === "string" ? `id:${item.id}` : `json:${JSON.stringify(item)}`);
  const vistos = new Set(atual.map(chave));
  const extras = chegando.filter((item) => !vistos.has(chave(item)));
  return extras.length ? [...atual, ...extras] : atual;
}
/** Cargas: { exercício: [{load,date,recordedAt}] } — junta por exercício, sem repetir, mais nova primeiro. */
function mesclarCargas(atual, chegando) {
  if (!objeto(atual)) return chegando;
  if (!objeto(chegando)) return atual;
  const entradas = new Map(Object.entries(atual));
  let mudou = false;
  for (const [exercicio, lista] of Object.entries(chegando)) {
    const existente = entradas.get(exercicio);
    const junta = mesclarListaPorId(existente, lista);
    if (junta === existente) continue;
    mudou = true;
    entradas.set(exercicio, Array.isArray(junta) ? [...junta].sort((a, b) => String(b?.recordedAt || b?.date || "").localeCompare(String(a?.recordedAt || a?.date || ""))) : junta);
  }
  return mudou ? Object.fromEntries(entradas) : atual;
}
const MESCLAS = Object.freeze({
  "terra-planos-ciclo": mesclarPlanos,
  "terra-registro-frequencia": mesclarDatas,
  "terra-historico-treinos": mesclarListaPorId,
  "terra-exercicios-substituicoes": mesclarListaPorId,
  "terra-exercicios-cargas": mesclarCargas,
});
const mesclarPara = (chave) => propriaDe(MESCLAS, chave) || ((atual, chegando) => (atual === undefined ? chegando : atual));

/** Histórico: cada registro passa a dizer o id do aluno (o nome fica como rótulo). Registro antigo trazia o NOME no studentId. */
function ajustarRegistros(chaveDocumento, id, valor, nomeAntigo, indice) {
  if (chaveDocumento !== "terra-historico-treinos" || !Array.isArray(valor)) return valor;
  let mudou = false;
  const ajustados = valor.map((registro) => {
    if (!objeto(registro)) return registro;
    const atual = registro.studentId;
    const correto = atual === id || (typeof atual === "string" && atual !== nomeAntigo && indice.ids.has(atual));
    if (correto && (registro.studentName || !nomeAntigo)) return registro;
    mudou = true;
    return { ...registro, ...(correto ? {} : { studentId: id }), ...(!registro.studentName && nomeAntigo ? { studentName: nomeAntigo } : {}) };
  });
  return mudou ? ajustados : valor;
}

/**
 * Pura. Converte um documento { [nome|id]: dados } para { [id]: dados, pendentesPorNome?: { [nome]: dados } }.
 * Devolve { documento, mudou, movidas: [{nome,id}], conflitos: [{nome, motivo: "nome-repetido"|"sem-aluno", ids}] }.
 */
export function migrarDocumentoPorAluno(chaveDocumento, documento, alunos) {
  const indice = comoIndice(alunos);
  if (!objeto(documento) || indice.vazio) return { documento, mudou: false, movidas: [], conflitos: [] };
  const mesclar = mesclarPara(chaveDocumento);
  const saida = new Map();
  const pendentes = new Map(objeto(propriaDe(documento, PENDENTES_POR_NOME)) ? Object.entries(documento[PENDENTES_POR_NOME]) : []);
  const movidas = [], conflitos = [];
  const entradas = Object.entries(documento).filter(([chave]) => chave !== PENDENTES_POR_NOME);
  // primeiro as chaves que já são id (elas têm preferência ao mesclar)
  for (const [chave, valor] of entradas) {
    if (!indice.ids.has(chave) && !pareceId(chave)) continue;
    saida.set(chave, indice.ids.has(chave) ? ajustarRegistros(chaveDocumento, chave, valor, null, indice) : valor);
  }
  for (const [chave, valor] of entradas) {
    if (indice.ids.has(chave) || pareceId(chave)) continue;
    const ids = indice.porNome.get(chave) || [];
    if (ids.length === 1) {
      const [id] = ids;
      const ajustado = ajustarRegistros(chaveDocumento, id, valor, chave, indice);
      // Plano não se junta (um substitui o outro): se o id já tem plano, ele vence e o que veio pelo nome
      // (ex.: plano padrão gravado por uma aba com a versão antiga do site) fica de lado em pendentesPorNome.
      if (chaveDocumento === "terra-planos-ciclo" && saida.has(id) && objeto(saida.get(id))) {
        if (!igual(saida.get(id), ajustado)) {
          pendentes.set(chave, pendentes.has(chave) ? mesclar(pendentes.get(chave), valor) : valor);
          conflitos.push({ nome: chave, motivo: "id-ja-tem-plano", ids: [id] });
        }
        continue;
      }
      saida.set(id, saida.has(id) ? mesclar(saida.get(id), ajustado) : ajustado);
      movidas.push({ nome: chave, id });
      continue;
    }
    pendentes.set(chave, pendentes.has(chave) ? mesclar(pendentes.get(chave), valor) : valor);
    conflitos.push({ nome: chave, motivo: ids.length ? "nome-repetido" : "sem-aluno", ids: [...ids] });
  }
  const resultado = Object.fromEntries(saida);
  if (pendentes.size) resultado[PENDENTES_POR_NOME] = Object.fromEntries(pendentes);
  return { documento: resultado, mudou: !igual(resultado, documento), movidas, conflitos };
}

/** O documento sem o campo pendentesPorNome (é o que o app usa). */
export function semPendentes(documento) {
  if (!objeto(documento)) return documento;
  return Object.fromEntries(Object.entries(documento).filter(([chave]) => chave !== PENDENTES_POR_NOME));
}

function lerJson(storage, chave) {
  const raw = storage.getItem(chave);
  if (raw === null) return { raw, valor: undefined };
  try { return { raw, valor: JSON.parse(raw) }; } catch { return { raw, valor: undefined, invalido: true }; }
}

/** Alunos guardados (terra-alunos). Lista inválida ou ausente -> []: aí a migração não roda. */
export function alunosGuardados(storage) {
  const { valor } = lerJson(storage, ALUNOS_KEY);
  return Array.isArray(valor) ? valor.filter((item) => objeto(item) && typeof item.id === "string" && item.id) : [];
}

/** O que já está guardado em pendentesPorNome neste documento. */
export function pendentesGuardados(storage, chaveDocumento) {
  const { valor } = lerJson(storage, chaveDocumento);
  const pendentes = objeto(valor) ? propriaDe(valor, PENDENTES_POR_NOME) : undefined;
  return objeto(pendentes) ? pendentes : {};
}

/**
 * Lê um documento por aluno do storage (no app: appStorage), migra e, se mudou, grava de volta pelo MESMO storage
 * (no app isso avisa a nuvem e o documento migrado sobe pelo caminho normal). Devolve { mapa, conflitos, gravou }.
 * mapa = null quando o documento não existe ou não é um objeto JSON.
 */
export function lerDocumentoPorAluno(storage, chaveDocumento, { alunos } = {}) {
  const { valor } = lerJson(storage, chaveDocumento);
  if (!objeto(valor)) return { mapa: null, conflitos: [], gravou: false };
  const lista = alunos ?? alunosGuardados(storage);
  const migrado = migrarDocumentoPorAluno(chaveDocumento, valor, lista);
  if (migrado.mudou) storage.setItem(chaveDocumento, JSON.stringify(migrado.documento));
  return { mapa: semPendentes(migrado.documento), conflitos: migrado.conflitos, gravou: migrado.mudou };
}

/**
 * Histórico guardado (terra-historico-treinos), como o app lê na abertura. Objeto: migra pelo id (lerDocumentoPorAluno).
 * LISTA (formato que versões antigas aceitavam): devolve a lista como está; normalizeHistoricoTreinos agrupa e a
 * gravação seguinte migra. Ausente ou JSON inválido: valor null (aí o app usa a demonstração, como antes).
 */
export function lerHistoricoGuardado(storage) {
  const { valor } = lerJson(storage, "terra-historico-treinos");
  if (Array.isArray(valor)) return { valor, conflitos: [] };
  const lido = lerDocumentoPorAluno(storage, "terra-historico-treinos");
  return { valor: lido.mapa, conflitos: lido.conflitos };
}

/**
 * Grava um mapa { [id]: dados } preservando o que já está em pendentesPorNome. O mapa também passa pela
 * migração (uma chave por nome que tenha entrado por algum caminho antigo é resolvida aqui). Devolve { mapa, conflitos }.
 */
export function gravarDocumentoPorAluno(storage, chaveDocumento, mapa, { alunos } = {}) {
  const guardados = pendentesGuardados(storage, chaveDocumento);
  const base = objeto(mapa) ? semPendentes(mapa) : {};
  const entrada = Object.keys(guardados).length ? { ...base, [PENDENTES_POR_NOME]: guardados } : base;
  const lista = alunos ?? alunosGuardados(storage);
  const migrado = migrarDocumentoPorAluno(chaveDocumento, entrada, lista);
  storage.setItem(chaveDocumento, JSON.stringify(migrado.documento));
  return { mapa: semPendentes(migrado.documento), conflitos: migrado.conflitos };
}

/** Texto do JSON de um mapa por aluno, já com os pendentes guardados (para quem grava várias chaves em sequência). */
export function textoDocumentoPorAluno(storage, chaveDocumento, mapa) {
  const guardados = pendentesGuardados(storage, chaveDocumento);
  const base = objeto(mapa) ? semPendentes(mapa) : {};
  return JSON.stringify(Object.keys(guardados).length ? { ...base, [PENDENTES_POR_NOME]: guardados } : base);
}

/**
 * Id do aluno de um registro do histórico, sem adivinhar: studentId que é id conhecido; senão a chave do grupo,
 * se for id conhecido; senão o studentId, quando ele não é um NOME (registro antigo guardava o nome ali);
 * senão o nome (studentId antigo, studentName ou a chave) quando UM só aluno tem esse nome.
 * Nome repetido ou desconhecido -> null.
 */
export function resolverAlunoIdRegistro(chaveGrupo, registro, alunos) {
  const indice = comoIndice(alunos);
  const studentId = objeto(registro) && typeof registro.studentId === "string" ? registro.studentId : "";
  const studentName = objeto(registro) && typeof registro.studentName === "string" ? registro.studentName : "";
  if (studentId && indice.ids.has(studentId)) return studentId;
  if (typeof chaveGrupo === "string" && indice.ids.has(chaveGrupo)) return chaveGrupo;
  const studentIdEhNome = studentId === studentName || indice.porNome.has(studentId);
  if (studentId && (pareceId(studentId) || !studentIdEhNome)) return studentId;
  if (typeof chaveGrupo === "string" && pareceId(chaveGrupo)) return chaveGrupo;
  for (const nome of [studentId, studentName, chaveGrupo]) {
    if (typeof nome !== "string" || !nome) continue;
    const ids = indice.porNome.get(nome) || [];
    if (ids.length === 1) return ids[0];
    if (ids.length > 1) return null;
  }
  return null;
}

/** Cadastro: já existe OUTRO aluno com este nome? (só para o aviso; não bloqueia) */
export function alunoComMesmoNome(perfis, nome, editandoId = "") {
  const alvo = String(nome || "").trim().replace(/\s+/g, " ").normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
  if (!alvo) return false;
  return (Array.isArray(perfis) ? perfis : []).some((perfil) => objeto(perfil) && perfil.id !== editandoId
    && String(perfil.name || "").trim().replace(/\s+/g, " ").normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR") === alvo);
}

/** Valor de um aluno num mapa por id (chave vinda de fora: só propriedade própria). */
export function dadosDoAluno(mapa, id) {
  return temPropria(mapa, id) && id !== PENDENTES_POR_NOME ? mapa[id] : undefined;
}
