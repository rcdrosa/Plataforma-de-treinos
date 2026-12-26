// PostgREST FALSO das tabelas kids_* para os testes de navegador (ligado pelo supabase-falso-http.mjs com
// `dados.kids`). Guarda as linhas na memória do Node e responde como o PostgREST: GET com select/eq/order/limit,
// POST (insert e upsert com on_conflict + Prefer resolution), PATCH com eq e Prefer return=representation.
// DELETE é recusado (no banco real ninguém apaga linha do Kids).
// com006: false imita o banco SEM a atualização 006: as tabelas novas não existem (PGRST205), ler coluna nova dá
// 42703 e gravar coluna nova dá PGRST204, como o Supabase de verdade responde.
// `kids.falhar` (Set de "MÉTODO tabela", ex.: "GET kids_partidas_salvas"): esses pedidos respondem 503 (a rede caiu).
// 007 (supabase/migrations/007_kids_arquivar_excluir.sql): a coluna kids_praticantes.arquivado e as funções
// /rest/v1/rpc/kids_excluir_exercicio e kids_excluir_crianca, com as MESMAS recusas do SQL. com007: false (o padrão
// segue o com006) = a coluna não existe (42703/PGRST204) e as funções também não (PGRST202). "RPC <nome>" em falhar.
const CHAVE = { kids_praticantes: "id", kids_exercicios: "id", kids_treinos: "id", kids_filas: "crianca_id", kids_sessoes: "id", kids_partidas_salvas: "crianca_id", kids_lugares_reais: "id" };
const TABELAS_006 = new Set(["kids_exercicios", "kids_filas", "kids_partidas_salvas"]);
const COLUNAS_006 = { kids_treinos: ["arquivado"], kids_sessoes: ["resultado", "fila_item_id"] };
// com009: false (o padrão, o banco de hoje) = a tabela kids_lugares_reais não existe (PGRST205) e as colunas biomas e
// bau_pos também não (42703/PGRST204), como o Supabase de verdade responde antes da migração 009 (M-20261225-02).
const TABELAS_009 = new Set(["kids_lugares_reais"]);
const COLUNAS_009 = { kids_treinos: ["biomas"], kids_praticantes: ["bau_pos"] };
const PADRAO_006 = { kids_treinos: { arquivado: false }, kids_sessoes: { resultado: "concluida", fila_item_id: null }, kids_exercicios: { aposentado: false } };

export function criarKidsFalso({ com006 = true, com007 = com006, com009 = false, linhas = {} } = {}) {
  const tabelas = Object.fromEntries(Object.keys(CHAVE).map((t) => [t, (linhas[t] || []).map((l) => ({ ...l }))]));
  return { com006, com007, com009, tabelas, pedidos: [], falhar: new Set() };
}

const recusa = (message) => ({ status: 400, corpo: { code: "P0001", message } });
/** As duas funções do 007 (uma transação: ou apaga tudo, ou nada). */
function responderRpc(kids, nome, corpoTexto) {
  kids.pedidos.push(`RPC ${nome}`);
  if (kids.falhar?.has(`RPC ${nome}`)) return { status: 503, corpo: { message: "a rede caiu (teste)" } };
  if (!kids.com007 || !["kids_excluir_exercicio", "kids_excluir_crianca"].includes(nome)) return { status: 404, corpo: { code: "PGRST202", message: `Could not find the function public.${nome}(p_id) in the schema cache` } };
  let id;
  try { id = JSON.parse(corpoTexto || "{}").p_id; } catch { return { status: 400, corpo: { code: "PGRST102", message: "JSON inválido" } }; }
  const t = kids.tabelas;
  if (nome === "kids_excluir_exercicio") {
    const ex = t.kids_exercicios.find((e) => e.id === id && e.aposentado === true);
    if (!ex) return recusa("o exercício não existe ou não está aposentado");
    const usa = (i) => i && typeof i === "object" && (i.exercicio_id === id || (typeof i.exercicio === "string" && nomeChave(i.exercicio) === nomeChave(ex.nome)));
    if (t.kids_treinos.some((tr) => !tr.arquivado && Array.isArray(tr.itens) && tr.itens.some(usa))) return recusa("o exercício está num treino que não foi excluído");
    t.kids_exercicios = t.kids_exercicios.filter((e) => e.id !== id);
    return { status: 204, corpo: undefined };
  }
  if (!t.kids_praticantes.some((p) => p.id === id && p.arquivado === true)) return recusa("a criança não existe ou não está arquivada");
  t.kids_sessoes = t.kids_sessoes.filter((s) => s.praticante_id !== id);
  t.kids_filas = t.kids_filas.filter((f) => f.crianca_id !== id);
  t.kids_partidas_salvas = t.kids_partidas_salvas.filter((p) => p.crianca_id !== id);
  t.kids_praticantes = t.kids_praticantes.filter((p) => p.id !== id);
  return { status: 204, corpo: undefined };
}

const texto = (v) => (v === null || v === undefined ? "" : String(v));
const nomeChave = (n) => texto(n).trim().toLowerCase();

function filtros(url) {
  const f = [];
  for (const [k, v] of url.searchParams) {
    if (["select", "order", "limit", "on_conflict", "columns"].includes(k)) continue;
    const m = /^eq\.(.*)$/s.exec(v);
    if (m) f.push([k, m[1]]);
  }
  return f;
}
const passa = (linha, f) => f.every(([k, v]) => texto(linha[k]) === v);

