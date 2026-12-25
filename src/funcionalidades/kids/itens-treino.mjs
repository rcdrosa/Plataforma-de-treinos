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

const series = (n) => `${n} ${n === 1 ? "série" : "séries"}`;
/** "A", "A e B", "A, B e C". */
const comE = (lista) => (lista.length <= 1 ? lista.join("") : `${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}`);

/**
 * O que a criança faz no bloco, numa frase:
 *   1 exercício: "10 repetições de Agachamento" (1 série, o texto de sempre) ou "3 séries de 10 repetições de Agachamento";
 *   voltas:      "3 séries. Em cada série: 10 repetições de Agachamento e 12 repetições de Flexão";
 *   sequência:   "3 séries de cada exercício, um por vez: 3 séries de 10 repetições de Agachamento; depois 3 séries de …";
 *   1 série com 2 ou mais (os dois modos dão o mesmo): "1 série: 10 repetições de Agachamento e 12 repetições de Flexão".
 */
export function textoDoBloco(item) {
  const b = blocoLido(item);
  if (!b) return "";
  const partes = b.exercicios.map(textoQuantidade);
  if (partes.length === 1) return b.series === 1 ? partes[0] : `${series(b.series)} de ${partes[0]}`;
  if (b.series === 1) return `1 série: ${comE(partes)}`;
  if (b.modo === "sequencia") return `${series(b.series)} de cada exercício, um por vez: ${partes.map((p) => `${series(b.series)} de ${p}`).join("; depois ")}`;
  return `${series(b.series)}. Em cada série: ${comE(partes)}`;
}

/** O bloco para a tela da criança: título, aviso do modo (com 2 ou mais exercícios) e uma linha por exercício, na ordem. */
export function partesDoBloco(item) {
  const b = blocoLido(item);
  if (!b) return { titulo: null, aviso: null, linhas: [] };
  if (b.exercicios.length === 1) return { titulo: null, aviso: null, linhas: [textoDoBloco(b)] };
  const linhas = b.exercicios.map(textoQuantidade);
  if (b.series === 1) return { titulo: "Bloco: 1 série", aviso: "Faça os exercícios nesta ordem", linhas };
  if (b.modo === "sequencia") return { titulo: `Bloco: ${series(b.series)} de cada exercício`, aviso: "Faça todas as séries de cada exercício antes de passar para o próximo", linhas: linhas.map((l) => `${series(b.series)} de ${l}`) };
  return { titulo: `Bloco: ${series(b.series)}`, aviso: "Em cada série, faça os exercícios nesta ordem", linhas };
}
