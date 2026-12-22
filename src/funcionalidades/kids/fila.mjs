// Planeta Terrinha: a fila de treinos de cada criança (D2). Regras puras, as mesmas na administração e no jogo.
//
// A fila NÃO guarda "concluído". Um item está concluído se e somente se existe uma sessão (kids_sessoes) com
// fila_item_id = id do item e resultado = 'concluida'. Assim não há campo para esquecer de gravar ou gravar duas vezes:
// abandonar não conclui (o mesmo item volta), e a mesma sessão lida duas vezes conta uma vez só.
// Próximo treino = o primeiro item da fila que não está concluído.
//
// Formato: fila = { crianca_id, itens: [{ id, treino_id }], versao } (a ordem do array é a ordem da fila).
// O Ricardo sobe, desce e tira só os itens NÃO concluídos; os concluídos ficam fixos no topo.

/** Ids dos itens de fila concluídos (sessão com resultado 'concluida' e fila_item_id). */
export function concluidos(sessoes) {
  const feitos = new Set();
  for (const s of sessoes || []) {
    if (s && s.resultado === "concluida" && typeof s.fila_item_id === "string" && s.fila_item_id) feitos.add(s.fila_item_id);
  }
  return feitos;
}

function itensDe(fila) {
  return Array.isArray(fila?.itens) ? fila.itens.filter((i) => i && typeof i.id === "string" && typeof i.treino_id === "string") : [];
}

/** Concluídos primeiro (na ordem em que estão), depois os pendentes (na ordem deles). */
function separar(fila, sessoes) {
  const feitos = concluidos(sessoes);
  const itens = itensDe(fila);
  return { feitos: itens.filter((i) => feitos.has(i.id)), abertos: itens.filter((i) => !feitos.has(i.id)) };
}

/** A fila como a tela mostra: [{ id, treino_id, estado: 'feito' | 'vez' | 'pendente' }]. */
export function estadoDaFila(fila, sessoes) {
  const { feitos, abertos } = separar(fila, sessoes);
  return [
    ...feitos.map((i) => ({ ...i, estado: "feito" })),
    ...abertos.map((i, k) => ({ ...i, estado: k === 0 ? "vez" : "pendente" })),
  ];
}

/** O próximo item da fila (o primeiro não concluído), ou null. */
export function proximoItem(fila, sessoes) {
  return separar(fila, sessoes).abertos[0] ?? null;
}

/** Quantos itens ainda não foram concluídos. */
export function pendentes(fila, sessoes) {
  return separar(fila, sessoes).abertos.length;
}

/** Sobe (delta -1) ou desce (delta +1) um item pendente entre os pendentes. Devolve { ok, itens } ou { ok: false, motivo }. */
export function moverItem(fila, sessoes, itemId, delta) {
  const { feitos, abertos } = separar(fila, sessoes);
  if (feitos.some((i) => i.id === itemId)) return { ok: false, motivo: "Treino concluído não sai do lugar." };
  const k = abertos.findIndex((i) => i.id === itemId);
  if (k < 0) return { ok: false, motivo: "Este treino não está mais na fila." };
  const destino = k + Math.sign(Number(delta) || 0);
  if (destino < 0) return { ok: false, motivo: feitos.length ? "Acima dele só há treino concluído." : "Ele já é o primeiro." };
  if (destino >= abertos.length || destino === k) return { ok: false, motivo: "Ele já é o último." };
  const novos = [...abertos];
  [novos[k], novos[destino]] = [novos[destino], novos[k]];
  return { ok: true, itens: [...feitos, ...novos] };
}

/** Tira um item pendente da fila. */
export function tirarItem(fila, sessoes, itemId) {
  const { feitos, abertos } = separar(fila, sessoes);
  if (feitos.some((i) => i.id === itemId)) return { ok: false, motivo: "Treino concluído não sai da fila." };
  if (!abertos.some((i) => i.id === itemId)) return { ok: false, motivo: "Este treino não está mais na fila." };
  return { ok: true, itens: [...feitos, ...abertos.filter((i) => i.id !== itemId)] };
}

/** Põe um treino no fim da fila, com um id novo de item (o mesmo treino pode entrar mais de uma vez). */
export function porNaFila(fila, treinoId, novoId) {
  return { ok: true, itens: [...itensDe(fila), { id: novoId, treino_id: treinoId }] };
}

/**
 * Avisos para o Ricardo (só na administração): 0 pendentes = "está sem treino" (vermelho, primeiro);
 * 1 = "tem apenas mais 1 treino"; 2 = "tem apenas mais 2 treinos". 3 ou mais: nada.
 */
export function avisos(criancas, filas, sessoes) {
  const filaDe = new Map((filas || []).map((f) => [f.crianca_id, f]));
  const lista = [];
  for (const c of criancas || []) {
    const n = pendentes(filaDe.get(c.id), sessoes);
    if (n === 0) lista.push({ crianca_id: c.id, nome: c.nome, pendentes: 0, nivel: "vermelho", texto: `${c.nome} está sem treino` });
    else if (n === 1) lista.push({ crianca_id: c.id, nome: c.nome, pendentes: 1, nivel: "ambar", texto: `${c.nome} tem apenas mais 1 treino` });
    else if (n === 2) lista.push({ crianca_id: c.id, nome: c.nome, pendentes: 2, nivel: "ambar", texto: `${c.nome} tem apenas mais 2 treinos` });
  }
  return lista.sort((a, b) => a.pendentes - b.pendentes || a.nome.localeCompare(b.nome));
}

/** Nomes das crianças que têm o treino num item PENDENTE da fila (para recusar arquivar o treino). */
export function filasComTreinoPendente(treinoId, filas, sessoes, criancas) {
  const nome = new Map((criancas || []).map((c) => [c.id, c.nome]));
  const nomes = [];
  for (const f of filas || []) {
    if (separar(f, sessoes).abertos.some((i) => i.treino_id === treinoId)) nomes.push(nome.get(f.crianca_id) ?? "uma criança");
  }
  return nomes.sort((a, b) => a.localeCompare(b));
}