/** Responde o pedido se for de uma tabela kids_* (devolve { status, corpo }); senão null. */
export function responderKids(kids, metodo, url, corpoTexto, cabecalhos = {}) {
  const rpc = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(url.pathname);
  if (rpc && rpc[1].startsWith("kids_") && metodo === "POST") return responderRpc(kids, rpc[1], corpoTexto);
  const m = /^\/rest\/v1\/(kids_[a-z_]+)$/.exec(url.pathname);
  if (!m || !(m[1] in CHAVE)) return null;
  const tabela = m[1];
  kids.pedidos.push(`${metodo} ${tabela}${url.search}`);
  if (kids.falhar?.has(`${metodo} ${tabela}`)) return { status: 503, corpo: { message: "a rede caiu (teste)" } };
  if (!kids.com006 && TABELAS_006.has(tabela)) return { status: 404, corpo: { code: "PGRST205", message: `Could not find the table 'public.${tabela}' in the schema cache` } };
  if (!kids.com009 && TABELAS_009.has(tabela)) return { status: 404, corpo: { code: "PGRST205", message: `Could not find the table 'public.${tabela}' in the schema cache` } };
  const novas = [...(kids.com006 ? [] : COLUNAS_006[tabela] || []), ...(!kids.com007 && tabela === "kids_praticantes" ? ["arquivado"] : []), ...(kids.com009 ? [] : COLUNAS_009[tabela] || [])];
  const linhas = kids.tabelas[tabela];
  const prefer = texto(Object.entries(cabecalhos).find(([k]) => k.toLowerCase() === "prefer")?.[1]);
  const f = filtros(url);

  if (metodo === "GET" || metodo === "HEAD") {
    const sel = texto(url.searchParams.get("select") || "*").split(",").map((s) => s.trim()).filter(Boolean);
    const ruim = sel.find((c) => novas.includes(c));
    if (ruim) return { status: 400, corpo: { code: "42703", message: `column ${tabela}.${ruim} does not exist` } };
    let saida = linhas.filter((l) => passa(l, f));
    const ordem = url.searchParams.get("order");
    if (ordem) { const [col, dir] = ordem.split("."); saida = saida.slice().sort((a, b) => texto(a[col]).localeCompare(texto(b[col])) * (dir === "desc" ? -1 : 1)); }
    const limite = Number(url.searchParams.get("limit"));
    if (limite > 0) saida = saida.slice(0, limite);
    if (!sel.includes("*")) saida = saida.map((l) => Object.fromEntries(sel.map((c) => [c, l[c] ?? null])));
    return { status: 200, corpo: structuredClone(saida) };
  }
  if (metodo === "DELETE") return { status: 403, corpo: { code: "42501", message: "permission denied (ninguém apaga linha do Kids)" } };

  let corpo;
  try { corpo = JSON.parse(corpoTexto || "null"); } catch { return { status: 400, corpo: { code: "PGRST102", message: "JSON inválido" } }; }
  const lista = Array.isArray(corpo) ? corpo : [corpo];
  for (const l of lista) {
    const ruim = Object.keys(l || {}).find((c) => novas.includes(c));
    if (ruim) return { status: 400, corpo: { code: "PGRST204", message: `Could not find the '${ruim}' column of '${tabela}' in the schema cache` } };
  }
  const representar = /return=representation/.test(prefer);

  if (metodo === "PATCH") {
    const mudadas = [];
    for (const l of linhas) if (passa(l, f)) { Object.assign(l, lista[0]); mudadas.push(l); }
    return representar ? { status: 200, corpo: structuredClone(mudadas) } : { status: 204, corpo: undefined };
  }
  if (metodo === "POST") {
    const chave = url.searchParams.get("on_conflict") || CHAVE[tabela];
    const ignorar = /resolution=ignore-duplicates/.test(prefer), juntar = /resolution=merge-duplicates/.test(prefer);
    const feitas = [];
    for (const l of lista) {
      const existente = linhas.find((x) => texto(x[chave]) === texto(l[chave]));
      if (existente) {
        if (ignorar) continue;
        if (juntar) { Object.assign(existente, l); feitas.push(existente); continue; }
        return { status: 409, corpo: { code: "23505", message: `duplicate key value violates unique constraint "${tabela}_pkey"` } };
      }
      if (tabela === "kids_exercicios" && linhas.some((x) => nomeChave(x.nome) === nomeChave(l.nome))) return { status: 409, corpo: { code: "23505", message: "duplicate key value violates unique constraint \"kids_exercicios_nome_unico\"" } };
      const nova = { ...(kids.com006 ? PADRAO_006[tabela] : {}), ...(kids.com007 && tabela === "kids_praticantes" ? { arquivado: false } : {}), ...(tabela === "kids_filas" || tabela === "kids_partidas_salvas" ? { versao: 1 } : {}), ...l, ...(tabela === "kids_sessoes" || tabela === "kids_praticantes" || tabela === "kids_exercicios" ? { criado_em: new Date().toISOString() } : {}) };
      linhas.push(nova); feitas.push(nova);
    }
    return representar ? { status: 201, corpo: structuredClone(feitas) } : { status: 201, corpo: undefined };
  }
  return { status: 405, corpo: { code: "PGRST000", message: `método ${metodo} não esperado` } };
}
