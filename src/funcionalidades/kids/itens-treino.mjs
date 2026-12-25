// Planeta Terrinha: o formato dos itens do treino (D3) e os BLOCOS de séries (relato de 23/12/2026 02:26). Regras puras.
// Cada item de kids_treinos.itens (jsonb, lista) é, hoje:
//   bloco:  { tipo: "bloco", series: 1..10, modo: "voltas" | "sequencia", exercicios: [exercício, ...] (1 a 8) }
//           modo "voltas" (o padrão): cada série é uma volta por todos os exercícios, na ordem (A, B, A, B, ...);
//           modo "sequencia": todas as séries de um exercício antes do próximo (A, A, ..., B, B, ...).
//   exercício (dentro do bloco): { exercicio_id, nome, medida: 'repeticoes' | 'segundos', quantidade }  (nome e medida
//           copiados, para o histórico ler sem juntar tabelas).
// E se lê também o que ficou gravado antes:
//   plano:  { exercicio_id, nome, medida, quantidade }  (até 24/12/2026) -> bloco de 1 exercício e 1 série;
//   antigo: { tipo, exercicio, repeticoes }  (a tela do Ricardo de antes) -> o exercício com medida 'repeticoes' e o
//           exercicio_id achado na biblioteca Kids pelo nome (sem diferenciar maiúscula e espaço; sem achar, null) ->
//           bloco de 1 exercício e 1 série.
// Ao salvar, grava só o bloco. O dado, as paradas e a missão contam BLOCOS (a k-ésima parada recebe o k-ésimo bloco).
import { MAX_BLOCOS, MAX_EXERCICIOS_POR_BLOCO, MAX_SERIES } from "./config/temporada-1.mjs";

