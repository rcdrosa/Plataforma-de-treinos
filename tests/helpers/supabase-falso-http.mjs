// Supabase FALSO por HTTP para testes de navegador: intercepta (CDP Fetch) tudo que vai para o endereço de teste
// e responde como o PostgREST. Nada sai para a rede. A sessão de login é falsa (JWT sem assinatura válida).
// As tabelas kids_* respondem pelo kids-postgrest-falso.mjs quando `dados.kids` vem (criarKidsFalso({ com006 })).
import { responderKids } from "./kids-postgrest-falso.mjs";
export const URL_FALSA = "https://teste-terra.supabase.co";
export const CHAVE_FALSA = "sb_publishable_chave_de_teste";
const REF = "teste-terra";
export const CHAVE_SESSAO = `sb-${REF}-auth-token`;
export const USUARIO = "00000000-0000-4000-8000-000000000001";

const b64 = (objeto) => Buffer.from(JSON.stringify(objeto)).toString("base64url");
export function sessaoFalsa() {
  const exp = Math.floor(Date.now() / 1000) + 24 * 3600;
  const access_token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USUARIO, role: "authenticated", aud: "authenticated", exp })}.assinatura-falsa`;
  return { access_token, refresh_token: "refresh-falso", token_type: "bearer", expires_in: 86400, expires_at: exp, user: { id: USUARIO, aud: "authenticated", role: "authenticated", email: "equipe@teste.local", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
}

/** Liga a interceptação na aba. `dados` = { docs: [{key,value}], history: [linhas], relatoStatus: 201, kids: criarKidsFalso() }. Devolve { relatos, requisicoes }. */
export async function ligarSupabaseFalso(b, dados = {}) {
  // uma só interceptação por aba: chamar de novo troca os dados e zera os registros
  if (b.__supabaseFalso) { Object.assign(b.__supabaseFalso.dados, { docs: [], history: [], kids: undefined, ...dados }); Object.assign(b.__supabaseFalso.estado, { relatos: [], requisicoes: [], relatoStatus: dados.relatoStatus ?? 201 }); return b.__supabaseFalso.estado; }
  dados = { ...dados };
  const estado = { relatos: [], requisicoes: [], relatoStatus: dados.relatoStatus ?? 201 };
  b.__supabaseFalso = { dados, estado };
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS", "access-control-expose-headers": "*" };
  const cabecalhos = (extra = {}) => Object.entries({ ...cors, "content-type": "application/json", ...extra }).map(([name, value]) => ({ name, value }));
  const responder = (requestId, status, corpo, extra) => b.send("Fetch.fulfillRequest", { requestId, responseCode: status, responseHeaders: cabecalhos(extra), body: Buffer.from(corpo === undefined ? "" : JSON.stringify(corpo)).toString("base64") });
  await b.send("Fetch.enable", { patterns: [{ urlPattern: `${URL_FALSA}/*` }] });
  b.socket.addEventListener("message", async (evento) => {
    const mensagem = JSON.parse(evento.data);
    if (mensagem.method !== "Fetch.requestPaused") return;
    const { requestId, request } = mensagem.params;
    const url = new URL(request.url);
    estado.requisicoes.push(`${request.method} ${url.pathname}${url.search}`);
    try {
      if (request.method === "OPTIONS") return await responder(requestId, 204, undefined);
      if (url.pathname === "/rest/v1/team_members") return await responder(requestId, 200, [{ user_id: USUARIO }]);
      if (url.pathname === "/rest/v1/app_documents") return await responder(requestId, 200, (dados.docs || []).map((doc) => ({ key: doc.key, value: doc.value, version: 1 })));
      if (url.pathname === "/rest/v1/workout_history_entries") return await responder(requestId, 200, dados.history || []);
      if (url.pathname === "/rest/v1/terra_relatos_erro" && request.method === "POST") {
        estado.relatos.push(JSON.parse(request.postData || "{}"));
        return await responder(requestId, estado.relatoStatus, estado.relatoStatus < 300 ? undefined : { code: "42501", message: "falha simulada" });
      }
      if (url.pathname.startsWith("/auth/v1/")) return await responder(requestId, 200, { user: sessaoFalsa().user });
      if (dados.kids) {
        // corpo grande não vem em postData: junta os pedaços (postDataEntries, em base64)
        const corpo = request.postData ?? (request.postDataEntries || []).map((e) => Buffer.from(e.bytes || "", "base64").toString("utf8")).join("");
        const r = responderKids(dados.kids, request.method, url, corpo, request.headers || {});
        if (r) return await responder(requestId, r.status, r.corpo);
      }
      return await responder(requestId, 200, []);
    } catch { /* aba fechando */ }
  });
  return estado;
}
export const semearSessao = (b) => b.send("Page.addScriptToEvaluateOnNewDocument", { source: `if(!sessionStorage.getItem('__sem')){sessionStorage.setItem('__sem','1');localStorage.clear();localStorage.setItem(${JSON.stringify(CHAVE_SESSAO)},${JSON.stringify(JSON.stringify(sessaoFalsa()))});}` });
