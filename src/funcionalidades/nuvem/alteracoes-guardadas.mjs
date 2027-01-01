// Item 1.3 (M-20261231-01): a tela «Alterações guardadas neste computador» (Segurança dos dados) lê e mexe na fila de
// conflitos (queue.conflicts, dentro de terra-nuvem-fila-v1). Cada item é uma alteração deste computador que não entrou na
// nuvem porque outro computador mudou a mesma parte antes:
//   - item com `id`: uma unidade (um aluno, ou um item com aquele id) de um documento juntado (juncao-documentos.mjs);
//   - item sem `id` (fila antiga, ou documento de valor único): o documento inteiro.
// «Usar esta versão» grava o valor guardado por cima do atual pela fachada (appStorage: a nuvem recebe) e tira o item da
// fila. «Descartar» só tira o item. Os dois exigem duas confirmações (a segunda com o nome do documento digitado).
// A fila é lida e regravada na hora (sem cópia velha); o motor junta a fila guardada com a dele (Item 2).
import { FILA_NUVEM_KEY as SYNC_QUEUE_KEY_FILA } from "./exclusoes-historico.mjs";
import { aplicarUnidadeGuardada, lerUnidade, REGRAS_JUNCAO, semReservaRepetida, temRegraDeJuncao, trocarUnidade } from "./juncao-documentos.mjs";

const RESUMO_MAX = 140;
const ATUAL_INDISPONIVEL = "versão atual indisponível";
const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function lerFila(storage) {
  try { const v = JSON.parse(storage.getItem(SYNC_QUEUE_KEY_FILA) ?? "null"); return ehObjeto(v) ? v : null; } catch { return null; }
}
function cyrb(texto) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i += 1) { const c = texto.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  return ((h1 ^ h2) >>> 0).toString(36);
}
/** Identidade estável de um item da fila (não depende da posição). */
export function idAlteracao(c) { return `${c?.key ?? ""}|${c?.id ?? ""}|${c?.at ?? ""}|${cyrb(String(c?.localValue ?? ""))}`; }

