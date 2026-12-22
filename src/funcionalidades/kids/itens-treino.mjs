// Planeta Terrinha: o formato dos itens do treino (D3). Regras puras.
//   novo:   { exercicio_id, nome, medida: 'repeticoes' | 'segundos', quantidade }  (nome e medida copiados no item, para o
//           histórico ler sem juntar tabelas);
//   antigo: { tipo, exercicio, repeticoes }  (a tela do Ricardo de antes) -> lido como o novo, medida 'repeticoes', e o
//           exercicio_id achado na biblioteca Kids pelo nome (sem diferenciar maiúscula e espaço); sem achar, null.
// Ao salvar, grava só o formato novo.

export const MEDIDAS = Object.freeze(["repeticoes", "segundos"]);
export const chaveDoNome = (nome) => String(nome ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR");

/** Um item (novo ou antigo) no formato novo, ou null se não der para ler. */
export function itemLido(item, porNome = new Map()) {
  if (!item || typeof item !== "object") return null;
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

/** Os itens de um treino no formato novo (os que não dá para ler saem fora). `exercicios` = a biblioteca Kids. */
export function itensLidos(itens, exercicios = []) {
  const porNome = new Map();
  for (const e of exercicios || []) if (e && typeof e.id === "string") porNome.set(chaveDoNome(e.nome), e.id);
  return (Array.isArray(itens) ? itens : []).map((i) => itemLido(i, porNome)).filter(Boolean);
}

/** "10 repetições de Agachamento", "30 segundos de Prancha" (com o singular). */
export function textoQuantidade(item) {
  const q = Number(item?.quantidade) || 0;
  const unidade = item?.medida === "segundos" ? (q === 1 ? "segundo" : "segundos") : (q === 1 ? "repetição" : "repetições");
  return `${q} ${unidade} de ${item?.nome ?? ""}`;
}

/** "repetições" ou "segundos" (rótulo da medida). */
export const rotuloMedida = (medida) => (medida === "segundos" ? "segundos" : "repetições");
