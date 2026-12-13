// Login da equipe e configuração da nuvem: sem rede (cliente falso).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { NOT_TEAM_MEMBER_MESSAGE, OFFLINE_LOGIN_MESSAGE, checkTeamMembership, cloudLoginErrorMessage, signInTeam } from "../app/cloud-auth.mjs";

function fakeClient({ signInError = null, session = { user: { id: "u1" } }, memberRows = [{ user_id: "u1" }], memberError = null } = {}) {
  const calls = [];
  let current = session;
  return {
    calls,
    auth: {
      async signInWithPassword(credentials) { calls.push(["signIn", credentials.email]); return { data: {}, error: signInError }; },
      async getSession() { return { data: { session: current }, error: null }; },
      async signOut() { calls.push(["signOut"]); current = null; return { error: null }; },
    },
    from(table) {
      const query = { table, filters: [] };
      return {
        select(columns) { query.columns = columns; return this; },
        eq(column, value) { query.filters.push([column, value]); return this; },
        async limit() { calls.push(["select", table, query.columns, query.filters]); return { data: memberError ? null : memberRows, error: memberError }; },
      };
    },
  };
}

test("mensagens em português: senha errada, sem rede, limite, desconhecido", () => {
  assert.equal(cloudLoginErrorMessage({ name: "AuthApiError", status: 400, code: "invalid_credentials", message: "Invalid login credentials" }), "E-mail ou senha incorretos.");
  assert.equal(cloudLoginErrorMessage({ name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" }), OFFLINE_LOGIN_MESSAGE);
  assert.equal(cloudLoginErrorMessage(new TypeError("fetch failed")), OFFLINE_LOGIN_MESSAGE);
  assert.match(cloudLoginErrorMessage({ status: 429, code: "over_request_rate_limit" }), /Muitas tentativas/);
  assert.match(cloudLoginErrorMessage({ status: 500, message: "boom" }), /Não foi possível entrar/);
});

test("login certo e conta na equipe: entra, e a conferência lê a própria linha em team_members", async () => {
  const client = fakeClient();
  assert.deepEqual(await signInTeam(client, "  equipe@exemplo.com ", "senha"), { ok: true });
  assert.deepEqual(client.calls[0], ["signIn", "equipe@exemplo.com"]);
  assert.deepEqual(client.calls[1], ["select", "team_members", "user_id", [["user_id", "u1"]]]);
});

test("conta fora de team_members: sai da sessão e explica", async () => {
  const client = fakeClient({ memberRows: [] });
  assert.deepEqual(await signInTeam(client, "outra@exemplo.com", "senha"), { ok: false, message: NOT_TEAM_MEMBER_MESSAGE });
  assert.ok(client.calls.some((call) => call[0] === "signOut"));
});

test("senha errada e sem rede no login", async () => {
  assert.deepEqual(await signInTeam(fakeClient({ signInError: { status: 400, code: "invalid_credentials" } }), "a@b.c", "x"), { ok: false, message: "E-mail ou senha incorretos." });
  assert.deepEqual(await signInTeam(fakeClient({ signInError: { name: "AuthRetryableFetchError", status: 0 } }), "a@b.c", "x"), { ok: false, message: OFFLINE_LOGIN_MESSAGE });
  assert.equal((await signInTeam(fakeClient(), "", "")).ok, false);
});

test("sessão salva: membro, não membro, sem rede e sem sessão", async () => {
  assert.deepEqual(await checkTeamMembership(fakeClient()), { ok: true });
  assert.deepEqual(await checkTeamMembership(fakeClient({ memberRows: [] })), { ok: false, reason: "not-member" });
  assert.deepEqual(await checkTeamMembership(fakeClient({ memberError: { message: "TypeError: Failed to fetch" } })), { ok: false, reason: "network" });
  assert.deepEqual(await checkTeamMembership(fakeClient({ session: null })), { ok: false, reason: "no-session" });
});

test("o site só aceita a chave publicável; sem variáveis, modo local", async () => {
  const { cloudConfig, isBrowserSafeKey } = await import("../lib/supabase-client.ts");
  assert.equal(isBrowserSafeKey("sb_publishable_abc"), true);
  assert.equal(isBrowserSafeKey("sb_secret_abc"), false);
  const jwt = (role) => `x.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.y`;
  assert.equal(isBrowserSafeKey(jwt("anon")), true);
  assert.equal(isBrowserSafeKey(jwt("service_role")), false);
  const saved = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    assert.equal(cloudConfig(), null);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://exemplo.supabase.co/";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_abc";
    assert.deepEqual(cloudConfig(), { url: "https://exemplo.supabase.co", publishableKey: "sb_publishable_abc" });
    const originalError = console.error;
    console.error = () => {};
    try {
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_secret_abc";
      assert.equal(cloudConfig(), null, "chave secreta desliga a nuvem");
    } finally { console.error = originalError; }
  } finally {
    if (saved.url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = saved.url;
    if (saved.key === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = saved.key;
  }
});

test("portão de login usa só classes que já existem no CSS e fica depois da restauração", async () => {
  const [gate, panel, css, page] = await Promise.all([
    readFile(new URL("../components/cloud/CloudGate.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/cloud/CloudPanel.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  ]);
  for (const source of [gate, panel]) {
    for (const [, classes] of source.matchAll(/className="([^"]+)"/g)) {
      for (const name of classes.split(/\s+/)) assert.match(css, new RegExp(`\\.${name}(?![\\w-])`), `classe .${name} precisa existir no CSS`);
    }
  }
  assert.ok(page.indexOf("recoverPendingRestoration") < page.indexOf("<CloudGate><RPGTerraApplication/></CloudGate>"));
  assert.match(gate, /signInTeam/);
  assert.doesNotMatch(gate + panel, /service[_-]?role|sb_secret_/i);
});
