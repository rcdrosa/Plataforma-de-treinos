// Supabase FALSO como servidor HTTP local (127.0.0.1), COM ESTADO, para testes de navegador com várias abas e com
// dois navegadores (perfis separados) contra a MESMA nuvem. Mesmas regras do banco real e de tests/helpers/fake-cloud.mjs:
// versão otimista em app_documents (update só com a versão certa), histórico com updated_at e remoção só por deleted_at.
// Nada sai para a rede. A sessão é falsa (JWT sem assinatura válida), como em supabase-falso-http.mjs.
// Cada pedido de escrita entra em `eventos` com a hora, para o teste reconstruir a sequência (como os logs do Supabase).
import { createServer } from "node:http";
import { sessaoFalsa, USUARIO } from "./supabase-falso-http.mjs";

const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

/**
 * Valor de um filtro do PostgREST (`eq.x`, `in.(a,b)`, `gte.x`). O texto já vem decodificado (URLSearchParams):
 * decodificar de novo trocava o "%3A" que existe DENTRO dos ids das conclusões por ":" e o apagamento não achava a
 * linha (achado no lote M-20261230-02: o pedido de apagar chegava, mas nuvem.apagadas() ficava vazio).
 */
function filtro(texto) {
  const ponto = texto.indexOf(".");
  const op = texto.slice(0, ponto), valor = texto.slice(ponto + 1);
  if (op === "in") return { op, valor: valor.replace(/^\(|\)$/g, "").split(",").map((item) => item.replace(/^"|"$/g, "")) };
  return { op, valor };
}