function nomesDosAlunos(storage) {
  try { const v = JSON.parse(storage.getItem("terra-alunos") ?? "[]"); return new Map((Array.isArray(v) ? v : []).filter((a) => typeof a?.id === "string").map((a) => [a.id, String(a.name ?? "")])); } catch { return new Map(); }
}
/** Nome do documento na tela (quem não conhece as chaves lê isto; a chave aparece só para a confirmação digitada). */
export const NOMES_DOCUMENTO = Object.freeze({
  "terra-alunos": "Cadastro do aluno",
  "terra-treinadores-v1": "Professores",
  "terra-exercicios-catalogo": "Exercícios",
  "terra-exercicios-quarentena-v1": "Exercícios aposentados",
  "terra-exercicios-filtros-v1": "Filtros de exercícios",
  "terra-exercicios-notas": "Notas dos exercícios",
  "terra-biblioteca-treinos": "Treinos",
  "terra-treinos-quarentena-v1": "Treinos ocultos",
  // outra lista: a cópia de cada treino já removido, que mantém as prescrições antigas (operacoes-treino.mjs)
  "terra-treinos-arquivados-v1": "Treinos arquivados",
  "terra-planos-ciclo": "Plano de treino",
  "terra-registro-frequencia": "Frequência",
  "terra-exercicios-cargas": "Cargas",
  "terra-exercicios-substituicoes": "Trocas de exercício",
  "terra-conquistas-catalogo-v1": "Conquistas",
  "terra-conquistas-ativacoes-v1": "Conquistas do aluno",
  "terra-conquistas-ativacoes-teste-v1": "Conquistas do aluno (teste)",
  "terra-conquistas-inventario-v1": "Conquistas do aluno",
  "terra-conquistas-notificacoes-v1": "Avisos de conquista",
  "terra-xp-recompensas-v1": "XP do aluno",
  "terra-perfil-administrador-v1": "Perfil do administrador",
});
// campos que a tela mostra pelo nome; o resto do valor não aparece no resumo (PIN e senhas nunca aparecem)
const CAMPOS = [["name", "Nome"], ["nickname", "Apelido"], ["level", "Nível"], ["xpTotal", "XP total"], ["totalCycles", "Ciclos"], ["completed", "Treinos concluídos"], ["workoutIds", "Treinos no plano"], ["load", "Carga"], ["date", "Data"]];
const OCULTOS = /pin|senha|password|secret|token/i;
const dataBr = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10).split("-").reverse().join("/") : v);
function valorCurto(v) {
  if (Array.isArray(v)) return v.every((x) => typeof x === "string") ? v.map(dataBr).join(", ") : String(v.length);
  if (ehObjeto(v)) return null;
  return String(dataBr(v));
}
/** O resumo legível de um valor já lido: a MESMA função para a versão guardada e para a que vale agora (E1). */
function resumoValor(key, v) {
  let texto;
  if (Array.isArray(v)) texto = v.length === 0 ? "Lista vazia" : v.every((x) => typeof x === "string") ? `Datas: ${v.map(dataBr).join(", ")}` : (() => {
    const nomes = v.filter((x) => ehObjeto(x) && typeof x.name === "string").map((x) => x.name);
    const qtd = `${v.length} ${v.length === 1 ? "item" : "itens"}`;
    return nomes.length ? `${qtd}: ${nomes.join(", ")}` : qtd;
  })();
  else if (ehObjeto(v)) {
    const partes = [];
    for (const [campo, rotulo] of CAMPOS) {
      if (!Object.hasOwn(v, campo) || OCULTOS.test(campo)) continue;
      const curto = valorCurto(v[campo]);
      if (curto !== null && curto !== "") partes.push(`${rotulo}: ${curto}`);
    }
    const outros = Object.keys(v).filter((k) => !OCULTOS.test(k) && !CAMPOS.some(([campo]) => campo === k)).length;
    texto = partes.length ? partes.join(" · ") : `${outros} ${outros === 1 ? "informação" : "informações"}`;
  } else texto = OCULTOS.test(String(key)) ? "Valor guardado" : String(v);
  return texto.length > RESUMO_MAX ? `${texto.slice(0, RESUMO_MAX - 1)}…` : texto;
}

function resumo(c) {
  if (c.removido) return "Removido neste computador";
  try { return resumoValor(c.key, JSON.parse(String(c.localValue ?? ""))); } catch { return "Versão deste computador (texto)"; }
}
/** E1: o que vale agora (neste computador, igual à nuvem) na mesma parte do item guardado. */
function resumoAtual(storage, c) {
  const raw = storage.getItem(c.key);
  if (c.id !== undefined && c.id !== null) {
    const atual = lerUnidade(c.key, raw, c.id);
    if (!atual.ok) return ATUAL_INDISPONIVEL;
    return atual.valor === undefined ? "Não existe na versão atual" : resumoValor(c.key, atual.valor);
  }
  if (raw === null) return ATUAL_INDISPONIVEL;
  try { return resumoValor(c.key, JSON.parse(raw)); } catch { return ATUAL_INDISPONIVEL; }
}

/** A lista da tela: { id, documento, unidade, alunoId, aluno, hora, resumo, resumoAtual, inteiro } (vazia sem itens ou sem fila legível). */
export function alteracoesGuardadas(storage) {
  const fila = lerFila(storage);
  const itens = Array.isArray(fila?.conflicts) ? fila.conflicts.filter((c) => ehObjeto(c) && typeof c.key === "string") : [];
  const nomes = nomesDosAlunos(storage);
  return itens.map((c) => {
    const temUnidade = c.id !== undefined && c.id !== null;
    const porAluno = temUnidade && temRegraDeJuncao(c.key) && REGRAS_JUNCAO[c.key].porAluno === true;
    const alunoId = porAluno ? String(c.id) : null;
    return {
      id: idAlteracao(c), documento: c.key, titulo: Object.hasOwn(NOMES_DOCUMENTO, c.key) ? NOMES_DOCUMENTO[c.key] : c.key, unidade: temUnidade ? String(c.id) : null, alunoId,
      aluno: alunoId ? (nomes.get(alunoId) || alunoId) : null, hora: typeof c.at === "string" ? c.at : null, resumo: resumo(c), resumoAtual: resumoAtual(storage, c), inteiro: !temUnidade,
    };
  });
}

