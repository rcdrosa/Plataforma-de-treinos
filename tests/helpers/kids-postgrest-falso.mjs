// PostgREST FALSO das tabelas kids_* para os testes de navegador (ligado pelo supabase-falso-http.mjs com
// `dados.kids`). Guarda as linhas na memória do Node e responde como o PostgREST: GET com select/eq/order/limit,
// POST (insert e upsert com on_conflict + Prefer resolution), PATCH com eq e Prefer return=representation.
// DELETE é recusado (no banco real ninguém apaga linha do Kids).
// com006: false imita o banco SEM a atualização 006: as tabelas novas não existem (PGRST205), ler coluna nova dá
// 42703 e gravar coluna nova dá PGRST204, como o Supabase de verdade responde.
// `kids.falhar` (Set de "MÉTODO tabela", ex.: "GET kids_partidas_salvas"): esses pedidos respondem 503 (a rede caiu).
const CHAVE = { kids_praticantes: "id", kids_exercicios: "id", kids_treinos: "id", kids_filas: "crianca_id", kids_sessoes: "id", kids_partidas_salvas: "crianca_id" };
const TABELAS_006 = new Set(["kids_exercicios", "kids_filas", "kids_partidas_salvas"]);
const COLUNAS_006 = { kids_treinos: ["arquivado"], kids_sessoes: ["resultado", "fila_item_id"] };
const PADRAO_006 = { kids_treinos: { arquivado: false }, kids_sessoes: { resultado: "concluida", fila_item_id: null }, kids_exercicios: { aposentado: false } };

export function criarKidsFalso({ com006 = true, linhas = {} } = {}) {
  const tabelas = Object.fromEntries(Object.keys(CHAVE).map((t) => [t, (linhas[t] || []).map((l) => ({ ...l }))]));
  return { com006, tabelas, pedidos: [], falhar: new Set() };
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
  const m = /^\/rest\/v1\/(kids_[a-z_]+)$/.exec(url.pathname);
  if (!m || !(m[1] in CHAVE)) return null;
  const tabela = m[1];
  kids.pedidos.push(`${metodo} ${tabela}${url.search}`);
  if (kids.falhar?.has(`${metodo} ${tabela}`)) return { status: 503, corpo: { message: "a rede caiu (teste)" } };
  if (!kids.com006 && TABELAS_006.has(tabela)) return { status: 404, corpo: { code: "PGRST205", message: `Could not find the table 'public.${tabela}' in the schema cache` } };
  const novas = kids.com006 ? [] : COLUNAS_006[tabela] || [];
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
      const nova = { ...(kids.com006 ? PADRAO_006[tabela] : {}), ...(tabela === "kids_filas" || tabela === "kids_partidas_salvas" ? { versao: 1 } : {}), ...l, ...(tabela === "kids_sessoes" || tabela === "kids_praticantes" || tabela === "kids_exercicios" ? { criado_em: new Date().toISOString() } : {}) };
      linhas.push(nova); feitas.push(nova);
    }
    return representar ? { status: 201, corpo: structuredClone(feitas) } : { status: 201, corpo: undefined };
  }
  return { status: 405, corpo: { code: "PGRST000", message: `método ${metodo} não esperado` } };
}
