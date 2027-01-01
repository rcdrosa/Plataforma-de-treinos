// RPG TERRA — sincronização entre o cache local (localStorage/IndexedDB) e o Supabase.
//
// Ideia central: o app continua lendo e gravando o localStorage na hora (cache síncrono).
// Este motor guarda, para cada documento, a VERSÃO e a "impressão digital" (hash) do último
// valor que ele sabe estar igual na nuvem (a "base"). Com isso ele distingue sozinho:
//   - mudou só aqui  -> envia (UPDATE ... WHERE version = base; a nuvem recusa se outra pessoa salvou antes)
//   - mudou só lá    -> baixa e grava no cache
//   - mudou nos dois -> CONFLITO: não sobrescreve a nuvem; guarda o valor local numa fila persistida
// O histórico de treinos é tratado registro a registro (uma linha por treino na tabela própria).
//
// Regras de dado (inegociáveis):
//   * nada do localStorage é apagado por este motor, exceto aplicar na máquina uma mudança
//     que veio da nuvem; e mesmo isso só depois de o valor local estar guardado em
//     terra-local-antes-da-nuvem-v1 (primeiro contato) ou na fila de conflitos;
//   * nada é apagado na nuvem: remover um registro de histórico vira deleted_at (soft delete);
//     remover uma chave do localStorage não apaga o documento da nuvem;
//   * A1 (M-20261230-02): só vira deleted_at o registro que está na lista de exclusões EXPLÍCITAS (exclusoes-historico.mjs,
//     dentro da fila). Registro que só sumiu deste computador volta da nuvem ("registro restaurado da nuvem");
//   * nuvem vazia + dados locais -> não envia nada sozinho: espera o envio inicial confirmado (etapa 4).
import { BACKUP_INCLUDED_KEYS } from "../backup/contrato-backup.mjs";
import { civilDate, HISTORICO_KEY, toJsonbValue } from "./importacao-nuvem.mjs";
import { PENDENTES_POR_NOME, resolverAlunoIdRegistro } from "../alunos/chave-aluno.mjs";
import { exigeVersaoMaior, VERSAO_DADOS_APP, VERSAO_MINIMA_KEY } from "../../compartilhado/armazenamento/versao-minima.mjs";
import { EPOCA_BASE_KEY, EPOCA_VISTA_KEY, avisoBaseZerada, chaveDescartado, lerEpoca, temTreinoDepoisDoZerar } from "./epoca-base.mjs";
import { CAMPO_EXCLUSOES, lerExclusoesHistorico, registrarExclusoesHistorico, retirarExclusoesHistorico } from "./exclusoes-historico.mjs";
import { juntarDocumento, temRegraDeJuncao } from "./juncao-documentos.mjs";

export { HISTORICO_KEY };
export const SYNC_QUEUE_KEY = "terra-nuvem-fila-v1";
export const SYNC_BASE_KEY = "terra-nuvem-base-v1";
/**
 * Item 1 (M-20261231-01): o TEXTO do último valor de cada documento juntável que este navegador sabe estar igual à nuvem
 * (a base só guarda versão e hash). Sem ele não dá para comparar base, local e nuvem; só vale quando o hash confere com a
 * base. Técnica, só deste navegador ("exclude"); ausente = comportamento de antes (o valor daqui vai inteiro para a fila).
 */
export const SYNC_BASE_VALORES_KEY = "terra-nuvem-base-valores-v1";
/** Aviso da barra quando a fila de conflitos tem itens (tela em Segurança dos dados). */
// Item 1: teto da cópia da base (caracteres). O navegador tem ~5 MB; a cópia não pode tomar o espaço que o app precisa
// para gravar os dados. Documento que não cabe fica sem base: um conflito nele vai inteiro para a fila, como antes.
export const LIMITE_BASE_VALORES = 1_000_000;
export const AVISO_ALTERACOES_GUARDADAS = "Há alterações guardadas neste computador. Veja em Segurança dos dados.";
export const LOCAL_BEFORE_CLOUD_KEY = "terra-local-antes-da-nuvem-v1";
export const ESPECIAL_DEFINITIONS_KEY = "special-achievements/definitions";
export const CONCESSOES_ESPECIAIS_KEY = "special-achievements/grants";
export const ESPECIAL_SYNC_KEY = "special-achievements";
/**
 * Documentos sincronizados: os dados do usuário que o backup já inclui (menos o histórico, que tem tabela) e,
 * fora do backup, a versão mínima do site (F2: versao-minima.mjs). Versões antigas do app ignoram documentos que
 * não estão na lista delas, então o documento novo não as atrapalha.
 */
export const SYNCED_DOCUMENT_KEYS = Object.freeze([...BACKUP_INCLUDED_KEYS.filter((key) => key !== HISTORICO_KEY), VERSAO_MINIMA_KEY, EPOCA_BASE_KEY]);
const SYNCED_SET = new Set([...SYNCED_DOCUMENT_KEYS, HISTORICO_KEY]);
/**
 * Documentos que o app só LÊ da nuvem e NUNCA grava nem envia (quem os grava é o administrador do sistema, pelo conector):
 * o marcador da época da base (terra-base-zerada-v1). Eles também não são dado de ninguém: não contam como "dados locais".
 */
const SOMENTE_LEITURA = new Set([EPOCA_BASE_KEY]);
const NAO_E_DADO = new Set([VERSAO_MINIMA_KEY, EPOCA_BASE_KEY]);
export const isSyncedKey = (key) => SYNCED_SET.has(key);
const HISTORICO_BATCH = 200;
/** C17: aviso da carga que traz a nuvem por cima de uma restauração respondida com "Não". */
export const AVISO_NUVEM_VENCE = "A cópia restaurada não foi enviada para a nuvem: este computador voltou a mostrar os dados da nuvem. A versão restaurada ficou guardada neste navegador.";