export async function iniciarNuvemFalsa({ docs = {}, history = [] } = {}) {
  let relogio = Date.UTC(2026, 11, 27, 20, 0, 0);
  // updated_at sempre crescente (a leitura "desde" usa gte, como o banco real)
  const agora = () => { relogio = Math.max(relogio + 1, Date.now()); return new Date(relogio).toISOString(); };
  const estado = {
    docs: new Map(Object.entries(docs).map(([key, value]) => [key, { key, value: clone(value), version: 1 }])),
    history: new Map(history.map((row) => [row.id, { ...clone(row), deleted_at: row.deleted_at ?? null, updated_at: agora() }])),
    relatos: [],
    eventos: [],
    pedidos: 0,
  };
  const evento = (tipo, detalhe) => estado.eventos.push({ em: new Date().toISOString(), tipo, ...detalhe });

  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS", "access-control-expose-headers": "*" };
  const responder = (res, status, corpo, extra = {}) => {
    res.writeHead(status, { ...cors, "content-type": "application/json", ...extra });
    res.end(corpo === undefined ? "" : JSON.stringify(corpo));
  };

  function documentos(req, url, corpo) {
    const chave = url.searchParams.get("key") ? filtro(url.searchParams.get("key")) : null;
    const versao = url.searchParams.get("version") ? filtro(url.searchParams.get("version")) : null;
    if (req.method === "GET") {
      evento("ler-documentos", { chave: chave?.valor ?? null });
      const lista = [...estado.docs.values()].filter((doc) => !chave || doc.key === chave.valor);
      const colunas = (url.searchParams.get("select") || "key,value,version").split(",");
      return lista.map((doc) => Object.fromEntries(colunas.map((c) => [c, clone(doc[c])])));
    }
    if (req.method === "POST") {
      const linha = Array.isArray(corpo) ? corpo[0] : corpo;
      if (estado.docs.has(linha.key)) { evento("inserir-recusado", { chave: linha.key }); return { status: 409, corpo: { code: "23505", message: "duplicate key value violates unique constraint" } }; }
      estado.docs.set(linha.key, { key: linha.key, value: clone(linha.value), version: 1 });
      evento("inserir", { chave: linha.key, versao: 1 });
      return [{ version: 1 }];
    }
    if (req.method === "PATCH") {
      const doc = chave && estado.docs.get(chave.valor);
      if (!doc || (versao && String(doc.version) !== versao.valor)) { evento("atualizar-recusado", { chave: chave?.valor, versaoPedida: versao?.valor, versaoNuvem: doc?.version }); return []; }
      doc.value = clone(corpo.value); doc.version = Number(corpo.version ?? doc.version + 1);
      evento("atualizar", { chave: doc.key, versao: doc.version });
      return [{ version: doc.version }];
    }
    return [];
  }

  function historico(req, url, corpo) {
    if (req.method === "GET") {
      const desde = url.searchParams.get("updated_at") ? filtro(url.searchParams.get("updated_at")).valor : null;
      const inicio = Number(url.searchParams.get("offset") || 0), limite = Number(url.searchParams.get("limit") || 1000);
      const linhas = [...estado.history.values()].filter((row) => !desde || row.updated_at >= desde)
        .sort((a, b) => a.updated_at.localeCompare(b.updated_at) || a.id.localeCompare(b.id));
      evento("ler-historico", { desde });
      return linhas.slice(inicio, inicio + limite).map(clone);
    }
    if (req.method === "POST") {
      const linhas = Array.isArray(corpo) ? corpo : [corpo];
      for (const row of linhas) estado.history.set(row.id, { ...clone(row), deleted_at: row.deleted_at ?? null, updated_at: agora() });
      evento("gravar-historico", { ids: linhas.map((row) => row.id) });
      return [];
    }
    if (req.method === "PATCH") {
      const ids = url.searchParams.get("id") ? filtro(url.searchParams.get("id")).valor : [];
      for (const id of [].concat(ids)) { const row = estado.history.get(id); if (row) Object.assign(row, { ...clone(corpo), updated_at: agora() }); }
      evento(corpo && "deleted_at" in corpo ? "apagar-historico" : "atualizar-historico", { ids: [].concat(ids) });
      return [];
    }
    return [];
  }

  const servidor = createServer((req, res) => {
    let pedacos = "";
    req.on("data", (pedaco) => { pedacos += pedaco; });
    req.on("end", () => {
      estado.pedidos += 1;
      const url = new URL(req.url, "http://localhost");
      try {
        if (req.method === "OPTIONS") return responder(res, 204);
        const corpo = pedacos ? JSON.parse(pedacos) : undefined;
        if (url.pathname.startsWith("/auth/v1/token")) return responder(res, 200, sessaoFalsa());
        if (url.pathname.startsWith("/auth/v1/")) return responder(res, 200, sessaoFalsa().user);
        if (url.pathname === "/rest/v1/team_members") return responder(res, 200, [{ user_id: USUARIO }]);
        if (url.pathname === "/rest/v1/app_documents") {
          if (req.method === "GET") evento("abertura-ou-leitura", { caminho: url.search });
          const r = documentos(req, url, corpo);
          return Array.isArray(r) ? responder(res, req.method === "POST" ? 201 : 200, r) : responder(res, r.status, r.corpo);
        }
        if (url.pathname === "/rest/v1/workout_history_entries") return responder(res, req.method === "POST" ? 201 : 200, historico(req, url, corpo));
        if (url.pathname === "/rest/v1/terra_relatos_erro" && req.method === "POST") { estado.relatos.push(corpo); return responder(res, 201); }
        if (url.pathname.startsWith("/storage/v1/")) return responder(res, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
        return responder(res, 200, []);
      } catch (error) {
        return responder(res, 500, { message: String(error?.message || error) });
      }
    });
  });
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const porta = servidor.address().port;
  // "localhost" e não 127.0.0.1: o supabase-js tira a chave da sessão do 1º pedaço do nome (sb-localhost-auth-token)
  const url = `http://localhost:${porta}`;
  const chaveSessao = "sb-localhost-auth-token";
  return {
    url, porta, estado, chaveSessao,
    /** Script que semeia a sessão falsa e limpa o armazenamento local UMA vez por aba nova (como semearSessao). */
    scriptSessao: `if(!sessionStorage.getItem('__sem')){sessionStorage.setItem('__sem','1');localStorage.clear();localStorage.setItem(${JSON.stringify(chaveSessao)},${JSON.stringify(JSON.stringify(sessaoFalsa()))});}`,
    linhas: () => [...estado.history.values()].map(clone),
    apagadas: () => [...estado.history.values()].filter((row) => row.deleted_at).map(clone),
    documento: (key) => clone(estado.docs.get(key) ?? null),
    parar: () => new Promise((resolve) => { servidor.closeAllConnections?.(); servidor.close(() => resolve()); }),
  };
}
