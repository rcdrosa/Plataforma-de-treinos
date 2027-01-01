// Item 1 (M-20261231-01, decisão D1 do Vinicius): junção por aluno (ou por id) quando este computador e a nuvem mudaram o
// MESMO documento desde a última vez em que estavam iguais (a "base").
//
// Para cada parte do documento compara base, local e nuvem:
//   - igual nos dois lados, ou só um lado mudou -> entra no resultado o que mudou;
//   - os dois mudaram a MESMA parte, de jeitos diferentes -> conflito verdadeiro: naquela "unidade" (o aluno, ou o item
//     com aquele id) a nuvem fica e o valor daqui vai para a fila (tela «Alterações guardadas neste computador»).
// Dentro de um aluno, os documentos que a conclusão de treino muda são juntados pelo conteúdo, para nenhum treino sumir:
//   frequência (datas, contadas como multiconjunto), conclusões do plano, cargas, XP do aluno (soma do que cada lado ganhou,
//   sem contar duas vezes a mesma recompensa), conquistas e recompensas conhecidas (união por id).
// Documento de valor único (perfil do administrador, marcadores, versão mínima) não tem regra: devolve null e o motor
// segue como antes (o valor daqui inteiro vai para a fila). Função pura: não lê nem grava o navegador.
import { PENDENTES_POR_NOME } from "../alunos/chave-aluno.mjs";
import { legitimateTotalXp, progressaoFromTotalXp, XP_RECOMPENSAS } from "../gamificacao/progressao-xp.mjs";