// ---------- utilitários puros ----------
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** JSON com chaves ordenadas (o jsonb do Postgres reordena chaves; o hash não pode depender disso). */
export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (isObject(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

function cyrb53(text, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
export const valueHash = (value) => `j${cyrb53(stableStringify(value))}`;
/** Hash do texto guardado no localStorage: JSON compara pelo conteúdo; texto puro, pelo texto exato. */
export function documentHash(raw) {
  if (raw === null || raw === undefined) return null;
  const parsed = toJsonbValue(raw);
  return parsed.raw ? `r${cyrb53(String(raw))}` : valueHash(parsed.value);
}
/** Valor jsonb da nuvem -> texto do localStorage ({"__raw": texto} volta ao texto exato). */
export function rawFromCloudValue(value) {
  if (isObject(value) && Object.keys(value).length === 1 && typeof value.__raw === "string") return value.__raw;
  return JSON.stringify(value);
}

/**
 * Mesmo mapeamento do envio de backup (src/funcionalidades/nuvem/importacao-nuvem.mjs). Null se o registro não tem id/data válidos.
 * `group` é a chave do documento (id do aluno; em dado antigo, o nome). practitioner_id = id do aluno resolvido sem adivinhar
 * (nome repetido ou desconhecido -> null); practitioner_name é só o rótulo.
 */
export function historicoRow(group, entry, alunos) {
  const date = civilDate(entry || {});
  if (!entry?.id || !date || !entry.completedAt || Number.isNaN(Date.parse(entry.completedAt))) return null;
  const studentName = String(entry.studentName || group);
  return {
    id: String(entry.id),
    practitioner_id: resolverAlunoIdRegistro(group, entry, alunos),
    practitioner_name: studentName,
    workout_id: String(entry.workoutId ?? ""),
    workout_name: String(entry.workoutName ?? ""),
    letter: String(entry.letter ?? ""),
    completed_date: date,
    completed_at: new Date(entry.completedAt).toISOString(),
    entry,
    deleted_at: null,
  };
}
function parseHistorico(raw) {
  if (raw === null) return null;
  try { const value = JSON.parse(raw); return isObject(value) ? value : null; } catch { return null; }
}
/** Grupos do histórico: { [id]: registros[] } e também os que ficaram em pendentesPorNome (eles continuam na nuvem). */
function historicoGroups(history) {
  const groups = [];
  for (const [name, entries] of Object.entries(history || {})) {
    if (name === PENDENTES_POR_NOME) continue;
    if (Array.isArray(entries)) groups.push({ name, entries, pending: false });
  }
  const pendentes = isObject(history) && Object.hasOwn(history, PENDENTES_POR_NOME) ? history[PENDENTES_POR_NOME] : null;
  if (isObject(pendentes)) for (const [name, entries] of Object.entries(pendentes)) if (Array.isArray(entries)) groups.push({ name, entries, pending: true });
  return groups;
}
function historicoIndex(history) {
  const byId = new Map();
  for (const { name, entries } of historicoGroups(history)) {
    for (const entry of entries) if (entry && typeof entry.id === "string" && !byId.has(entry.id)) byId.set(entry.id, { name, entry, hash: valueHash(entry) });
  }
  return byId;
}
const completedTime = (entry) => { const time = Date.parse(entry?.completedAt); return Number.isNaN(time) ? 0 : time; };

function readJson(storage, key, fallback) {
  try { const raw = storage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
function writeJson(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
const emptyBase = () => ({ v: 1, docs: {}, history: {}, historySince: null, special: null, specialImages: {}, initialUploadDone: false });
const emptyQueue = () => ({ v: 1, pending: [], conflicts: [] });

export function isNetworkFailure(error) {
  if (!error) return false;
  if (error.offline === true || error.status === 0) return true;
  return /failed to fetch|fetch failed|networkerror|network request failed|load failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|offline/i.test(`${error.name || ""} ${error.message || ""}`);
}

/** Sessão expirada (401/JWT), login sem acesso (403/42501/RLS): a nuvem recusa até entrar de novo. */
export function isAuthFailure(error) {
  if (!error) return false;
  if (error.status === 401 || error.status === 403) return true;
  if (["42501", "PGRST301", "PGRST302", "PGRST303"].includes(error.code)) return true;
  return /jwt expired|invalid jwt|jwt (?:is )?(?:invalid|malformed)|not authenticated|permission denied|row-level security/i.test(error.message || "");
}
const failureState = (error) => (isNetworkFailure(error) ? "offline" : isAuthFailure(error) ? "auth" : "error");

export const SYNC_MESSAGES = Object.freeze({
  offline: "Sem internet: as alterações ficam guardadas neste computador e serão enviadas quando a conexão voltar.",
  auth: "A sessão da nuvem expirou ou este login perdeu o acesso. As alterações deste computador continuam guardadas aqui. Recarregue a página e entre de novo com o login da equipe.",
  error: "Não foi possível falar com a nuvem agora. Os dados deste computador continuam salvos aqui; uma nova tentativa é feita sozinha.",
  "initial-upload": "A nuvem ainda está vazia e nada deste computador foi enviado. Para começar, use “Enviar os dados deste computador para a nuvem” em Segurança dos Dados.",
  conflict: "Outra pessoa alterou isto. Recarregue para ver a versão mais nova.",
});
/** Texto do aviso do topo; vazio quando está tudo sincronizado e não há recado. */
export function syncStatusMessage(status) {
  if (!status) return "";
  if (status.state === "offline" || status.state === "auth" || status.state === "error" || status.state === "initial-upload") return SYNC_MESSAGES[status.state];
  if (status.state === "conflict") return status.notices?.find((text) => /Outra pessoa|conquistas especiais/.test(text)) || SYNC_MESSAGES.conflict;
  // o aviso das alterações guardadas só vale enquanto há itens (a tela pode ter usado ou descartado todos)
  const avisos = (status.notices || []).filter((text) => text !== AVISO_ALTERACOES_GUARDADAS || status.savedConflicts > 0);
  const ultimo = avisos[avisos.length - 1] || "";
  if (ultimo) return ultimo;
  return status.savedConflicts > 0 ? AVISO_ALTERACOES_GUARDADAS : "";
}

/**
 * Cria o motor. `storage` é o localStorage CRU (o motor grava nele sem passar pela fachada, para não gerar eco).
 * `remote` é o adaptador da nuvem (supabase-js no app; um falso nos testes). `special` é opcional (IndexedDB).
 */
export function createCloudSync({ storage, remote, special: especial = null, notify = () => {}, onChange = () => {}, debounceMs = 800, timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) }, log = () => {}, versaoApp = VERSAO_DADOS_APP }) {
  // F2: a nuvem exige uma versão do site maior que esta. Daí em diante o motor não envia nem recebe nada
  // (estado "outdated"); só recarregar a página (com a versão nova) volta ao normal.
  let desatualizado = false;
  const exigeMaior = (doc) => Boolean(doc) && exigeVersaoMaior(rawFromCloudValue(doc.value), versaoApp);
  let base = { ...emptyBase(), ...readJson(storage, SYNC_BASE_KEY, {}) };
  let queue = { ...emptyQueue(), ...readJson(storage, SYNC_QUEUE_KEY, {}) };
  // Item 2 (M-20261231-01): outras abas deste navegador gravam a mesma fila. Esta aba nunca regrava a cópia que leu ao abrir:
  // a cada gravação relê a fila guardada e aplica só o que ESTA aba mudou desde a última gravação (chaves que entraram ou
  // saíram da fila de envio, conflitos novos, limpeza pedida). Pendências e conflitos das outras abas ficam.
  const pendTocadas = new Set();
  let conflitosNovos = [], limparPendentes = false, limparConflitos = false;
  class FilaDeEnvio extends Set {
    add(key) { pendTocadas.add(key); return super.add(key); }
    delete(key) { pendTocadas.add(key); return super.delete(key); }
    clear() { limparPendentes = true; pendTocadas.clear(); return super.clear(); }
  }
  const pending = new FilaDeEnvio(queue.pending.filter((key) => (isSyncedKey(key) && !SOMENTE_LEITURA.has(key)) || key === ESPECIAL_SYNC_KEY));
  pendTocadas.clear();
  const sessionConflicts = new Set();
  // Item 1: chaves em que a junção NÃO levou à nuvem tudo o que era daqui (parte mudada nos dois lados, que foi para a
  // fila, ou reserva de número de remoção que outro computador fez antes): o próximo confirmarEnvio dessa chave
  // responde "conflito", como antes da junção. Quem confirma (a exclusão de vez) não pode dizer que terminou.
  const recusadasNaJuncao = new Set();
  let state = "idle"; // idle | synced | pending | offline | auth | conflict | initial-upload | error
  let flushing = null, rerun = false, timer = null, applyingRemote = false;
  // Só envia depois de uma hidratação completa: sem ela o motor não sabe se a nuvem está vazia
  // (envio inicial confirmado) nem guardou a cópia local do primeiro contato.
  let hydrated = false, hydrating = null;
  // Quantas vezes cada chave foi marcada: uma gravação feita DURANTE o envio daquela chave
  // não pode ser tirada da fila junto com o envio que já estava a caminho.
  const marks = new Map();
  const mark = (key) => marks.set(key, (marks.get(key) || 0) + 1);
  const notices = [];
  // C17: durante uma restauração de cópia de segurança (e enquanto a pergunta "Substituir também os dados da
  // nuvem?" está na tela) o motor não envia nem recebe nada. base.nuvemVence (guardado) faz a próxima carga
  // trazer a nuvem por cima do que está aqui (o valor daqui vai para a fila de conflitos): é o "Não", e também
  // o que vale se a aba fechar sem resposta. Só o "Sim" (enviarDadosRestaurados) tira a marca e envia.
  let pausado = false, envioLiberado = false;

  // A base também é UMA por navegador (como a fila), e cada aba tem a sua cópia na memória. Antes de usar e antes de
  // gravar, junta com a base guardada: em cada documento vale a versão MAIOR (a versão da nuvem só sobe), salvo o que
  // esta aba tirou de propósito (esquecerBase). Sem isso, a aba do administrador apagava a versão que a aba do aluno
  // acabou de enviar, e a aba do aluno guardava o documento inteiro como conflito (o que estava na tela sumia).
  // Na troca de época (base zerada na nuvem) a base é trocada inteira: a cópia velha guardada não volta (baseTrocada).
  const baseApagadas = new Set();
  let baseTrocada = false;
  function esquecerBase(key) { delete base.docs[key]; baseApagadas.add(key); }
  // A fila também: o que outra aba deixou pendente (fechou antes de enviar, ou está escondida com o relógio atrasado)
  // entra na rodada desta aba. Enviar duas vezes o mesmo conteúdo não muda nada (a nuvem já tem: segue).
  function adotarPendentesDeOutrasAbas() {
    const guardada = readJson(storage, SYNC_QUEUE_KEY, null);
    if (!isObject(guardada) || !Array.isArray(guardada.pending)) return;
    for (const key of guardada.pending) {
      if (typeof key !== "string" || pending.has(key) || sessionConflicts.has(key)) continue;
      if ((isSyncedKey(key) && !SOMENTE_LEITURA.has(key)) || key === ESPECIAL_SYNC_KEY) pending.add(key);
    }
  }
  // Ensaio de 01/01/2027: a marca «conferir a frequência desta aluna pelo histórico» também é do navegador, não da aba. Vale a
  // lista GUARDADA, mais o que esta aba marcou, menos o que ela acabou de conferir. Antes só ia a cópia da aba: o painel do
  // administrador gravava a base sem a marca, a aba da aluna fechava e a frequência perdia um treino.
  // `marcasDaCarga`: marcadas desde que a leitura completa começou; gravar a base no meio não as esquece.
  const marcasNovas = new Set(), marcasConferidas = new Set(), marcasDaCarga = new Set();
  const textos = (v) => (Array.isArray(v) ? v.filter((id) => typeof id === "string" && id) : []);
  function juntarMarcasDeFrequencia(guardada) {
    const marcas = [...new Set([...textos(guardada?.conferirFrequencia), ...marcasNovas])].filter((id) => !marcasConferidas.has(id));
    if (marcas.length) base.conferirFrequencia = marcas; else delete base.conferirFrequencia;
  }
  function juntarBaseGuardada() {
    if (baseTrocada) return;
    const guardada = readJson(storage, SYNC_BASE_KEY, null);
    juntarMarcasDeFrequencia(guardada);
    if (!isObject(guardada) || !isObject(guardada.docs)) return;
    for (const [key, outro] of Object.entries(guardada.docs)) {
      if (key === "__proto__" || baseApagadas.has(key) || !isObject(outro) || typeof outro.version !== "number" || typeof outro.hash !== "string") continue;
      const meu = Object.hasOwn(base.docs, key) ? base.docs[key] : null;
      if (!isObject(meu) || typeof meu.version !== "number" || outro.version > meu.version) base.docs[key] = outro;
    }
  }
  const saveBase = () => {
    juntarBaseGuardada();
    const ok = writeJson(storage, SYNC_BASE_KEY, base);
    if (ok) { baseApagadas.clear(); baseTrocada = false; marcasNovas.clear(); marcasConferidas.clear(); }
    return ok;
  };
  // Ensaio de 01/01/2027: entre pedir um documento à nuvem e receber a resposta, outra aba deste navegador pode ter aplicado
  // (ou enviado) uma versão mais nova. Quem decide relê a base guardada NA HORA, e quem muda um documento grava a base dele
  // no mesmo instante: documento, texto da base e versão nunca ficam desencontrados entre as abas.
  const versaoDaBase = (key) => (Object.hasOwn(base.docs, key) && typeof base.docs[key]?.version === "number" ? base.docs[key].version : 0);
  /** Relê a base guardada; true se outra aba passou à frente da versão `antes` e a resposta `doc` ficou velha. */
  function respostaVelha(key, doc, antes) {
    juntarBaseGuardada();
    const agora = versaoDaBase(key);
    return agora > antes && (doc?.version ?? 0) < agora;
  }
  // Receber ou juntar são três gravações seguidas, sempre nesta ordem: documento, texto da base, versão. Outra aba (outro
  // processo) pode ler no meio. Texto da base igual ao que a nuvem acabou de mandar, com a versão ainda velha: a outra aba já
  // pôs esta versão no documento e só falta a última gravação. Adota a versão; o que houver a mais aqui segue como mudança daqui.
  // O texto guardado leva o número da versão dele: um texto VELHO pode ser igual ao da nuvem (alguém desfez a mudança), e adotar
  // por ele faria o que foi excluído no outro computador voltar.
  // Versão igual e mesmo texto: a outra aba já terminou; o texto da base é este que chegou (repõe, se ele se perdeu).
  function adotarDeOutraAba(key, doc) {
    if (!doc || !temRegraDeJuncao(key) || !versaoDaBase(key) || doc.version < versaoDaBase(key)) return false;
    const raw = rawFromCloudValue(doc.value), hash = documentHash(raw);
    if (doc.version === versaoDaBase(key)) { if (hash !== base.docs[key].hash) return false; lembrarBase(key, raw); return true; }
    const valores = lerValores();
    if (versaoDoTexto(valores, key) !== doc.version || documentHash(valores.docs[key]) !== hash) return false;
    base.docs[key] = { version: doc.version, hash };
    saveBase();
    return true;
  }
  /** Este documento (texto `raw`) é o da nuvem na versão `version`. Não volta atrás se outra aba já levou uma mais nova. */
  function fixarBase(key, version, raw, antes) {
    if (respostaVelha(key, { version }, antes)) return;
    base.docs[key] = { version, hash: documentHash(raw) };
    lembrarBase(key, raw);
    saveBase();
  }
  // A1: a lista de exclusões explícitas é gravada por quem exclui (app, outra aba) direto na fila guardada; o motor
  // nunca a guarda na memória: a cada gravação da fila ela é relida e mantida como está.
  const mesmoConflito = (a, b) => a.key === b.key && (a.id ?? null) === (b.id ?? null) && a.localValue === b.localValue;
  const saveQueue = () => {
    // Item 2: relê a fila guardada AGORA (outra aba pode ter gravado) e junta; nunca regrava a cópia velha desta aba.
    // Fila guardada ilegível: vale a desta aba (como antes, ela é trocada aqui).
    const guardada = readJson(storage, SYNC_QUEUE_KEY, null);
    const atual = isObject(guardada) ? guardada : null;
    const pendentes = new Set(limparPendentes ? [] : Array.isArray(atual?.pending) ? atual.pending.filter((k) => typeof k === "string") : []);
    if (!atual) for (const key of pending) pendentes.add(key);
    for (const key of pendTocadas) { if (pending.has(key)) pendentes.add(key); else pendentes.delete(key); }
    for (const key of pending) if (limparPendentes) pendentes.add(key);
    const conflitos = limparConflitos ? [] : Array.isArray(atual?.conflicts) ? atual.conflicts.filter(isObject) : atual ? [] : [...queue.conflicts];
    for (const c of conflitosNovos) if (!conflitos.some((x) => mesmoConflito(x, c))) conflitos.push(c);
    const proxima = { ...emptyQueue(), ...(atual || {}), pending: [...pendentes], conflicts: conflitos };
    const exclusoes = [...lerExclusoesHistorico(storage)];
    if (exclusoes.length) proxima[CAMPO_EXCLUSOES] = exclusoes; else delete proxima[CAMPO_EXCLUSOES];
    const ok = writeJson(storage, SYNC_QUEUE_KEY, proxima);
    if (ok) { queue = proxima; pendTocadas.clear(); conflitosNovos = []; limparPendentes = false; limparConflitos = false; }
    return ok;
  };
  // Item 1: o texto da base de cada documento juntável (só vale quando o hash confere com base.docs). Lido e gravado na
  // hora (outra aba pode ter mudado). O navegador não tem trava entre abas: duas gravações no mesmo instante e a última leva o
  // texto velho dos outros documentos. Por isso a aba também lembra os textos que ELA viu; só valem quando o hash confere.
  const textosVistos = new Map();
  const lerValores = () => { const v = readJson(storage, SYNC_BASE_VALORES_KEY, null); return isObject(v) && isObject(v.docs) ? v : { v: 1, docs: {} }; };
  /** A versão do texto guardado deste documento; null se não há texto ou se ele foi guardado sem a versão. */
  const versaoDoTexto = (valores, key) => (Object.hasOwn(valores.docs, key) && isObject(valores.versoes) && Object.hasOwn(valores.versoes, key) ? valores.versoes[key] : null);
  /** Guarda o texto da base; quem chama já pôs a versão em base.docs[key]. */
  function lembrarBase(key, raw) {
    if (!temRegraDeJuncao(key) || typeof raw !== "string") return;
    textosVistos.set(key, raw);
    const valores = lerValores();
    const version = versaoDaBase(key);
    if (Object.hasOwn(valores.docs, key) && valores.docs[key] === raw && versaoDoTexto(valores, key) === version) return;
    valores.docs[key] = raw;
    valores.versoes = { ...(isObject(valores.versoes) ? valores.versoes : {}), [key]: version };
    if (JSON.stringify(valores).length > LIMITE_BASE_VALORES) {
      // não cabe no teto: este documento fica sem base (a junção dele volta ao jeito antigo); os outros continuam
      delete valores.docs[key];
      delete valores.versoes[key];
      log(`base de ${key} passa do teto da cópia: um conflito nele vai inteiro para a fila, como antes`);
    }
    if (!writeJson(storage, SYNC_BASE_VALORES_KEY, valores)) log(`base de ${key} não coube no navegador: um conflito nele vai inteiro para a fila, como antes`);
  }
  /** Repõe os textos da base que esta aba viu, ainda valem (o hash confere) e outra aba levou embora ao gravar por cima. */
  function reporTextosDaBase() {
    const valores = lerValores();
    for (const [key, raw] of textosVistos) if (valores.docs[key] !== raw && base.docs[key]?.hash === documentHash(raw)) lembrarBase(key, raw);
  }
  function textoDaBaseGuardado(key) {
    const known = base.docs[key], valores = lerValores();
    const raw = Object.hasOwn(valores.docs, key) ? valores.docs[key] : null;
    return known && typeof raw === "string" && documentHash(raw) === known.hash ? raw : null;
  }
  function valorDaBase(key) {
    const guardado = textoDaBaseGuardado(key), visto = textosVistos.get(key);
    if (guardado !== null) return guardado;
    return base.docs[key] && visto !== undefined && documentHash(visto) === base.docs[key].hash ? visto : null;
  }
  // A1: registros que sumiram daqui sem exclusão explícita e foram trazidos de volta da nuvem nesta aba
  const restaurados = new Set();
  function restaurado(id) {
    restaurados.add(id);
    log(`registro restaurado da nuvem: ${id}`);
  }
  function status() {
    // avisoZerado: aparece até o botão "Entendi" (reconhecerZerado); guardado na base, então volta se a página recarregar antes
    const aviso = base.avisoZerado && base.avisoZerado.visto !== true ? { epoca: base.avisoZerado.epoca, zeradoEm: base.avisoZerado.zeradoEm, texto: avisoBaseZerada(base.avisoZerado.zeradoEm) } : null;
    // conflitos guardados lidos na hora: a tela «Alterações guardadas» tira itens da fila sem passar por este motor
    const guardada = readJson(storage, SYNC_QUEUE_KEY, null);
    const savedConflicts = Array.isArray(guardada?.conflicts) ? guardada.conflicts.length : queue.conflicts.length;
    return { state, pending: pending.size, conflicts: [...sessionConflicts], savedConflicts, notices: [...notices], avisoZerado: aviso, restaurados: restaurados.size };
  }
  function setState(next) {
    if (next === "synced" || next === "pending") next = sessionConflicts.size ? "conflict" : pending.size ? "pending" : "synced";
    state = next;
    onChange(status());
  }
  function addNotice(text) { if (!notices.includes(text)) notices.push(text); }

  /** Guarda o valor local antes de trocá-lo pelo da nuvem. Sem conseguir guardar, NÃO troca. */
  function archiveConflict(key, localValue, baseVersion, remoteVersion) {
    const entry = { key, localValue, baseVersion, remoteVersion, at: new Date().toISOString() };
    queue.conflicts = [...queue.conflicts.filter((item) => !mesmoConflito(item, entry)), entry];
    conflitosNovos = [...conflitosNovos.filter((item) => !mesmoConflito(item, entry)), entry];
    sessionConflicts.add(key);
    return saveQueue();
  }
  /** Item 1: guarda as unidades em conflito verdadeiro (um aluno, um item) de uma junção. Sem conseguir guardar: false. */
  function guardarUnidades(key, conflitos, baseVersion, remoteVersion) {
    if (!conflitos.length) return true;
    const at = new Date().toISOString();
    for (const c of conflitos) {
      const entry = { key, id: c.unidade, localValue: c.local === undefined ? null : JSON.stringify(c.local), ...(c.local === undefined ? { removido: true } : {}), temBase: true, baseUnidade: c.base === undefined ? null : JSON.stringify(c.base), baseVersion, remoteVersion, at };
      queue.conflicts = [...queue.conflicts.filter((item) => !mesmoConflito(item, entry)), entry];
      conflitosNovos = [...conflitosNovos.filter((item) => !mesmoConflito(item, entry)), entry];
    }
    return saveQueue();
  }
  /**
   * Item 1: mudou aqui e na nuvem desde a base. Junta (base × local × nuvem); o resultado vai para este navegador e, se
   * tem algo daqui, sobe como uma versão nova. O que os dois mudaram na mesma unidade vai antes para a fila (a nuvem fica
   * naquela unidade). Devolve { feito: false } quando não dá para juntar (sem regra, sem o texto da base, formato
   * estranho): quem chamou segue como antes. { feito: true, enviar } quando juntou.
   */
  function juntarComNuvem(key, local, doc) {
    // sem o texto da base: só junta se esta aba viu a nuvem SEM o documento (os dois lados o criaram; base vazia)
    const baseRaw = valorDaBase(key);
    const semNuvem = !base.docs[key] && isObject(base.semNuvem) && base.semNuvem[key] === true;
    if (baseRaw === null && !semNuvem) return { feito: false };
    const nuvemRaw = rawFromCloudValue(doc.value);
    const juncao = juntarDocumento(key, baseRaw, local, nuvemRaw);
    if (!juncao) return { feito: false };
    if (!guardarUnidades(key, juncao.conflitos, base.docs[key]?.version ?? null, doc.version)) {
      addNotice("Não foi possível guardar uma cópia local; a versão deste computador foi mantida.");
      sessionConflicts.add(key);
      return { feito: true, enviar: false };
    }
    base.docs[key] = { version: doc.version, hash: documentHash(nuvemRaw) };
    if (isObject(base.semNuvem)) delete base.semNuvem[key];
    // o documento vem ANTES do texto da base (ver adotarDeOutraAba)
    if (juncao.raw !== local) {
      applyingRemote = true;
      try { storage.setItem(key, juncao.raw); } finally { applyingRemote = false; }
    }
    lembrarBase(key, nuvemRaw);
    for (const id of juncao.aConferir ?? []) { marcasNovas.add(id); marcasDaCarga.add(id); marcasConferidas.delete(id); }
    saveBase(); // grava a versão e a marca da frequência juntas: a aba pode fechar logo depois
    if (juncao.raw !== local) notify(key, local, juncao.raw);
    const enviar = documentHash(juncao.raw) !== documentHash(nuvemRaw);
    if (juncao.conflitos.length) addNotice(AVISO_ALTERACOES_GUARDADAS);
    if (juncao.conflitos.length) recusadasNaJuncao.add(key);
    if (juncao.reservasRecusadas?.length) { recusadasNaJuncao.add(key); log(`${key}: reserva de número de remoção recusada (outro computador reservou o mesmo número antes)`); }
    log(`${key}: juntado com a nuvem${juncao.conflitos.length ? ` (${juncao.conflitos.length} parte(s) mudada(s) nos dois lados ficaram guardadas neste computador)` : ""}`);
    return { feito: true, enviar };
  }

  /**
   * Item 1: as alunas marcadas na junção da frequência (os dois lados acrescentaram as mesmas datas) são conferidas pelo
   * histórico: para cada dia, a frequência fica com pelo menos tantas datas quantos registros de treino concluído o
   * histórico tem (Chrome e Firefox concluindo no mesmo dia = duas). Só acrescenta, nunca tira; só mexe nas marcadas.
   * `terminar`: as alunas que já estavam marcadas ANTES de uma leitura completa começar: a marca delas sai. Marcada durante a
   * leitura (ou por outra aba) fica para a próxima: o registro do outro computador pode ter subido depois da leitura.
   */
  const FREQUENCIA_KEY = "terra-registro-frequencia";
  function conferirFrequenciaPeloHistorico({ terminar = [] } = {}) {
    const marcadas = textos(base.conferirFrequencia);
    if (!marcadas.length) return;
    const historico = parseHistorico(storage.getItem(HISTORICO_KEY)) ?? {};
    const raw = storage.getItem(FREQUENCIA_KEY);
    let frequencia;
    try { frequencia = raw === null ? {} : JSON.parse(raw); } catch { return; }
    if (!isObject(frequencia)) return;
    let mudou = false;
    const proxima = { ...frequencia };
    for (const alunoId of marcadas) {
      let desta = false;
      const registros = Object.hasOwn(historico, alunoId) && Array.isArray(historico[alunoId]) ? historico[alunoId] : [];
      const porDia = new Map();
      for (const entry of registros) if (typeof entry?.date === "string") porDia.set(entry.date, (porDia.get(entry.date) || 0) + 1);
      const datas = Object.hasOwn(proxima, alunoId) && Array.isArray(proxima[alunoId]) ? [...proxima[alunoId]] : [];
      for (const [dia, n] of porDia) {
        const tem = datas.filter((d) => d === dia).length;
        for (let i = tem; i < n; i += 1) { datas.push(dia); desta = true; mudou = true; }
      }
      if (desta) proxima[alunoId] = datas.sort((a, b) => String(a).localeCompare(String(b)));
    }
    if (mudou) {
      const nextRaw = JSON.stringify(proxima);
      applyingRemote = true;
      try { storage.setItem(FREQUENCIA_KEY, nextRaw); } finally { applyingRemote = false; }
      notify(FREQUENCIA_KEY, raw, nextRaw);
      mark(FREQUENCIA_KEY);
      pending.add(FREQUENCIA_KEY);
      log("frequência conferida pelo histórico: datas de treinos concluídos nos dois computadores no mesmo dia");
    }
    if (terminar.length) { for (const id of terminar) { marcasConferidas.add(id); marcasNovas.delete(id); } saveBase(); }
  }

  function applyRemoteDocument(key, doc) {
    const raw = rawFromCloudValue(doc.value), old = storage.getItem(key);
    applyingRemote = true;
    try { storage.setItem(key, raw); } finally { applyingRemote = false; }
    base.docs[key] = { version: doc.version, hash: documentHash(raw) };
    lembrarBase(key, raw);
    saveBase();
    if (old !== raw) notify(key, old, raw);
  }

  // ---------- envio ----------
  async function pushDocument(key) {
    if (SOMENTE_LEITURA.has(key)) return; // o app nunca grava o marcador da época da base
    // Item 1: recusado porque outro computador gravou antes -> junta e tenta de novo (3 vezes no máximo nesta rodada)
    for (let tentativa = 0; tentativa < 3; tentativa += 1) {
      const raw = storage.getItem(key);
      if (raw === null) return; // remoção local não apaga a nuvem
      juntarBaseGuardada(); // outra aba pode ter enviado enquanto esta enviava os documentos anteriores
      const hash = documentHash(raw), known = base.docs[key], antes = versaoDaBase(key);
      if (known && known.hash === hash) return;
      const value = toJsonbValue(raw).value;
      const result = known ? await remote.updateDocument(key, value, known.version) : await remote.insertDocument(key, value);
      if (!result.conflict) {
        // a base passa a ser o valor ENVIADO; se o local mudou durante o envio, a próxima rodada manda de novo
        if (isObject(base.semNuvem)) delete base.semNuvem[key];
        fixarBase(key, result.version, raw, antes);
        return;
      }
      const current = await remote.getDocument(key).catch(() => null);
      if (current && respostaVelha(key, current, antes)) continue; // outra aba já está numa versão mais nova: recomeça dela
      if (adotarDeOutraAba(key, current)) continue;
      // Item 1: documento juntável com o texto da base: junta (mesmo quando o conteúdo ficou igual ao da nuvem, a junção
      // marca a frequência a conferir pelo histórico); o resultado sobe se tiver algo daqui
      if (current && temRegraDeJuncao(key) && storage.getItem(key) === raw && (known || base.semNuvem?.[key] === true)) {
        const juncao = juntarComNuvem(key, raw, current);
        if (juncao.feito) { saveBase(); if (!juncao.enviar) return; continue; }
      }
      // Segundo lote (ensaio): outro computador gravou exatamente o mesmo conteúdo (ex.: os dois migraram o documento
      // ao abrir o site novo). Não é conflito: adota a versão da nuvem e segue. Conteúdo diferente continua conflito.
      if (current && documentHash(rawFromCloudValue(current.value)) === hash && storage.getItem(key) === raw) {
        fixarBase(key, current.version, raw, antes);
        log(`${key}: a nuvem já tinha o mesmo conteúdo`);
        return;
      }
      // o app gravou de novo enquanto a nuvem respondia: não junta por cima; a próxima rodada envia (e junta) o mais novo
      if (current && storage.getItem(key) !== raw) { mark(key); return; }
      archiveConflict(key, raw, base.docs[key]?.version ?? null, current?.version ?? null);
      addNotice("Outra pessoa alterou isto. Recarregue para ver a versão mais nova.");
      log(`conflito em ${key}`);
      return;
    }
    mark(key); // a nuvem mudou de novo entre as tentativas: fica na fila para a próxima rodada
  }

  function alunosLocais() {
    const alunos = readJson(storage, "terra-alunos", []);
    return Array.isArray(alunos) ? alunos : [];
  }

  async function pushHistorico() {
    const history = parseHistorico(storage.getItem(HISTORICO_KEY));
    if (history === null) return;
    const current = historicoIndex(history), alunos = alunosLocais();
    const upserts = [];
    for (const [id, item] of current) {
      if (base.history[id] === item.hash) continue;
      const row = historicoRow(item.name, item.entry, alunos);
      if (row) upserts.push({ row, hash: item.hash });
    }
    // A1: o que saiu daqui só é apagado na nuvem se estiver na lista de exclusões explícitas. O resto volta: sai da
    // base (a nuvem ainda o tem) e a leitura "desde" recomeça do início, para a próxima atualização recolocá-lo aqui.
    // A exclusão explícita vale mesmo que a base desta aba não conheça o registro (ele chegou por outra aba depois da
    // última leitura desta, ou a base guardada foi regravada por uma aba velha): revisão do A1.
    const exclusoes = lerExclusoesHistorico(storage);
    const removed = [...exclusoes].filter((id) => !current.has(id)), voltam = [];
    for (const id of Object.keys(base.history)) if (!current.has(id) && !exclusoes.has(id)) voltam.push(id);
    if (voltam.length) {
      for (const id of voltam) { delete base.history[id]; restaurado(id); }
      base.historySince = null;
      saveBase();
    }
    for (let i = 0; i < upserts.length; i += HISTORICO_BATCH) {
      const batch = upserts.slice(i, i + HISTORICO_BATCH);
      await remote.upsertHistory(batch.map((item) => item.row));
      for (const item of batch) base.history[item.row.id] = item.hash;
      saveBase();
    }
    for (let i = 0; i < removed.length; i += HISTORICO_BATCH) {
      const batch = removed.slice(i, i + HISTORICO_BATCH);
      await remote.softDeleteHistory(batch);
      for (const id of batch) delete base.history[id];
      saveBase();
      retirarExclusoesHistorico(storage, batch); // a nuvem confirmou: a exclusão já não precisa ficar na lista
    }
  }

  async function pushEspecial() {
    if (!especial) return;
    let local;
    try { local = await especial.snapshot(); }
    catch (error) {
      addNotice("As conquistas especiais deste computador não puderam ser lidas para envio; elas continuam aqui.");
      log(`conquistas especiais (leitura): ${error?.message || error}`);
      return;
    }
    const known = base.special;
    if (known && known.hash === local.hash) return;
    for (const image of local.images) {
      if (base.specialImages[image.path] === image.sha256) continue;
      await remote.uploadImage(image.path, image.base64, image.mime);
      base.specialImages[image.path] = image.sha256;
      saveBase();
    }
    const next = { hash: local.hash };
    for (const [key, value, field] of [[ESPECIAL_DEFINITIONS_KEY, local.definitions, "definitions"], [CONCESSOES_ESPECIAIS_KEY, local.grants, "grants"]]) {
      const knownVersion = known?.[field];
      const result = knownVersion ? await remote.updateDocument(key, value, knownVersion) : await remote.insertDocument(key, value);
      if (result.conflict) {
        sessionConflicts.add(ESPECIAL_SYNC_KEY);
        addNotice("Outra pessoa alterou as conquistas especiais. Recarregue para ver a versão mais nova.");
        return; // nada local é trocado; as conquistas daqui continuam no IndexedDB
      }
      next[field] = result.version;
    }
    base.special = next;
    saveBase();
  }

  function ficarDesatualizado() {
    desatualizado = true;
    if (timer) { timers.clear(timer); timer = null; }
    log("a nuvem exige uma versão do site mais nova: nada mais é enviado nem recebido nesta aba");
    setState("outdated");
  }

  async function flushNow() {
    if (desatualizado) return; // F2: aba com versão antiga não envia nada
    juntarBaseGuardada(); // outra aba pode ter enviado (e registrado a versão nova) desde a última vez
    if (state === "initial-upload" || !hydrated) return; // a fila fica guardada até a hidratação completa
    if (pausado && !envioLiberado) return; // C17: restauração em andamento ou pergunta sem resposta
    adotarPendentesDeOutrasAbas();
    const keys = [...pending];
    let refused = null;
    try {
      // F2: antes de enviar, confere se outro computador publicou uma versão mínima maior (a aba pode estar aberta
      // desde antes da publicação, ou voltando sem internet com a fila cheia).
      if (keys.length && exigeMaior(await remote.getDocument(VERSAO_MINIMA_KEY))) { ficarDesatualizado(); return; }
      // Época da base: se a nuvem foi zerada com este navegador aberto, NADA é enviado; a carga completa trata a época primeiro.
      if (keys.length) {
        const docEpoca = await remote.getDocument(EPOCA_BASE_KEY);
        const info = docEpoca ? lerEpoca(rawFromCloudValue(docEpoca.value)) : null;
        if (docEpoca && !info) { setState("error"); return; } // marcador ilegível: nada é enviado
        if (info && epocaTratada !== info.epoca) { hydrated = false; setState("pending"); void hydrate(); return; }
      }
      for (const key of keys) {
        if (sessionConflicts.has(key)) { pending.delete(key); continue; }
        const marked = marks.get(key) || 0;
        try {
          if (key === HISTORICO_KEY) await pushHistorico();
          else if (key === ESPECIAL_SYNC_KEY) await pushEspecial();
          else await pushDocument(key);
        } catch (error) {
          // sem rede ou sem sessão: nada adianta tentar as outras agora
          if (isNetworkFailure(error) || isAuthFailure(error)) throw error;
          // recusa só desta chave: ela continua na fila e as outras seguem
          refused = refused || error;
          log(`envio de ${key} recusado (fica na fila): ${error?.message || error}`);
          continue;
        }
        if ((marks.get(key) || 0) === marked) pending.delete(key); // marcada de novo durante o envio: vai na próxima rodada
        saveQueue();
      }
      saveQueue();
      setState(refused ? failureState(refused) : "synced");
    } catch (error) {
      saveQueue();
      setState(failureState(error));
      log(`envio adiado: ${error?.message || error}`);
    }
  }
  /** Um envio por vez; pedidos feitos durante um envio entram na rodada seguinte. */
  function flush() {
    if (flushing) { rerun = true; return flushing; }
    flushing = (async () => {
      do { rerun = false; await flushNow(); } while (rerun && pending.size && hydrated && !desatualizado && !(pausado && !envioLiberado) && state !== "offline" && state !== "auth" && state !== "error");
    })().finally(() => { flushing = null; });
    return flushing;
  }
  function schedule() {
    if (timer) timers.clear(timer);
    timer = timers.set(() => { timer = null; void flush(); }, debounceMs);
  }

  /** Chamado pela fachada a cada gravação de uma chave sincronizada. */
  function markDirty(key) {
    if (applyingRemote || !isSyncedKey(key) || SOMENTE_LEITURA.has(key) || desatualizado) return;
    if (pausado) return; // C17: as gravações da restauração só sobem se a resposta for "Sim"
    mark(key);
    pending.add(key);
    saveQueue();
    if (state !== "initial-upload" && hydrated) { setState("pending"); schedule(); }
  }
  function markEspecialDirty() {
    if (pausado || desatualizado) return;
    mark(ESPECIAL_SYNC_KEY);
    pending.add(ESPECIAL_SYNC_KEY);
    saveQueue();
    if (state !== "initial-upload" && hydrated) { setState("pending"); schedule(); }
  }

  // ---------- recebimento ----------
  function localHasData() {
    // a versão mínima (F2) não é dado de ninguém: sozinha, não faz este navegador "ter dados"
    if (SYNCED_DOCUMENT_KEYS.some((key) => !NAO_E_DADO.has(key) && storage.getItem(key) !== null)) return true;
    const history = parseHistorico(storage.getItem(HISTORICO_KEY));
    return !!history && historicoIndex(history).size > 0;
  }

  function saveLocalBeforeCloud() {
    if (storage.getItem(LOCAL_BEFORE_CLOUD_KEY) !== null) return true; // a primeira cópia nunca é sobrescrita
    const documents = {};
    for (const key of [...SYNCED_DOCUMENT_KEYS, HISTORICO_KEY]) { const raw = storage.getItem(key); if (raw !== null) documents[key] = raw; }
    return writeJson(storage, LOCAL_BEFORE_CLOUD_KEY, { savedAt: new Date().toISOString(), documents });
  }
  /** A cópia "antes da nuvem" guarda exatamente este texto? (Se ela é de outra vez, não serve de garantia.) */
  function coveredByLocalCopy(key, raw) {
    const copy = readJson(storage, LOCAL_BEFORE_CLOUD_KEY, null);
    return !!copy && isObject(copy.documents) && copy.documents[key] === raw;
  }

  /** `antes`: a versão da base desta aba quando o documento foi pedido à nuvem. */
  function reconcileDocument(key, doc, firstContact, antes) {
    if (respostaVelha(key, doc, antes)) return; // outra aba já aplicou uma versão mais nova que esta resposta
    adotarDeOutraAba(key, doc);
    const local = storage.getItem(key), known = base.docs[key];
    if (SOMENTE_LEITURA.has(key)) {
      // marcador da época: a nuvem manda; nunca é reenviado (sem ele na nuvem, a cópia daqui é descartada)
      if (doc) { if (local !== rawFromCloudValue(doc.value) || known?.version !== doc.version) applyRemoteDocument(key, doc); return; }
      esquecerBase(key);
      if (local !== null) { applyingRemote = true; try { storage.removeItem(key); } finally { applyingRemote = false; } notify(key, local, null); }
      return;
    }
    if (!doc) {
      if (known) esquecerBase(key); // sumiu da nuvem (não deveria): volta a ser inserido
      // Item 1: a nuvem não tem este documento: se outro computador o criar antes, a junção parte da base vazia
      if (temRegraDeJuncao(key)) { base.semNuvem = { ...(isObject(base.semNuvem) ? base.semNuvem : {}), [key]: true }; }
      if (local !== null) pending.add(key);
      return;
    }
    const remoteHash = documentHash(rawFromCloudValue(doc.value)), localHash = documentHash(local);
    if (!known) {
      if (local === null) { if (isObject(base.semNuvem)) delete base.semNuvem[key]; return applyRemoteDocument(key, doc); }
      if (base.semNuvem?.[key] === true && documentHash(local) !== documentHash(rawFromCloudValue(doc.value))) {
        // Item 1: os dois lados criaram o documento (a nuvem não o tinha quando esta aba leu): junta com a base vazia
        const juncao = juntarComNuvem(key, local, doc);
        if (juncao.feito) { if (juncao.enviar) { mark(key); pending.add(key); } return; }
      }
      if (localHash === remoteHash) { base.docs[key] = { version: doc.version, hash: localHash }; lembrarBase(key, local); saveBase(); return; }
      // nuvem vence; o valor local fica guardado antes
      const covered = firstContact && coveredByLocalCopy(key, local);
      if (covered || archiveConflict(key, local, null, doc.version)) {
        sessionConflicts.delete(key); // o valor daqui está guardado (cópia ou fila); a nuvem é aplicada
        if (!covered) addNotice("Havia uma alteração deste computador que conflitava com a nuvem. Ela foi guardada e a versão mais nova foi carregada.");
        applyRemoteDocument(key, doc);
      } else { sessionConflicts.add(key); addNotice("Não foi possível guardar uma cópia local; a versão deste computador foi mantida."); }
      return;
    }
    const localDirty = localHash !== known.hash;
    if (!localDirty) {
      if (doc.version !== known.version) applyRemoteDocument(key, doc);
      else if (textoDaBaseGuardado(key) === null) lembrarBase(key, local); // Item 1: navegador que abre a versão nova já fica com o texto da base
      return;
    }
    if (local === null) return applyRemoteDocument(key, doc); // removido aqui: a nuvem não apaga, então volta
    if (doc.version === known.version) { pending.add(key); return; }
    // Item 1: mudou aqui e lá: junta por aluno/id; o que os dois mudaram na mesma parte vai para a fila
    const juncao = juntarComNuvem(key, local, doc);
    if (juncao.feito) {
      if (juncao.enviar) { mark(key); pending.add(key); }
      return;
    }
    // sem como juntar: guarda o local inteiro na fila e mostra a versão mais nova
    if (archiveConflict(key, local, known.version, doc.version)) {
      sessionConflicts.delete(key); // resolvido nesta abertura: a versão local está guardada na fila
      applyRemoteDocument(key, doc);
      addNotice("Havia uma alteração deste computador que conflitava com a nuvem. Ela foi guardada e a versão mais nova foi carregada.");
    } else sessionConflicts.add(key);
  }

  /**
   * C17 ("Não" depois de restaurar): a nuvem vale por cima do que está aqui. O valor daqui, se diferente, vai para
   * a fila de conflitos antes (sem conseguir guardar, NÃO troca). Documento que a nuvem não tem fica aqui e não é
   * enviado agora.
   */
  function reconcileDocumentNuvemVence(key, doc) {
    if (SOMENTE_LEITURA.has(key)) return reconcileDocument(key, doc, false, versaoDaBase(key));
    const local = storage.getItem(key);
    if (!doc) { esquecerBase(key); return; }
    if (local !== null && documentHash(local) !== documentHash(rawFromCloudValue(doc.value))) {
      if (!archiveConflict(key, local, base.docs[key]?.version ?? null, doc.version)) {
        sessionConflicts.add(key);
        addNotice("Não foi possível guardar uma cópia local; a versão deste computador foi mantida.");
        return;
      }
      sessionConflicts.delete(key);
      addNotice(AVISO_NUVEM_VENCE);
    }
    applyRemoteDocument(key, doc);
  }

  function reconcileHistorico(rows, { full, firstContact, nuvemVence = false }) {
    const raw = storage.getItem(HISTORICO_KEY);
    if (raw !== null && parseHistorico(raw) === null) { log("histórico local ilegível: mantido como está"); return; }
    const history = parseHistorico(raw) ?? {};
    const local = historicoIndex(history);
    // um registro daqui só é trocado pelo da nuvem se estava igual à base, ou se está guardado na cópia do primeiro contato
    const localCopyCovers = firstContact && (raw === null || coveredByLocalCopy(HISTORICO_KEY, raw));
    const changes = { add: [], replace: new Map(), remove: new Set() };
    let uploads = false;
    const seen = new Set();
    const exclusoes = lerExclusoesHistorico(storage), confirmadas = [];
    for (const row of rows) {
      seen.add(row.id);
      if (row.deleted_at && exclusoes.has(row.id)) confirmadas.push(row.id); // já apagado na nuvem: sai da lista
      const item = local.get(row.id), known = base.history[row.id];
      if (nuvemVence) {
        // C17 ("Não"): o histórico daqui fica igual ao da nuvem; nada sobe
        if (row.deleted_at) { if (item) changes.remove.add(row.id); delete base.history[row.id]; continue; }
        const remoteHash = valueHash(row.entry);
        if (!item) changes.add.push(row);
        else if (item.hash !== remoteHash) changes.replace.set(row.id, row.entry);
        base.history[row.id] = remoteHash;
        continue;
      }
      if (!row.deleted_at) {
        const remoteHash = valueHash(row.entry);
        if (item) {
          if (item.hash === remoteHash) base.history[row.id] = remoteHash;
          else if (known !== undefined && item.hash !== known) uploads = true; // editado aqui: manda o daqui
          else if (known === undefined && !localCopyCovers) log(`registro ${row.id} difere da nuvem e não tem cópia: mantido como está nos dois lados`);
          else { changes.replace.set(row.id, row.entry); base.history[row.id] = remoteHash; }
        } else if (exclusoes.has(row.id)) uploads = true; // excluído aqui de propósito (a base conhecendo o registro ou não): vira soft delete na nuvem
        else {
          // A1: sumiu daqui sem exclusão explícita (ou nunca esteve aqui): volta da nuvem
          if (known !== undefined && !firstContact) restaurado(row.id);
          changes.add.push(row); base.history[row.id] = remoteHash;
        }
      } else if (item) {
        if (known !== undefined && item.hash !== known) uploads = true; // editado aqui depois de apagado lá
        else if (known === undefined && !localCopyCovers) uploads = true; // nunca sincronizado e sem cópia: o daqui volta para a nuvem
        else { changes.remove.add(row.id); delete base.history[row.id]; }
      } else delete base.history[row.id];
    }
    if (nuvemVence) { for (const [id] of local) if (!seen.has(id)) { changes.remove.add(id); delete base.history[id]; } } // só existe aqui: sai daqui (fica na fila de conflitos)
    else if (full) for (const [id] of local) if (!seen.has(id)) uploads = true; // só existe aqui: sobe
    // A1: exclusão de registro que a nuvem nunca teve (leitura completa) não tem o que apagar; a já apagada lá também sai
    if (full) for (const id of exclusoes) if (!seen.has(id) && base.history[id] === undefined && !local.has(id)) confirmadas.push(id);
    // «Não» na restauração: a nuvem vence, e exclusão antiga que ainda não tinha subido não fica esperando (com o
    // registro de volta aqui, um sumiço futuro sem pedido do usuário viraria deleted_at)
    if (nuvemVence) for (const id of exclusoes) confirmadas.push(id);
    if (confirmadas.length) retirarExclusoesHistorico(storage, confirmadas);
    if (uploads) pending.add(HISTORICO_KEY);
    if (!changes.add.length && !changes.replace.size && !changes.remove.size) return;
    if (nuvemVence && raw !== null) {
      // o histórico restaurado fica guardado neste navegador (fila de conflitos); sem espaço, segue mesmo assim:
      // ele continua no arquivo de cópia de segurança que acabou de ser restaurado
      if (archiveConflict(HISTORICO_KEY, raw, null, null)) addNotice(AVISO_NUVEM_VENCE);
      else log("histórico restaurado não coube na fila de conflitos; continua no arquivo da cópia de segurança");
      sessionConflicts.delete(HISTORICO_KEY);
    }
    // Map (e não objeto) porque as chaves vêm de fora: "__proto__" ou "constructor" não podem virar outra coisa
    const sortGroup = (entries) => [...entries].sort((a, b) => completedTime(a) - completedTime(b));
    const applyChanges = (source) => {
      const next = new Map();
      for (const [name, entries] of Object.entries(source)) {
        if (!Array.isArray(entries)) { next.set(name, entries); continue; }
        let touched = false;
        const kept = entries.filter((entry) => !(entry && changes.remove.has(entry.id))).map((entry) => {
          if (entry && changes.replace.has(entry.id)) { touched = true; return changes.replace.get(entry.id); }
          return entry;
        });
        next.set(name, touched || kept.length !== entries.length ? sortGroup(kept) : kept);
      }
      return next;
    };
    const next = applyChanges(history);
    // o que ficou em pendentesPorNome também recebe as trocas e exclusões vindas da nuvem
    if (isObject(next.get(PENDENTES_POR_NOME))) next.set(PENDENTES_POR_NOME, Object.fromEntries(applyChanges(next.get(PENDENTES_POR_NOME))));
    // registro novo entra pelo id do aluno (formato novo); sem id, pelo nome — a migração da abertura decide depois
    const added = new Set();
    for (const row of changes.add) {
      const name = String(row.practitioner_id || row.practitioner_name || "");
      if (name === PENDENTES_POR_NOME) continue;
      next.set(name, [...(Array.isArray(next.get(name)) ? next.get(name) : []), row.entry]);
      added.add(name);
    }
    // F1: registro de pendentesPorNome que a nuvem trocou e que agora diz o id de um aluno conhecido (foi atribuído
    // em outro computador, "Atribuir a este aluno") sai dos pendentes daqui e vai para esse aluno.
    if (isObject(next.get(PENDENTES_POR_NOME)) && changes.replace.size) {
      const idsAlunos = new Set(alunosLocais().map((aluno) => aluno?.id).filter((id) => typeof id === "string" && id));
      const pendentes = new Map(Object.entries(next.get(PENDENTES_POR_NOME)));
      let moveu = false;
      for (const [nome, entries] of [...pendentes]) {
        if (!Array.isArray(entries)) continue;
        const ficam = [];
        for (const entry of entries) {
          const id = entry && changes.replace.has(entry.id) && typeof entry.studentId === "string" && idsAlunos.has(entry.studentId) ? entry.studentId : null;
          if (!id || id === PENDENTES_POR_NOME) { ficam.push(entry); continue; }
          moveu = true;
          const grupo = Array.isArray(next.get(id)) ? next.get(id) : [];
          if (!grupo.some((item) => item?.id === entry.id)) next.set(id, sortGroup([...grupo, entry]));
        }
        if (ficam.length === entries.length) continue;
        if (ficam.length) pendentes.set(nome, ficam); else pendentes.delete(nome);
      }
      if (moveu) { if (pendentes.size) next.set(PENDENTES_POR_NOME, Object.fromEntries(pendentes)); else next.delete(PENDENTES_POR_NOME); }
    }
    for (const name of added) next.set(name, sortGroup(next.get(name)));
    const nextRaw = JSON.stringify(Object.fromEntries(next));
    applyingRemote = true;
    try { storage.setItem(HISTORICO_KEY, nextRaw); } finally { applyingRemote = false; }
    notify(HISTORICO_KEY, raw, nextRaw);
  }

  async function reconcileEspecial(remoteDocs, nuvemVence = false) {
    if (!especial) return;
    const definitions = remoteDocs.get(ESPECIAL_DEFINITIONS_KEY), concessoes = remoteDocs.get(CONCESSOES_ESPECIAIS_KEY);
    const local = await especial.snapshot();
    const localEmpty = !local.definitions.length && !local.grants.length;
    if (!definitions || !concessoes) { if (!nuvemVence && !localEmpty && local.hash !== base.special?.hash) pending.add(ESPECIAL_SYNC_KEY); return; }
    const remoteHash = valueHash({ definitions: definitions.value, grants: concessoes.value });
    const known = base.special;
    const apply = async () => {
      await especial.apply({ definitions: definitions.value, grants: concessoes.value }, (path) => remote.downloadImage(path));
      base.special = { hash: remoteHash, definitions: definitions.version, grants: concessoes.version };
      for (const item of definitions.value || []) if (item?.imagePath && item?.imageSha256) base.specialImages[item.imagePath] = item.imageSha256;
      notify(ESPECIAL_SYNC_KEY, null, null);
    };
    if (local.hash === remoteHash) { base.special = { hash: remoteHash, definitions: definitions.version, grants: concessoes.version }; return; }
    // C17 ("Não"): as conquistas especiais da nuvem voltam (as restauradas continuam no arquivo da cópia de segurança)
    if (nuvemVence) { await apply(); return; }
    const remoteNewer = !known || known.definitions !== definitions.version || known.grants !== concessoes.version;
    const localDirty = !known ? !localEmpty : local.hash !== known.hash;
    if (!localDirty) { if (remoteNewer) await apply(); return; }
    if (known && !remoteNewer) { pending.add(ESPECIAL_SYNC_KEY); return; }
    // diferentes nos dois lados: as conquistas daqui ficam como estão (imagens não cabem na fila)
    sessionConflicts.add(ESPECIAL_SYNC_KEY);
    addNotice("As conquistas especiais deste computador são diferentes das da nuvem e não foram trocadas. Use o envio inicial ou o backup para decidir qual manter.");
  }

  // ---------- época da base (item 3 do lote modo-base-real; docs/base-real/ZERAR-A-BASE.md) ----------
  const temConteudo = (raw) => {
    if (raw === null || raw === undefined) return false;
    try { const valor = JSON.parse(raw); return !(valor === null || (Array.isArray(valor) && !valor.length) || (isObject(valor) && !Object.keys(valor).length)); } catch { return true; }
  };
  // a época vista é texto puro (o mesmo texto de "epoca" do marcador), só deste navegador
  const gravarEpocaVista = (epoca) => { try { storage.setItem(EPOCA_VISTA_KEY, epoca); } catch { /* sem espaço: a época será tratada de novo na próxima carga */ } };
  const chavesDeDado = () => [...SYNCED_DOCUMENT_KEYS.filter((key) => !NAO_E_DADO.has(key)), HISTORICO_KEY];
  function bloquearPorEpoca(texto) {
    addNotice(texto);
    log(`época da base: ${texto}`);
    setState("error");
    return { bloqueado: true };
  }
  /**
   * Roda no começo de CADA carga (hydrateOnce), ANTES de qualquer reconcile, envio ou envio inicial.
   * Marcador ausente ou da mesma época que este navegador já tratou: não faz nada (comportamento de antes).
   * Época nova:
   *   sem dado local  -> só grava a época vista e libera o envio (sem aviso);
   *   com dado local  -> (a) copia as chaves sincronizadas para terra-descartado-<época>-v1 (nunca sincroniza);
   *     (b) apaga as chaves sincronizadas locais e as filas de envio; (c) grava a época vista; o resto da carga lê a
   *     nuvem como verdade e nada do que estava aqui é enviado; (e) deixa o aviso "A base de dados foi zerada…" até o "Entendi".
   * Não consegue guardar a cópia, ler as conquistas especiais, ou há treino concluído DEPOIS do zerar: não apaga nada,
   * não envia nada (a carga fica sem concluir) e avisa. Devolve { tratou } ou { bloqueado: true }.
   */
  let epocaTratada = null; // a época que ESTE motor (esta aba) tratou ou conferiu na última carga; a época vista no armazenamento é compartilhada entre abas
  async function tratarEpoca(docs) {
    const doc = docs.find((item) => item?.key === EPOCA_BASE_KEY);
    if (!doc) { epocaTratada = null; return { tratou: false }; }
    const info = lerEpoca(rawFromCloudValue(doc.value));
    // marcador ilegível: nunca cai em silêncio no comportamento antigo (que reenviaria tudo)
    if (!info) return bloquearPorEpoca("O marcador da base zerada na nuvem está ilegível. Nada foi apagado nem enviado; avise o administrador.");
    if (storage.getItem(EPOCA_VISTA_KEY) === info.epoca) {
      if (epocaTratada !== null && epocaTratada !== info.epoca) {
        // outra aba deste navegador já tratou a época: esta aba recarrega base, fila e dados do armazenamento antes de seguir
        base = { ...emptyBase(), ...readJson(storage, SYNC_BASE_KEY, {}) };
        baseApagadas.clear(); baseTrocada = false;
        queue = { ...emptyQueue(), ...readJson(storage, SYNC_QUEUE_KEY, {}) };
        pending.clear();
        for (const key of queue.pending) if ((isSyncedKey(key) && !SOMENTE_LEITURA.has(key)) || key === ESPECIAL_SYNC_KEY) pending.add(key);
        conflitosNovos = []; limparConflitos = false; limparPendentes = false; pendTocadas.clear(); // a fila acabou de ser relida
        for (const key of chavesDeDado()) notify(key, null, storage.getItem(key));
      }
      epocaTratada = info.epoca;
      return { tratou: false };
    }
    const chaves = chavesDeDado();
    let especialLocal = null;
    if (especial) {
      try { especialLocal = await especial.snapshot(); }
      catch (error) { return bloquearPorEpoca(`As conquistas especiais deste computador não puderam ser lidas (${error?.message || error}). Nada foi apagado nem enviado.`); }
    }
    const especialTemDado = Boolean(especialLocal && (especialLocal.definitions.length || especialLocal.grants.length));
    const temDados = chaves.some((key) => temConteudo(storage.getItem(key))) || pending.size > 0 || queue.conflicts.length > 0 || especialTemDado;
    if (!temDados) {
      base = { ...emptyBase(), initialUploadDone: true }; baseTrocada = true; // nuvem zerada é a verdade: o uso normal (cadastrar e subir) vale daqui em diante
      saveBase();
      gravarEpocaVista(info.epoca);
      epocaTratada = info.epoca;
      return { tratou: true };
    }
    if (temTreinoDepoisDoZerar(storage.getItem(HISTORICO_KEY), info.zeradoEm)) {
      return bloquearPorEpoca("Este computador tem treinos concluídos depois de a base ser zerada. Nada foi apagado nem enviado; avise o administrador.");
    }
    // (a) cópia, SEMPRE com o valor de agora; o que a cópia de uma tentativa anterior tinha de diferente fica em `earlier`
    // (nenhum valor já copiado se perde). Conferida chave a chave. Síncrona: o que se apaga é exatamente o que foi copiado.
    const chaveCopia = chaveDescartado(info.epoca);
    function gravarCopia() {
      const anterior = readJson(storage, chaveCopia, null);
      const documentos = {}, earlier = isObject(anterior?.earlier) ? { ...anterior.earlier } : {};
      for (const key of chaves) {
        const raw = storage.getItem(key), antes = isObject(anterior?.documents) ? anterior.documents[key] : undefined;
        if (raw !== null) documentos[key] = raw;
        if (antes !== undefined && antes !== raw) earlier[key] = [...new Set([...(Array.isArray(earlier[key]) ? earlier[key] : []), antes])];
        if (antes !== undefined && raw === null) documentos[key] = antes; // já saiu daqui numa tentativa anterior: continua na cópia
      }
      const copia = {
        epoca: info.epoca, zeradoEm: info.zeradoEm, savedAt: anterior?.savedAt || new Date().toISOString(), documents: documentos, earlier,
        pendingKeys: [...new Set([...(Array.isArray(anterior?.pendingKeys) ? anterior.pendingKeys : []), ...pending])],
        conflicts: [...(Array.isArray(anterior?.conflicts) ? anterior.conflicts : []), ...queue.conflicts.filter((c) => !(Array.isArray(anterior?.conflicts) && anterior.conflicts.some((a) => a.key === c.key && a.localValue === c.localValue)))],
        special: especialTemDado ? { definitions: especialLocal.definitions, grants: especialLocal.grants, images: especialLocal.images } : (anterior?.special ?? null),
      };
      const gravada = writeJson(storage, chaveCopia, copia) && readJson(storage, chaveCopia, null);
      return Boolean(gravada) && Object.entries(documentos).every(([key, raw]) => gravada.documents?.[key] === raw);
    }
    const aviso = "Não foi possível guardar uma cópia dos dados deste computador; nada foi apagado nem enviado.";
    if (!gravarCopia()) return bloquearPorEpoca(aviso);
    // conquistas especiais (IndexedDB), com as imagens, já estão na cópia; saem daqui para não subirem nem ficarem sem aluno
    if (especialTemDado) {
      try { await especial.apply({ definitions: [], grants: [] }, async () => new Uint8Array()); }
      catch (error) { return bloquearPorEpoca(`As conquistas especiais deste computador não puderam ser guardadas à parte (${error?.message || error}). Nada foi apagado nem enviado.`); }
      notify(ESPECIAL_SYNC_KEY, null, null);
    }
    // (b) sem nenhum await daqui até o fim: copia DE NOVO o que está agora (gravações feitas durante as esperas acima)
    // e só então apaga as chaves sincronizadas locais e as filas pendentes
    if (!gravarCopia()) return bloquearPorEpoca(aviso);
    for (const key of chaves) {
      const old = storage.getItem(key);
      if (old === null) continue;
      applyingRemote = true;
      try { storage.removeItem(key); } finally { applyingRemote = false; }
      notify(key, old, null);
    }
    pending.clear();
    queue.conflicts = [];
    conflitosNovos = [];
    limparConflitos = true; // Item 2: a fila guardada também perde os conflitos (eles estão na cópia da época)
    sessionConflicts.clear();
    if (storage.getItem(SYNC_BASE_VALORES_KEY) !== null) writeJson(storage, SYNC_BASE_VALORES_KEY, { v: 1, docs: {} });
    base = { ...emptyBase(), initialUploadDone: true, avisoZerado: { epoca: info.epoca, zeradoEm: info.zeradoEm, visto: false } };
    baseTrocada = true;
    saveQueue();
    saveBase();
    gravarEpocaVista(info.epoca); // (c)
    epocaTratada = info.epoca;
    return { tratou: true };
  }
  /** Botão "Entendi" do aviso da base zerada. */
  function reconhecerZerado() {
    if (base.avisoZerado && base.avisoZerado.visto !== true) { base.avisoZerado = { ...base.avisoZerado, visto: true }; saveBase(); onChange(status()); }
    return status();
  }

  /** Primeira leitura (no portão, antes de abrir o app). Uma de cada vez. Nunca rejeita: devolve o status. */
  function hydrate() {
    if (!hydrating) hydrating = hydrateOnce().finally(() => { hydrating = null; });
    return hydrating;
  }
  async function hydrateOnce() {
    if (desatualizado) return { status: "outdated" };
    juntarBaseGuardada();
    marcasDaCarga.clear();
    const marcadasAntes = textos(base.conferirFrequencia), versoesAntes = new Map(SYNCED_DOCUMENT_KEYS.map((key) => [key, versaoDaBase(key)]));
    let docs, rows;
    try {
      [docs, rows] = await Promise.all([remote.listDocuments(), remote.listHistory({ since: null })]);
    } catch (error) {
      setState(failureState(error));
      return { status: isNetworkFailure(error) ? "offline" : "error", error };
    }
    // F2: antes de aplicar ou enviar qualquer coisa. A fila daqui fica guardada, sem subir.
    if (exigeMaior(docs.find((doc) => doc?.key === VERSAO_MINIMA_KEY))) { ficarDesatualizado(); return { status: "outdated" }; }
    // Época da base: ANTES de qualquer reconcile, envio ou envio inicial. Época nova = o que há aqui é guardado à parte e não sobe.
    let epoca;
    try { epoca = await tratarEpoca(docs); }
    catch (error) { saveBase(); saveQueue(); setState(failureState(error)); log(`época da base: ${error?.message || error}`); return { status: "error", error }; }
    if (epoca.bloqueado) return { status: "error", error: new Error("base-zerada-bloqueada") };
    const remoteEmpty = docs.length === 0 && rows.length === 0;
    // nuvem vazia: nada sobe sozinho (nem dados de demonstração de um navegador novo) até o envio confirmado
    if (remoteEmpty && !base.initialUploadDone) {
      setState("initial-upload");
      return { status: "needs-initial-upload" };
    }
    try {
      const firstContact = !Object.keys(base.docs).length && !Object.keys(base.history).length && !base.special;
      if (firstContact && !remoteEmpty && localHasData()) {
        // sem espaço para a cópia: segue, mas nada daqui é trocado sem antes caber na fila de conflitos
        if (saveLocalBeforeCloud()) addNotice("Os dados deste computador foram guardados numa cópia de segurança local antes de carregar os da nuvem.");
        else log("cópia local antes da nuvem não coube no navegador; valores daqui só são trocados se couberem na fila");
      }
      const remoteDocs = new Map(docs.map((doc) => [doc.key, doc]));
      const nuvemVence = base.nuvemVence === true; // C17: "Não" depois de restaurar (ou aba fechada sem resposta)
      for (const key of SYNCED_DOCUMENT_KEYS) {
        if (nuvemVence) reconcileDocumentNuvemVence(key, remoteDocs.get(key));
        else reconcileDocument(key, remoteDocs.get(key), firstContact, epoca.tratou ? versaoDaBase(key) : versoesAntes.get(key));
      }
      reconcileHistorico(rows, { full: true, firstContact, nuvemVence });
      conferirFrequenciaPeloHistorico({ terminar: marcadasAntes.filter((id) => !marcasDaCarga.has(id)) });
      base.historySince = rows.reduce((max, row) => (!max || row.updated_at > max ? row.updated_at : max), base.historySince);
      try { await reconcileEspecial(remoteDocs, nuvemVence); } catch (error) { log(`conquistas especiais: ${error?.message || error}`); }
      if (nuvemVence) {
        // o que estava na fila daqui foi trocado pela nuvem (e guardado na fila de conflitos): nada sobe
        pending.clear();
        delete base.nuvemVence;
      }
      base.initialUploadDone = base.initialUploadDone || !remoteEmpty;
    } catch (error) {
      // quebrou no meio (ex.: navegador sem espaço): guarda o que já foi aplicado e tenta de novo na próxima atualização
      saveBase();
      saveQueue();
      setState(failureState(error));
      log(`carga da nuvem incompleta: ${error?.message || error}`);
      return { status: isNetworkFailure(error) ? "offline" : "error", error };
    }
    hydrated = true;
    saveBase();
    saveQueue();
    setState("synced");
    if (pending.size) await flush();
    return { status: "ok", notices: [...notices] };
  }

  /** Atualização periódica: baixa só o que mudou em outra máquina. */
  async function refresh() {
    if (desatualizado || state === "initial-upload") return;
    if (pausado) return; // C17: nada chega da nuvem durante a restauração (a verificação final não pode ser atrapalhada)
    if (!hydrated) { await hydrate(); return; } // a primeira carga falhou (sem internet, erro): refaz a completa
    juntarBaseGuardada();
    reporTextosDaBase();
    adotarPendentesDeOutrasAbas();
    if (pending.size) await flush(); // primeiro envia o que é daqui; depois baixa
    if (state === "offline" || state === "auth" || state === "error") { if (pending.size) return; }
    try {
      if (desatualizado) return; // o envio acima encontrou uma versão mínima maior
      const versions = await remote.listVersions();
      // Época da base mudou na nuvem com este navegador aberto: refaz a carga completa (que trata a época antes de tudo)
      const versaoEpoca = versions.find(({ key }) => key === EPOCA_BASE_KEY);
      if (versaoEpoca && base.docs[EPOCA_BASE_KEY]?.version !== versaoEpoca.version) {
        const docEpoca = await remote.getDocument(EPOCA_BASE_KEY);
        const info = docEpoca ? lerEpoca(rawFromCloudValue(docEpoca.value)) : null;
        if (docEpoca && !info) { setState("error"); return; }
        if (info && epocaTratada !== info.epoca) { hydrated = false; await hydrate(); return; }
      }
      const changed = versions.filter(({ key, version }) => SYNCED_SET.has(key) && key !== HISTORICO_KEY && base.docs[key]?.version !== version && !pending.has(key) && !sessionConflicts.has(key));
      // F2: a versão mínima é conferida antes de aplicar qualquer outro documento que chegou
      const versaoMudou = changed.find(({ key }) => key === VERSAO_MINIMA_KEY);
      if (versaoMudou) {
        const doc = await remote.getDocument(VERSAO_MINIMA_KEY);
        if (exigeMaior(doc)) { ficarDesatualizado(); return; }
      }
      for (const { key } of changed) {
        juntarBaseGuardada();
        const antes = versaoDaBase(key), doc = await remote.getDocument(key);
        reconcileDocument(key, doc, false, antes);
      }
      const especialChanged = versions.some(({ key, version }) => (key === ESPECIAL_DEFINITIONS_KEY && base.special?.definitions !== version) || (key === CONCESSOES_ESPECIAIS_KEY && base.special?.grants !== version));
      if (especialChanged && especial && !pending.has(ESPECIAL_SYNC_KEY) && !sessionConflicts.has(ESPECIAL_SYNC_KEY)) {
        const remoteDocs = new Map();
        for (const key of [ESPECIAL_DEFINITIONS_KEY, CONCESSOES_ESPECIAIS_KEY]) { const doc = await remote.getDocument(key); if (doc) remoteDocs.set(key, doc); }
        try { await reconcileEspecial(remoteDocs); }
        catch (error) { if (isNetworkFailure(error)) throw error; log(`conquistas especiais: ${error?.message || error}`); }
      }
      const rows = await remote.listHistory({ since: base.historySince });
      if (rows.length) {
        reconcileHistorico(rows, { full: false, firstContact: false });
        conferirFrequenciaPeloHistorico();
        base.historySince = rows.reduce((max, row) => (!max || row.updated_at > max ? row.updated_at : max), base.historySince);
      }
      saveBase();
      saveQueue();
      setState("synced");
      if (pending.size) await flush();
    } catch (error) {
      setState(failureState(error));
    }
  }

  /** Depois do envio inicial confirmado (etapa 4): passa a sincronizar normalmente. */
  async function afterInitialUpload() {
    base.initialUploadDone = true;
    saveBase();
    state = "idle";
    return hydrate();
  }

  // ---------- C17: restauração de cópia de segurança com a nuvem ligada ----------
  /**
   * Antes de restaurar: para de enviar e de receber, e guarda a marca "a nuvem vence na próxima carga"
   * (é o que vale se ninguém responder à pergunta). Espera um envio que já estava a caminho terminar.
   */
  async function pausarParaRestauracao() {
    pausado = true;
    envioLiberado = false;
    if (timer) { timers.clear(timer); timer = null; }
    base.nuvemVence = true;
    saveBase();
    if (flushing) await flushing.catch(() => {});
  }
  /** A restauração não chegou a gravar (erro antes) ou voltou ao estado anterior: tudo volta ao normal. */
  function cancelarPausaDeRestauracao() {
    pausado = false;
    envioLiberado = false;
    delete base.nuvemVence;
    saveBase();
  }
  /** "Não": nada daqui sobe; a próxima carga traz a nuvem por cima (o restaurado vai para a fila de conflitos). */
  function manterNuvemAposRestauracao() {
    base.nuvemVence = true;
    saveBase();
    pending.clear();
    saveQueue();
  }
  /**
   * "Sim": envia tudo o que a restauração gravou (documentos, histórico e conquistas especiais). Continua sem
   * RECEBER nada até a página recarregar. Documento que outra máquina mudou nesse meio-tempo vira conflito (a
   * versão daqui fica na fila de conflitos), como em qualquer envio.
   */
  async function enviarDadosRestaurados() {
    delete base.nuvemVence;
    saveBase();
    // A1: "Sim" = a cópia restaurada vale também na nuvem; o que a nuvem tem e a cópia não tem é exclusão explícita
    // (e o que a cópia TEM deixa de estar na lista: exclusão antiga, de antes da restauração, não vale mais)
    const restauradoAqui = historicoIndex(parseHistorico(storage.getItem(HISTORICO_KEY)) ?? {});
    for (const key of SYNCED_SET) { if (SOMENTE_LEITURA.has(key)) continue; mark(key); pending.add(key); }
    if (especial) { mark(ESPECIAL_SYNC_KEY); pending.add(ESPECIAL_SYNC_KEY); }
    saveQueue(); // primeiro a fila legível (uma fila ilegível é trocada aqui, como sempre), depois a lista dentro dela
    retirarExclusoesHistorico(storage, [...lerExclusoesHistorico(storage)].filter((id) => restauradoAqui.has(id)));
    if (!registrarExclusoesHistorico(storage, Object.keys(base.history).filter((id) => !restauradoAqui.has(id)))) {
      log("restauração: a lista de exclusões não pôde ser gravada; o que a cópia não tem volta da nuvem (nada é apagado lá)");
    }
    envioLiberado = true;
    try { await flush(); } finally { envioLiberado = false; }
    return status();
  }

  /** O conteúdo daqui é o que a nuvem tem (pela base do último envio/leitura)? Sem valor local: nada a enviar. */
  function localIgualNuvem(key) {
    if (key === HISTORICO_KEY) {
      const history = parseHistorico(storage.getItem(HISTORICO_KEY));
      if (history === null) return true;
      const alunos = alunosLocais();
      for (const [id, item] of historicoIndex(history)) {
        if (base.history[id] !== item.hash && historicoRow(item.name, item.entry, alunos)) return false;
      }
      return true;
    }
    const raw = storage.getItem(key);
    return raw === null || base.docs[key]?.hash === documentHash(raw);
  }

  /**
   * F4: envia agora o que está na fila e diz se ESTA chave chegou à nuvem sem conflito.
   * { ok: true } | { ok: false, motivo: "conflito" (outro computador gravou antes) | "sem-resposta" (sem internet,
   * sem login, versão desatualizada ou carga ainda não feita: a chave continua na fila) }.
   * A nuvem confere a versão do documento numa operação só: duas máquinas não passam as duas.
   */
  async function confirmarEnvio(key) {
    if (desatualizado || !hydrated || state === "initial-upload" || (pausado && !envioLiberado)) return { ok: false, motivo: "sem-resposta" };
    // Revisão 2: não basta a chave estar fora da fila; uma gravação que não passou pela fila (antes de o ouvinte da
    // fachada ligar) também precisa subir. Conteúdo diferente da nuvem entra na fila antes do envio.
    if (!sessionConflicts.has(key) && !pending.has(key) && !localIgualNuvem(key)) markDirty(key);
    await flush();
    if (sessionConflicts.has(key)) return { ok: false, motivo: "conflito" };
    if (recusadasNaJuncao.delete(key)) return { ok: false, motivo: "conflito" };
    if (pending.has(key) || desatualizado || !localIgualNuvem(key)) return { ok: false, motivo: "sem-resposta" };
    return { ok: true };
  }

  return {
    hydrate, refresh, flush, markDirty, reconhecerZerado, markSpecialDirty: markEspecialDirty, status, afterInitialUpload, isApplyingRemote: () => applyingRemote,
    pausarParaRestauracao, cancelarPausaDeRestauracao, manterNuvemAposRestauracao, enviarDadosRestaurados, confirmarEnvio,
  };
}
