#!/usr/bin/env node
// Teste rápido contra o Supabase REAL, para o Ricardo ou o Vinicius rodarem no PowerShell:
//
//   npm.cmd run smoke:nuvem
//
// - Pede e-mail e senha da equipe AQUI no terminal. Nenhum dos dois aparece enquanto é digitado,
//   não vêm de argumento, arquivo nem variável de ambiente, e nunca são impressos nem gravados.
// - Usa só a chave PUBLICÁVEL (lida de .env.cloud.local ou das variáveis NEXT_PUBLIC_*).
// - Mexe em UMA chave só: o documento "rpg-terra-teste-nuvem" (o app não usa essa chave).
//   Não lê nem grava praticantes, treinos, histórico ou imagens.
// - Confere: login, acesso da equipe, gravar, ler de volta, versão otimista (recusa de gravação velha).
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const TEST_KEY = "rpg-terra-teste-nuvem";

function publicConfig() {
  const env = { ...process.env };
  try {
    for (const line of readFileSync(new URL("../.env.cloud.local", import.meta.url), "utf8").split(/\r?\n/)) {
      const match = /^\s*(NEXT_PUBLIC_SUPABASE_(?:URL|PUBLISHABLE_KEY))\s*=\s*(.*?)\s*$/.exec(line);
      if (match && !env[match[1]]) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  } catch { /* sem arquivo: usa só as variáveis */ }
  const url = env.NEXT_PUBLIC_SUPABASE_URL, key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Faltam NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (em .env.cloud.local).");
  if (!key.startsWith("sb_publishable_")) throw new Error("A chave configurada não é a publicável (sb_publishable_...). Use só a chave publicável.");
  return { url, key };
}

const NOT_INTERACTIVE = "Rode no PowerShell (ou no Prompt de Comando), digitando a resposta. Este script não aceita dados vindos de arquivo ou de outro programa.";
const interactiveTerminal = () => process.stdin.isTTY === true && typeof process.stdin.setRawMode === "function";

/** Lê uma linha do terminal. Com `hidden`, nada do que é digitado aparece na tela. */
function ask(question, { hidden = false } = {}) {
  const input = process.stdin;
  if (!interactiveTerminal()) throw new Error(NOT_INTERACTIVE);
  process.stdout.write(question);
  return new Promise((resolve, reject) => {
    let value = "";
    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");
    const done = (error) => {
      input.setRawMode(false);
      input.pause();
      input.removeListener("data", onData);
      process.stdout.write("\n");
      if (error) reject(error); else resolve(value);
    };
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\u0003") return done(new Error("Cancelado."));
        if (char === "\r" || char === "\n") return done();
        if (char === "\u0008" || char === "\u007f") { if (value) { value = value.slice(0, -1); if (!hidden) process.stdout.write("\b \b"); } continue; }
        if (char < " ") continue;
        value += char;
        if (!hidden) process.stdout.write(char);
      }
    };
    input.on("data", onData);
  });
}

const steps = [];
const ok = (text) => { steps.push(`OK    ${text}`); console.log(`OK    ${text}`); };
const fail = (text) => { steps.push(`FALHA ${text}`); console.log(`FALHA ${text}`); };

async function main() {
  // primeiro o terminal: sem ele o script recusa antes de ler qualquer configuração (vale também no GitHub Actions)
  if (!interactiveTerminal()) throw new Error(NOT_INTERACTIVE);
  const { url, key } = publicConfig();
  console.log(`Supabase: ${url}`);
  console.log(`Este teste mexe só no documento "${TEST_KEY}".\n`);
  const email = (await ask("E-mail da equipe (não aparece ao digitar): ", { hidden: true })).trim();
  let password = await ask("Senha (não aparece ao digitar): ", { hidden: true });
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const login = await supabase.auth.signInWithPassword({ email, password });
  password = ""; // a senha não fica guardada nem na memória do script
  if (login.error || !login.data.session) { fail(`login: ${login.error?.message || "sem sessão"}`); return 1; }
  ok("login da equipe");
  try {
    const member = await supabase.from("team_members").select("user_id").eq("user_id", login.data.user.id).limit(1);
    if (member.error || !member.data?.length) { fail(`acesso da equipe (team_members): ${member.error?.message || "este login não está na equipe"}`); return 1; }
    ok("login está em team_members");

    const stamp = new Date().toISOString();
    const current = await supabase.from("app_documents").select("key,value,version").eq("key", TEST_KEY).maybeSingle();
    if (current.error) { fail(`ler ${TEST_KEY}: ${current.error.message}`); return 1; }
    let version;
    if (!current.data) {
      const inserted = await supabase.from("app_documents").insert({ key: TEST_KEY, value: { stamp } }).select("version").single();
      if (inserted.error) { fail(`criar ${TEST_KEY}: ${inserted.error.message}`); return 1; }
      version = inserted.data.version;
      ok(`criou ${TEST_KEY} (versão ${version})`);
    } else {
      const updated = await supabase.from("app_documents").update({ value: { stamp }, version: current.data.version + 1 }).eq("key", TEST_KEY).eq("version", current.data.version).select("version");
      if (updated.error || !updated.data?.length) { fail(`atualizar ${TEST_KEY}: ${updated.error?.message || "nenhuma linha (versão mudou?)"}`); return 1; }
      version = updated.data[0].version;
      ok(`atualizou ${TEST_KEY} (versão ${current.data.version} -> ${version})`);
    }
    const back = await supabase.from("app_documents").select("value,version").eq("key", TEST_KEY).single();
    if (back.error || back.data.value?.stamp !== stamp || back.data.version !== version) { fail("ler de volta o que foi gravado"); return 1; }
    ok("leu de volta exatamente o que gravou");

    const stale = await supabase.from("app_documents").update({ value: { stamp: "velho" }, version: version }).eq("key", TEST_KEY).eq("version", version - 1).select("version");
    const after = await supabase.from("app_documents").select("value").eq("key", TEST_KEY).single();
    if (!stale.error && !stale.data?.length && after.data?.value?.stamp === stamp) ok("gravação com versão velha foi recusada (controle de versão funciona)");
    else { fail("gravação com versão velha não foi recusada"); return 1; }
    return 0;
  } finally {
    await supabase.auth.signOut();
  }
}

main().then((code) => {
  console.log(`\n${code === 0 ? "Tudo certo com a nuvem." : "Teste da nuvem com falha (veja acima)."} Nenhum dado de praticante foi lido ou alterado.`);
  process.exit(code);
}, (error) => {
  console.error(`\nNão foi possível rodar o teste: ${error.message}`);
  process.exit(1);
});