function tirarDaFila(storage, id) {
  const fila = lerFila(storage);
  if (!fila || !Array.isArray(fila.conflicts)) return false;
  const conflicts = fila.conflicts.filter((c) => idAlteracao(c) !== id);
  if (conflicts.length === fila.conflicts.length) return false;
  try { storage.setItem(SYNC_QUEUE_KEY_FILA, JSON.stringify({ ...fila, conflicts })); return true; } catch { return false; }
}

/**
 * «Usar esta versão»: o valor guardado vai por cima do atual (só a unidade, quando o item é de uma unidade; o documento
 * inteiro, quando não é). `fachada` é o appStorage (avisa a nuvem). Exige { confirmado: true } e o nome do documento
 * digitado igual (`chaveDigitada`), como «Descartar». Devolve { ok } ou { ok: false, motivo }.
 */
export function usarAlteracaoGuardada(fachada, id, { confirmado = false, chaveDigitada = "" } = {}) {
  const fila = lerFila(fachada);
  const item = Array.isArray(fila?.conflicts) ? fila.conflicts.find((c) => idAlteracao(c) === id) : null;
  if (!item) return { ok: false, motivo: "nao-encontrado" };
  if (confirmado !== true) return { ok: false, motivo: "falta-confirmar" };
  if (String(chaveDigitada).trim() !== item.key) return { ok: false, motivo: "nome-diferente" };
  let novo;
  if (item.id !== undefined && item.id !== null) {
    let valor;
    if (!item.removido) { try { valor = JSON.parse(item.localValue); } catch { return { ok: false, motivo: "valor-ilegivel" }; } }
    // revisor 1: com a base da parte guardada, aplica só o que a versão guardada mudou (o que mudou depois fica)
    let base;
    if (item.temBase === true && typeof item.baseUnidade === "string") { try { base = JSON.parse(item.baseUnidade); } catch { return { ok: false, motivo: "valor-ilegivel" }; } }
    novo = item.temBase === true
      ? aplicarUnidadeGuardada(item.key, fachada.getItem(item.key), item.id, base, item.removido ? undefined : valor)
      : trocarUnidade(item.key, fachada.getItem(item.key), item.id, item.removido ? undefined : valor);
    if (novo === null) return { ok: false, motivo: "documento-ilegivel" };
  } else {
    if (typeof item.localValue !== "string") return { ok: false, motivo: "valor-ilegivel" };
    novo = item.localValue;
  }
  // a reserva do número de remoção nunca fica repetida (outro aluno pode ter reservado o mesmo número depois)
  if (item.key === "terra-alunos") {
    try {
      const atual = JSON.parse(fachada.getItem(item.key) ?? "[]");
      novo = JSON.stringify(semReservaRepetida(JSON.parse(novo), atual).lista);
    } catch { return { ok: false, motivo: "documento-ilegivel" }; }
  }
  try { fachada.setItem(item.key, novo); } catch { return { ok: false, motivo: "sem-espaco" }; }
  if (!tirarDaFila(fachada, id)) return { ok: false, motivo: "fila" };
  return { ok: true };
}

/** «Descartar»: exige { confirmado: true } e o nome do documento digitado igual (`chaveDigitada`). */
export function descartarAlteracaoGuardada(storage, id, { confirmado = false, chaveDigitada = "" } = {}) {
  const item = alteracoesGuardadas(storage).find((x) => x.id === id);
  if (!item) return { ok: false, motivo: "nao-encontrado" };
  if (confirmado !== true) return { ok: false, motivo: "falta-confirmar" };
  if (String(chaveDigitada).trim() !== item.documento) return { ok: false, motivo: "nome-diferente" };
  return tirarDaFila(storage, id) ? { ok: true } : { ok: false, motivo: "fila" };
}