export const MEDIDAS = Object.freeze(["repeticoes", "segundos"]);
export const MODOS = Object.freeze(["voltas", "sequencia"]);
export const chaveDoNome = (nome) => String(nome ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR");

const ehBloco = (item) => Boolean(item) && typeof item === "object" && item.tipo === "bloco";

/** Um exercício (novo ou antigo) no formato novo, ou null se não der para ler. */
export function itemLido(item, porNome = new Map()) {
  if (!item || typeof item !== "object" || ehBloco(item)) return null;
  if (typeof item.nome === "string" && MEDIDAS.includes(item.medida)) {
    const quantidade = Math.floor(Number(item.quantidade));
    if (!item.nome.trim() || !(quantidade >= 1)) return null;
    return { exercicio_id: typeof item.exercicio_id === "string" ? item.exercicio_id : null, nome: item.nome, medida: item.medida, quantidade };
  }
  if (typeof item.exercicio === "string" && item.exercicio.trim()) {
    const quantidade = Math.max(1, Math.floor(Number(item.repeticoes)) || 1);
    const nome = item.exercicio.replace(/\s+/g, " ").trim();
    return { exercicio_id: porNome.get(chaveDoNome(nome)) ?? null, nome, medida: "repeticoes", quantidade };
  }
  return null;
}

/** Séries lidas: inteiro dentro de 1..MAX_SERIES (o que vier fora fica na ponta). */
const seriesLidas = (n) => Math.min(MAX_SERIES, Math.max(1, Math.floor(Number(n)) || 1));

/** Um item do treino (bloco, plano ou antigo) como bloco; null se não der para ler (bloco sem exercício legível). */
export function blocoLido(item, porNome = new Map()) {
  if (ehBloco(item)) {
    const exercicios = (Array.isArray(item.exercicios) ? item.exercicios : []).map((e) => itemLido(e, porNome)).filter(Boolean);
    if (!exercicios.length) return null;
    return { tipo: "bloco", series: seriesLidas(item.series), modo: MODOS.includes(item.modo) ? item.modo : "voltas", exercicios };
  }
  const um = itemLido(item, porNome);
  return um ? { tipo: "bloco", series: 1, modo: "voltas", exercicios: [um] } : null;
}

/**
 * Os itens de um treino como BLOCOS (os que não dá para ler saem fora). É a leitura única: repositório (nuvem e
 * local), sessão, partida salva, histórico, fila e administração passam por aqui. `exercicios` = a biblioteca Kids.
 */
export function itensLidos(itens, exercicios = []) {
  const porNome = new Map();
  for (const e of exercicios || []) if (e && typeof e.id === "string") porNome.set(chaveDoNome(e.nome), e.id);
  return (Array.isArray(itens) ? itens : []).map((i) => blocoLido(i, porNome)).filter(Boolean);
}

/** Quantos exercícios há somando todos os blocos (para "5 exercícios no total"). */
export function totalDeExercicios(itens) {
  return itensLidos(itens).reduce((s, b) => s + b.exercicios.length, 0);
}

/**
 * Os itens CRUS de um treino (como o editor manda ou como estão no banco) podem ser salvos? null = sim; senão a
 * frase do que corrigir. Item plano ou antigo conta como bloco de 1 exercício e 1 série.
 */
export function erroDosBlocos(itens) {
  const lista = Array.isArray(itens) ? itens : [];
  if (!lista.length) return "O treino precisa de pelo menos 1 bloco.";
  if (lista.length > MAX_BLOCOS) return `O treino tem no máximo ${MAX_BLOCOS} blocos.`;
  for (const [i, item] of lista.entries()) {
    const n = i + 1;
    if (!ehBloco(item)) {
      if (!itemLido(item)) return `O bloco ${n} não dá para ler.`;
      continue;
    }
    const s = Number(item.series);
    if (!Number.isInteger(s) || s < 1 || s > MAX_SERIES) return `O bloco ${n} precisa de 1 a ${MAX_SERIES} séries.`;
    const ex = Array.isArray(item.exercicios) ? item.exercicios : [];
    if (!ex.length) return `O bloco ${n} não tem exercício. Ponha pelo menos 1 ou tire o bloco.`;
    if (ex.length > MAX_EXERCICIOS_POR_BLOCO) return `O bloco ${n} tem ${ex.length} exercícios: o máximo é ${MAX_EXERCICIOS_POR_BLOCO}.`;
    if (ex.some((e) => !itemLido(e))) return `O bloco ${n} tem um exercício que não dá para ler.`;
  }
  return null;
}

/** O treino (itens crus) usa o exercício? Pelo id ou pelo nome, no item plano, no antigo e DENTRO dos blocos. */
export function treinoUsaExercicio(itens, ex) {
  const nome = chaveDoNome(ex?.nome);
  const usa = (i) => Boolean(i) && typeof i === "object" && (
    (typeof i.exercicio_id === "string" && i.exercicio_id === ex?.id)
    || (typeof i.exercicio === "string" && chaveDoNome(i.exercicio) === nome));
  const usaDentro = (i) => Boolean(i) && typeof i === "object" && (usa(i) || (typeof i.nome === "string" && chaveDoNome(i.nome) === nome));
  return (Array.isArray(itens) ? itens : []).some((i) => (ehBloco(i) ? (Array.isArray(i.exercicios) ? i.exercicios : []).some(usaDentro) : usa(i)));
}

/** "10 repetições de Agachamento", "30 segundos de Prancha" (com o singular). */
export function textoQuantidade(item) {
  const q = Number(item?.quantidade) || 0;
  const unidade = item?.medida === "segundos" ? (q === 1 ? "segundo" : "segundos") : (q === 1 ? "repetição" : "repetições");
  return `${q} ${unidade} de ${item?.nome ?? ""}`;
}

/** "repetições" ou "segundos" (rótulo da medida). */
export const rotuloMedida = (medida) => (medida === "segundos" ? "segundos" : "repetições");

/** "A", "A e B", "A, B e C". */
const comE = (lista) => (lista.length <= 1 ? lista.join("") : `${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}`);

const vezes = (n) => `${n} ${n === 1 ? "vez" : "vezes"}`;
const voltas = (n) => `${n} ${n === 1 ? "volta" : "voltas"}`;

/**
 * A prévia do editor («A criança vai ler: …»), nas palavras da criança (voltas e vezes; «séries» fica só no editor):
 *   1 exercício: "10 repetições de Agachamento" (1 série) ou "3 voltas de 10 repetições de Agachamento";
 *   voltas:      "3 voltas. Em cada volta, nesta ordem: 10 repetições de Agachamento e 12 repetições de Flexão";
 *   sequência:   "Um exercício por vez: 10 repetições de Agachamento, 3 vezes; depois 12 repetições de Flexão, 3 vezes";
 *   1 série com 2 ou mais (os dois modos dão o mesmo; como antes): "1 série: 10 repetições de Agachamento e …".
 */
export function textoDoBloco(item) {
  const b = blocoLido(item);
  if (!b) return "";
  const partes = b.exercicios.map(textoQuantidade);
  if (partes.length === 1) return b.series === 1 ? partes[0] : `${voltas(b.series)} de ${partes[0]}`;
  if (b.series === 1) return `1 série: ${comE(partes)}`;
  if (b.modo === "sequencia") return `Um exercício por vez: ${partes.map((p) => `${p}, ${vezes(b.series)}`).join("; depois ")}`;
  return `${voltas(b.series)}. Em cada volta, nesta ordem: ${comE(partes)}`;
}

/** A sequência anda um exercício por vez? (só com 2 ou mais exercícios e 2 ou mais séries; senão, voltas) */
const porVez = (b) => b.modo === "sequencia" && b.exercicios.length >= 2 && b.series >= 2;

/**
 * Quantos passos (toques no botão) a criança dá no bloco («Circo dos 5 ajustes», item 1): 1 série = 1; voltas (ou um
 * exercício só) = séries; sequência = séries × exercícios. 0 = bloco que não dá para ler.
 */
export function numeroDePassos(item) {
  const b = blocoLido(item);
  if (!b) return 0;
  if (b.series === 1) return 1;
  return porVez(b) ? b.series * b.exercicios.length : b.series;
}

/** O passo lido: inteiro de 0 até o último; ausente ou inválido = 0 (o primeiro). */
export function passoValido(item, passo) {
  const n = numeroDePassos(item);
  return Number.isInteger(passo) && passo >= 0 && passo < n ? passo : 0;
}

/**
 * Um passo do bloco para a tela da criança: título, aviso, as linhas do bloco (na ordem), qual linha fica em destaque
 * (na sequência), o texto do botão e se este é o ÚLTIMO passo (só ele conclui a parada: «Acabei o bloco»).
 *   1 série: como antes ("10 repetições de Agachamento" e «Acabei o exercício»; com 2 ou mais, «Bloco: 1 volta»: o editor continua dizendo «séries»);
 *   voltas:  «Volta 1 de 3», «Faça os exercícios nesta ordem» e a lista; botão «Acabei a volta» (um exercício só:
 *            "Volta 1 de 3: 10 repetições de Agachamento");
 *   sequência: a lista com o exercício da vez em destaque e o título «Agachamento: vez 1 de 3»; botão «Acabei esta vez».
 */
export function passoDoBloco(item, passo) {
  const b = blocoLido(item);
  if (!b) return { titulo: null, aviso: null, linhas: [], destaque: null, botao: "Acabei o exercício", ultimo: true, passo: 0, total: 0 };
  const total = numeroDePassos(b);
  const k = passoValido(b, passo);
  const ultimo = k === total - 1;
  const linhas = b.exercicios.map(textoQuantidade);
  const um = b.exercicios.length === 1;
  const base = { destaque: null, ultimo, passo: k, total };
  if (b.series === 1) {
    return um ? { ...base, titulo: null, aviso: null, linhas, botao: "Acabei o exercício" }
      : { ...base, titulo: "Bloco: 1 volta", aviso: "Faça os exercícios nesta ordem", linhas, botao: "Acabei o bloco" };
  }
  if (porVez(b)) {
    const e = Math.floor(k / b.series);
    return { ...base, titulo: `${b.exercicios[e].nome}: vez ${(k % b.series) + 1} de ${b.series}`, aviso: null, linhas, destaque: e, botao: ultimo ? "Acabei o bloco" : "Acabei esta vez" };
  }
  const volta = `Volta ${k + 1} de ${b.series}`;
  const botao = ultimo ? "Acabei o bloco" : "Acabei a volta";
  if (um) return { ...base, titulo: null, aviso: null, linhas: [`${volta}: ${linhas[0]}`], botao };
  return { ...base, titulo: volta, aviso: "Faça os exercícios nesta ordem", linhas, botao };
}

/** Até 8 itens; com mais, os 8 primeiros e «…». */
const ate8 = (lista) => (lista.length > 8 ? [...lista.slice(0, 8), "…"] : lista).join(", ");

/**
 * A explicação dos dois modos no editor, com o exemplo do PRÓPRIO bloco («Circo dos 5 ajustes», item 4):
 *   voltas:    "Em voltas: Agachamento, Flexão, Agachamento, Flexão, Agachamento, Flexão";
 *   sequencia: "Um exercício por vez: Agachamento 3 vezes, depois Flexão 3 vezes";
 *   iguais:    com 1 série os dois jeitos dão o mesmo (o editor avisa embaixo).
 */
export function exemploDosModos(item) {
  const b = blocoLido(item);
  if (!b) return { voltas: "", sequencia: "", iguais: true };
  const nomes = b.exercicios.map((e) => e.nome);
  const emVoltas = Array.from({ length: b.series }, () => nomes).flat();
  return {
    voltas: `Em voltas: ${ate8(emVoltas)}`,
    sequencia: `Um exercício por vez: ${nomes.map((n) => `${n} ${vezes(b.series)}`).join(", depois ")}`,
    iguais: b.series === 1,
  };
}