class Conflito extends Error {}
const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function estavel(v) {
  if (Array.isArray(v)) return `[${v.map(estavel).join(",")}]`;
  if (ehObjeto(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${estavel(v[k])}`).join(",")}}`;
  return v === undefined ? "~" : JSON.stringify(v) ?? "null";
}
const igual = (a, b) => estavel(a) === estavel(b);
const proprio = (obj, k) => (ehObjeto(obj) && Object.hasOwn(obj, k) ? obj[k] : undefined);

// «Usar esta versão» (revisor 1): a mesma junção, com o lado "local" sendo a versão guardada; o que os dois mudaram fica
// com a guardada (a pessoa escolheu), e o que só mudou depois (o outro lado) também entra.
let preferirLocal = false;
/** Três vias: se só um lado mudou (ou os dois do mesmo jeito), sem perguntar nada; senão `dentro` junta, ou é conflito. */
function tresVias(b, l, r, dentro) {
  if (igual(l, r)) return l;
  if (igual(l, b)) return r;
  if (igual(r, b)) return l;
  if (!dentro) { if (preferirLocal) return l; throw new Conflito(); }
  try { return dentro(b, l, r); }
  catch (error) { if (preferirLocal && error instanceof Conflito) return l; throw error; }
}
const atomico = (b, l, r) => tresVias(b, l, r, null);

/** Objeto campo a campo (campos sem regra são atômicos). Um lado removeu e o outro mudou: conflito. */
function objeto(campos = {}, padrao = atomico) {
  return (b, l, r) => tresVias(b, l, r, (b0, l0, r0) => {
    if (!ehObjeto(l0) || !ehObjeto(r0) || (b0 !== undefined && !ehObjeto(b0))) throw new Conflito();
    const out = {};
    const chaves = [...Object.keys(r0), ...Object.keys(l0).filter((k) => !Object.hasOwn(r0, k)), ...Object.keys(b0 || {}).filter((k) => !Object.hasOwn(r0, k) && !Object.hasOwn(l0, k))];
    for (const k of chaves) {
      const regra = Object.hasOwn(campos, k) ? campos[k] : padrao;
      const v = regra(proprio(b0, k), proprio(l0, k), proprio(r0, k));
      if (v !== undefined) out[k] = v;
    }
    return out;
  });
}

/** Conjunto de textos (ids): o da nuvem + o que entrou aqui − o que saiu daqui. Ordenado se os dois lados estavam. */
function conjunto(b, l, r) {
  return tresVias(b, l, r, (b0, l0, r0) => {
    const ok = (v) => v === undefined || (Array.isArray(v) && v.every((x) => typeof x === "string"));
    if (!ok(b0) || !Array.isArray(l0) || !Array.isArray(r0) || !ok(l0) || !ok(r0)) throw new Conflito();
    const base = new Set(b0 || []), local = new Set(l0);
    const out = r0.filter((x) => !(base.has(x) && !local.has(x)));
    for (const x of l0) if (!base.has(x) && !out.includes(x)) out.push(x);
    const ordenado = (v) => v.every((x, i) => i === 0 || v[i - 1] <= x);
    return ordenado(l0) && ordenado(r0) ? out.sort() : out;
  });
}

/** Lista sem id (datas da frequência, cargas, conclusões do plano): contada como multiconjunto pelo conteúdo. */
function multiconjunto(ordenar = null) {
  return (b, l, r) => tresVias(b, l, r, (b0, l0, r0) => {
    if ((b0 !== undefined && !Array.isArray(b0)) || !Array.isArray(l0) || !Array.isArray(r0)) throw new Conflito();
    const conta = (lista) => { const m = new Map(); for (const x of lista) { const k = estavel(x); m.set(k, (m.get(k) || 0) + 1); } return m; };
    if (b0 === undefined) {
      // sem base desta parte (os dois lados a criaram, ou a mudaram de nome para id do mesmo jeito): não dá para saber o
      // que é novo de cada lado. Cada item fica o MAIOR número de vezes que aparece num dos lados: nada conta em dobro.
      // (Duas conclusões de verdade no mesmo dia, nos dois lados, a frequência recupera pelo histórico: ver aConferir.)
      const cr = conta(r0), out = [...r0];
      for (const x of l0) { const k = estavel(x); if ((cr.get(k) || 0) > 0) cr.set(k, cr.get(k) - 1); else out.push(x); }
      return ordenar ? out.sort(ordenar) : out;
    }
    const cb = conta(b0 || []), cl = conta(l0);
    const out = [...r0];
    for (const [k, n] of cb) { // saiu daqui: sai do resultado (as últimas ocorrências)
      let sair = n - (cl.get(k) || 0);
      for (let i = out.length - 1; i >= 0 && sair > 0; i -= 1) if (estavel(out[i]) === k) { out.splice(i, 1); sair -= 1; }
    }
    const entrou = new Map([...cl].map(([k, n]) => [k, n - (cb.get(k) || 0)]));
    for (const x of l0) { const k = estavel(x); if ((entrou.get(k) || 0) > 0) { out.push(x); entrou.set(k, entrou.get(k) - 1); } }
    return ordenar ? out.sort(ordenar) : out;
  });
}

/** Lista de objetos por id. Itens sem id ou repetidos: não dá para juntar (conflito no nível de cima). */
function lista(idDe, item = atomico, unidade = null) {
  return (b, l, r) => tresVias(b, l, r, (b0, l0, r0) => {
    const indice = (v) => {
      if (v === undefined) return new Map();
      if (!Array.isArray(v)) throw new Conflito();
      const m = new Map();
      for (const x of v) { const id = idDe(x); if (typeof id !== "string" || !id || m.has(id)) throw new Conflito(); m.set(id, x); }
      return m;
    };
    const mb = indice(b0), ml = indice(l0), mr = indice(r0);
    const ids = [...mr.keys(), ...[...ml.keys()].filter((id) => !mr.has(id)), ...[...mb.keys()].filter((id) => !mr.has(id) && !ml.has(id))];
    const out = [];
    for (const id of ids) {
      const v = unidade ? unidade(id, mb.get(id), ml.get(id), mr.get(id), item) : item(mb.get(id), ml.get(id), mr.get(id));
      if (v !== undefined) out.push(v);
    }
    return out;
  });
}
/** Mapa por chave (id do aluno, id do treino...). */
function mapa(item = atomico, unidade = null) {
  return (b, l, r) => tresVias(b, l, r, (b0, l0, r0) => {
    if ((b0 !== undefined && !ehObjeto(b0)) || !ehObjeto(l0) || !ehObjeto(r0)) throw new Conflito();
    const out = {};
    const chaves = [...Object.keys(r0), ...Object.keys(l0).filter((k) => !Object.hasOwn(r0, k)), ...Object.keys(b0 || {}).filter((k) => !Object.hasOwn(r0, k) && !Object.hasOwn(l0, k))];
    for (const k of chaves) {
      const regra = typeof item === "function" && item.porChave ? item.porChave(k) : item;
      const v = unidade ? unidade(k, proprio(b0, k), proprio(l0, k), proprio(r0, k), regra) : regra(proprio(b0, k), proprio(l0, k), proprio(r0, k));
      if (v !== undefined) out[k] = v;
    }
    return out;
  });
}
/** Os dois lados criaram/mudaram: fica o que tem a menor chave (a data mais antiga). */
const primeiro = (chave) => (b, l, r) => tresVias(b, l, r, (b0, l0, r0) => {
  if (l0 === undefined || r0 === undefined) throw new Conflito();
  return String(chave(l0)) <= String(chave(r0)) ? l0 : r0;
});

// ---------- regras de dentro do aluno ----------
const valorRecompensa = (id) => {
  const fonte = /^xp-reward-v1:([a-z]+):/.exec(id)?.[1];
  if (fonte === "workout") return XP_RECOMPENSAS.workout;
  if (fonte === "automatic") return XP_RECOMPENSAS.automaticAchievement;
  if (fonte === "special") return XP_RECOMPENSAS.specialAchievement;
  throw new Conflito(); // recompensa de tipo desconhecido nos dois lados: não dá para somar com segurança
};
const CAMPOS_XP = ["level", "xpBalance", "xpTotal"];
const xpDe = (p) => Object.fromEntries(CAMPOS_XP.map((k) => [k, proprio(p, k)]));
/** Perfil do aluno: campos um a um; o XP soma o que cada lado ganhou desde a base (nível e saldo saem do total). */
function perfilAluno(b, l, r) {
  return tresVias(b, l, r, (b0, l0, r0) => {
    if (!ehObjeto(l0) || !ehObjeto(r0)) throw new Conflito();
    const semXp = (p) => (ehObjeto(p) ? Object.fromEntries(Object.entries(p).filter(([k]) => !CAMPOS_XP.includes(k))) : p);
    const resto = objeto({ xpRewardIds: conjunto, activeSpecialXpRewardIds: conjunto })(semXp(b0), semXp(l0), semXp(r0));
    let xp;
    if (igual(xpDe(l0), xpDe(b0))) xp = xpDe(r0);
    else if (igual(xpDe(r0), xpDe(b0))) xp = xpDe(l0);
    else {
      const base = new Set(proprio(b0, "xpRewardIds") || []), daqui = new Set(proprio(l0, "xpRewardIds") || []);
      const dosDois = (proprio(r0, "xpRewardIds") || []).filter((id) => !base.has(id) && daqui.has(id));
      // conquista especial que já existia na base e os dois lados ligaram (ou desligaram): o valor dela conta uma vez só
      const ativos = (p) => new Set(proprio(p, "activeSpecialXpRewardIds") || []);
      const ab = ativos(b0), al = ativos(l0), ar = ativos(r0);
      const ligadaNosDois = [...al].filter((id) => base.has(id) && !ab.has(id) && ar.has(id));
      const desligadaNosDois = [...ab].filter((id) => !al.has(id) && !ar.has(id));
      const repetido = dosDois.reduce((soma, id) => soma + valorRecompensa(id), 0)
        + ligadaNosDois.reduce((soma, id) => soma + valorRecompensa(id), 0) - desligadaNosDois.reduce((soma, id) => soma + valorRecompensa(id), 0);
      const total = legitimateTotalXp(r0) + (legitimateTotalXp(l0) - legitimateTotalXp(b0 || {})) - repetido;
      if (!Number.isFinite(total) || total < 0) throw new Conflito();
      const p = progressaoFromTotalXp(total);
      xp = { level: p.level, xpBalance: p.xpBalance, xpTotal: p.totalXp };
    }
    const out = { ...resto };
    for (const k of CAMPOS_XP) if (xp[k] !== undefined) out[k] = xp[k];
    return out;
  });
}
const porData = (a, b) => String(a).localeCompare(String(b));
const cargaMaisNovaPrimeiro = (a, b) => String(b?.date ?? "").localeCompare(String(a?.date ?? "")) || String(b?.recordedAt ?? "").localeCompare(String(a?.recordedAt ?? ""));
const planoCiclo = objeto({ completed: multiconjunto(), workoutSnapshots: mapa(atomico) });
const itemConquista = (b, l, r) => tresVias(b, l, r, (b0, l0, r0) => {
  if (!ehObjeto(l0) || !ehObjeto(r0)) throw new Conflito();
  return String(l0.earnedAt ?? "") <= String(r0.earnedAt ?? "") ? l0 : r0; // o mesmo item ganho nos dois: vale a data mais antiga
});
const inventario = objeto({ items: lista((x) => x?.id, itemConquista), firstEarnedAt: primeiro((v) => v) });
const eventoAviso = (b, l, r) => tresVias(b, l, r, (b0, l0, r0) => {
  if (!ehObjeto(l0) || !ehObjeto(r0)) throw new Conflito();
  if (l0.state === "acknowledged" && r0.state !== "acknowledged") return l0; // visto num lado: fica visto
  return r0;
});
const perfilAvisos = objeto({ knownEventIds: conjunto, events: lista((e) => e?.eventId, eventoAviso) });
const perfilRecompensas = objeto({ sources: objeto({}, objeto({ knownIds: conjunto })) });

/** Mapa por aluno, com pendentesPorNome (registros sem aluno, por nome) juntado do mesmo jeito por dentro. */
function porAluno(item) {
  const regra = (b, l, r) => item(b, l, r);
  regra.porChave = (k) => (k === PENDENTES_POR_NOME ? mapa(item) : item);
  return regra;
}

// ---------- número de remoção (F4): nunca o mesmo número em dois alunos ----------
const PADRAO_ROTULO_REMOVIDO = /^Aluno removido (\d{3,})$/;
const numeroValido = (v) => Number.isInteger(v) && v > 0;
function numerosDoAluno(perfil) {
  if (!ehObjeto(perfil)) return [];
  const numeros = [];
  if (numeroValido(perfil.removedNumber)) numeros.push(perfil.removedNumber);
  if (numeroValido(perfil.removedNumberReserved)) numeros.push(perfil.removedNumberReserved);
  const achado = typeof perfil.name === "string" ? PADRAO_ROTULO_REMOVIDO.exec(perfil.name) : null;
  if (achado) numeros.push(Number(achado[1]));
  return numeros;
}
/**
 * A reserva do número de remoção (removedNumberReserved) usa a versão da lista na nuvem como trava: só um computador
 * reserva cada número. Juntar as duas listas não pode juntar duas reservas do mesmo número: a reserva que veio daqui
 * (diferente da reserva desse aluno na nuvem) e repete o número de outro aluno volta à da nuvem. A exclusão vê o
 * conflito e, ao repetir, reserva o próximo número. Devolve { lista, recusadas: [ids] }.
 */
export function semReservaRepetida(lista, nuvem) {
  if (!Array.isArray(lista)) return { lista, recusadas: [] };
  const daNuvem = new Map((Array.isArray(nuvem) ? nuvem : []).filter(ehObjeto).map((x) => [x.id, x]));
  const recusadas = [];
  let atual = lista;
  for (const perfil of lista) {
    if (!ehObjeto(perfil) || !numeroValido(perfil.removedNumberReserved)) continue;
    const naNuvem = daNuvem.get(perfil.id);
    if (naNuvem && naNuvem.removedNumberReserved === perfil.removedNumberReserved) continue;
    const usados = atual.filter((x) => ehObjeto(x) && x.id !== perfil.id).flatMap(numerosDoAluno);
    if (!usados.includes(perfil.removedNumberReserved)) continue;
    const sem = { ...perfil };
    delete sem.removedNumberReserved;
    const volta = naNuvem && numeroValido(naNuvem.removedNumberReserved) && !usados.includes(naNuvem.removedNumberReserved)
      ? { ...sem, removedNumberReserved: naNuvem.removedNumberReserved } : sem;
    atual = atual.map((x) => (x === perfil ? volta : x));
    recusadas.push(perfil.id);
  }
  return { lista: atual, recusadas };
}

/**
 * Onde ficam as "unidades" de cada documento (o que vai inteiro para a fila num conflito verdadeiro):
 * colecao "lista" (por idDe) ou "mapa" (por chave), na raiz ou num campo (`campo`); `porAluno`: a unidade é um aluno.
 */
export const REGRAS_JUNCAO = Object.freeze({
  "terra-alunos": { colecao: "lista", idDe: (x) => x?.id, item: perfilAluno, porAluno: true, depois: semReservaRepetida },
  "terra-treinadores-v1": { colecao: "lista", idDe: (x) => x?.id, item: objeto({ practitionerIds: conjunto, practitionerIdsArquivados: conjunto }) },
  "terra-exercicios-catalogo": { colecao: "lista", idDe: (x) => x?.id, item: atomico },
  "terra-exercicios-quarentena-v1": { colecao: "lista", idDe: (x) => x?.exercise?.id, item: atomico },
  "terra-exercicios-filtros-v1": { colecao: "mapa", item: lista((x) => x?.id, atomico) },
  "terra-exercicios-notas": { colecao: "mapa", item: atomico },
  "terra-biblioteca-treinos": { colecao: "lista", idDe: (x) => x?.id, item: atomico },
  "terra-treinos-quarentena-v1": { colecao: "lista", idDe: (x) => x?.workout?.id, item: atomico },
  "terra-treinos-arquivados-v1": { colecao: "mapa", item: atomico },
  "terra-planos-ciclo": { colecao: "mapa", item: porAluno(planoCiclo), porAluno: true },
  // contagem: datas iguais acrescentadas dos dois lados podem ser DUAS conclusões (Chrome e Firefox no mesmo dia) ou a
  // MESMA transformação (migração nome -> id feita nos dois). A junção não conta em dobro e devolve o aluno em `aConferir`:
  // o motor confere a frequência pelo histórico (registro por registro, com id) quando ele chega.
  "terra-registro-frequencia": { colecao: "mapa", item: porAluno(multiconjunto(porData)), porAluno: true, contagem: true },
  "terra-exercicios-cargas": { colecao: "mapa", item: porAluno(mapa(multiconjunto(cargaMaisNovaPrimeiro))), porAluno: true },
  "terra-exercicios-substituicoes": { colecao: "mapa", item: porAluno(lista((x) => x?.id, atomico)), porAluno: true },
  "terra-conquistas-catalogo-v1": { campo: "definitions", colecao: "lista", idDe: (x) => x?.id, item: atomico },
  "terra-conquistas-ativacoes-v1": { campo: "activations", colecao: "lista", idDe: (x) => x?.practitionerId, item: primeiro((a) => `${a?.activationCivilDate}|${a?.createdAt}`), porAluno: true },
  "terra-conquistas-ativacoes-teste-v1": { campo: "activations", colecao: "lista", idDe: (x) => x?.practitionerId, item: primeiro((a) => `${a?.activatedAt}`), porAluno: true },
  "terra-conquistas-inventario-v1": { campo: "inventories", colecao: "lista", idDe: (x) => x?.practitionerId, item: inventario, porAluno: true },
  "terra-conquistas-notificacoes-v1": { campo: "profiles", colecao: "lista", idDe: (x) => x?.practitionerId, item: perfilAvisos, porAluno: true },
  "terra-xp-recompensas-v1": { campo: "profiles", colecao: "lista", idDe: (x) => x?.practitionerId, item: perfilRecompensas, porAluno: true },
});
export const temRegraDeJuncao = (key) => Object.hasOwn(REGRAS_JUNCAO, key);

function lerJson(raw) {
  if (typeof raw !== "string") return { ok: false };
  try { return { ok: true, valor: JSON.parse(raw) }; } catch { return { ok: false }; }
}

/**
 * Junta o documento `key`: base (último valor igual à nuvem), local (este computador) e nuvem, os três como texto do
 * localStorage. Devolve { raw, conflitos: [{ unidade, local }] } (local undefined = a unidade foi removida aqui) ou null
 * (sem regra, texto ilegível, ou formato que não dá para juntar: o motor segue como antes).
 */
export function juntarDocumento(key, baseRaw, localRaw, nuvemRaw) {
  if (!temRegraDeJuncao(key)) return null;
  // baseRaw null: a nuvem não tinha o documento (os dois lados o criaram): a base é "vazia" e a junção é a união
  const b = baseRaw === null ? { ok: true, valor: undefined } : lerJson(baseRaw), l = lerJson(localRaw), r = lerJson(nuvemRaw);
  if (!b.ok || !l.ok || !r.ok) return null;
  const regra = REGRAS_JUNCAO[key], conflitos = [];
  const unidade = (id, vb, vl, vr, item) => {
    try { return item(vb, vl, vr); }
    catch (error) {
      if (!(error instanceof Conflito)) throw error;
      conflitos.push({ unidade: id, local: vl, base: vb });
      return vr; // conflito verdadeiro: a nuvem fica; o daqui vai para a fila
    }
  };
  const colecao = regra.colecao === "lista" ? lista(regra.idDe, regra.item, unidade) : mapa(regra.item, unidade);
  const raiz = regra.campo ? objeto({ [regra.campo]: colecao }) : colecao;
  try {
    let valor = raiz(b.valor, l.valor, r.valor), reservasRecusadas = [];
    if (regra.depois) ({ lista: valor, recusadas: reservasRecusadas } = regra.depois(valor, r.valor));
    // unidades que os dois lados mudaram do MESMO jeito (só nos documentos de contagem): ver `contagem` acima
    const aConferir = [];
    if (regra.contagem && regra.colecao === "mapa" && !regra.campo && ehObjeto(l.valor) && ehObjeto(r.valor)) {
      for (const id of Object.keys(l.valor)) {
        if (id === PENDENTES_POR_NOME) continue;
        const vb = proprio(b.valor, id), vr = proprio(r.valor, id);
        // iguais dos dois lados, ou os dois sem base desta parte (a junção pela maior contagem pode ter juntado duas
        // conclusões de verdade do mesmo dia): o motor confere pelo histórico (só acrescenta)
        if ((igual(l.valor[id], vr) && !igual(l.valor[id], vb)) || (vb === undefined && vr !== undefined && !igual(l.valor[id], vr))) aConferir.push(id);
      }
    }
    return { raw: JSON.stringify(valor), conflitos, aConferir, reservasRecusadas };
  } catch (error) {
    if (error instanceof Conflito) return null;
    throw error;
  }
}

/** A unidade `id` dentro do documento já lido (undefined: não está nele). */
function unidadeEm(regra, raiz, id) {
  const colecao = regra.campo ? proprio(raiz, regra.campo) : raiz;
  if (regra.colecao === "lista") return Array.isArray(colecao) ? colecao.find((x) => regra.idDe(x) === id) : undefined;
  return proprio(colecao, id);
}
/** E1: a unidade `id` como está no documento atual: { ok, valor } (valor undefined: não está nele; ok false: não dá para ler). */
export function lerUnidade(key, atualRaw, id) {
  if (!temRegraDeJuncao(key)) return { ok: false };
  const atual = lerJson(atualRaw);
  return atual.ok ? { ok: true, valor: unidadeEm(REGRAS_JUNCAO[key], atual.valor, id) } : { ok: false };
}

/**
 * Revisor 1: «Usar esta versão» de uma unidade com a base guardada: junta base × guardada × atual, com a guardada
 * vencendo onde as duas mudaram. O que mudou depois na unidade (neste ou no outro computador) e a guardada não mexeu
 * fica. Aluno anonimizado ("excluir de vez") vai inteiro, sem juntar (nada do nome volta). Devolve o texto novo ou null.
 */
export function aplicarUnidadeGuardada(key, atualRaw, id, base, guardado) {
  if (!temRegraDeJuncao(key)) return null;
  const atual = atualRaw === null ? { ok: true, valor: undefined } : lerJson(atualRaw);
  if (!atual.ok) return null;
  const regra = REGRAS_JUNCAO[key];
  const corrente = unidadeEm(regra, atual.valor, id);
  const anonimizado = key === "terra-alunos" && ehObjeto(guardado) && numeroValido(guardado.removedNumber);
  let valor = guardado;
  if (!anonimizado && corrente !== undefined && guardado !== undefined) {
    const item = typeof regra.item === "function" && regra.item.porChave ? regra.item.porChave(id) : regra.item;
    preferirLocal = true;
    try { valor = item(base, guardado, corrente); } finally { preferirLocal = false; }
  }
  return trocarUnidade(key, atualRaw, id, valor);
}

/**
 * «Usar esta versão» de uma unidade guardada: põe `valor` (undefined = remover) no lugar da unidade `id` do documento atual.
 * Devolve o texto novo, ou null se o documento atual não tem o formato esperado.
 */
export function trocarUnidade(key, atualRaw, id, valor) {
  if (!temRegraDeJuncao(key)) return null;
  const atual = atualRaw === null ? { ok: true, valor: undefined } : lerJson(atualRaw);
  if (!atual.ok) return null;
  const regra = REGRAS_JUNCAO[key];
  const raiz = atual.valor === undefined ? (regra.campo ? {} : regra.colecao === "lista" ? [] : {}) : atual.valor;
  const colecaoAtual = regra.campo ? proprio(raiz, regra.campo) ?? (regra.colecao === "lista" ? [] : {}) : raiz;
  let nova;
  if (regra.colecao === "lista") {
    if (!Array.isArray(colecaoAtual)) return null;
    const i = colecaoAtual.findIndex((x) => regra.idDe(x) === id);
    nova = [...colecaoAtual];
    if (valor === undefined) { if (i >= 0) nova.splice(i, 1); }
    else if (i >= 0) nova[i] = valor; else nova.push(valor);
  } else {
    if (!ehObjeto(colecaoAtual)) return null;
    nova = { ...colecaoAtual };
    if (valor === undefined) delete nova[id]; else nova[id] = valor;
  }
  if (!regra.campo) return JSON.stringify(nova);
  if (!ehObjeto(raiz)) return null;
  return JSON.stringify({ ...raiz, [regra.campo]: nova });
}
