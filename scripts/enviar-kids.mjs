#!/usr/bin/env node
// Envia os arquivos do Jogo Kids para o depósito PRIVADO "kids" do Supabase (pasta v1/). Para o Ricardo ou o
// Vinicius rodarem no PowerShell, apontando a pasta dos arquivos (que fica FORA do repositório):
//
//   npm.cmd run kids:enviar -- "G:\My Drive\Claude Projects\Jogo Kids pacote\jogo-kids-pacote\arquivos-do-jogo"
//
// - Pede e-mail e senha da equipe AQUI no terminal. Nenhum dos dois aparece enquanto é digitado,
//   não vêm de argumento, arquivo nem variável de ambiente, e nunca são impressos nem gravados.
// - Usa só a chave PUBLICÁVEL (lida de .env.cloud.local ou das variáveis NEXT_PUBLIC_*). O depósito e as
//   permissões vêm de supabase/migrations/005_kids.sql (precisa estar aplicado antes).
// - Envia cada arquivo com o tipo certo, substituindo o que já existe (upsert), e no fim confere pela lista
//   do depósito: nome e tamanho de cada um. Não apaga nada do depósito. Só LÊ a pasta: não copia nada para
//   o repositório (o repositório é público; os arquivos do jogo não podem ir para lá).
import { readFileSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { conferirEnvio, enviarArquivos, separarArquivos } from "../src/funcionalidades/kids/envio-kids.mjs";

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
  return new Promise((resolvePromise, reject) => {
    let value = "";
    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");
    const done = (error) => {
      input.setRawMode(false);
      input.pause();
      input.removeListener("data", onData);
      process.stdout.write("\n");
      if (error) reject(error); else resolvePromise(value);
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

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function lerPasta(pasta) {
  const itens = [];
  for (const nome of await readdir(pasta)) {
    const caminho = join(pasta, nome);
    const info = await stat(caminho);
    if (info.isFile()) itens.push({ nome, tamanho: info.size, ler: () => readFile(caminho) });
  }
  return itens;
}

async function main() {
  // primeiro o terminal: sem ele o script recusa antes de ler qualquer configuração (vale também no GitHub Actions)
  if (!interactiveTerminal()) throw new Error(NOT_INTERACTIVE);
  const argumento = process.argv[2];
  if (!argumento) throw new Error('Diga a pasta dos arquivos do jogo: npm.cmd run kids:enviar -- "<pasta arquivos-do-jogo>"');
  const pasta = resolve(argumento);
  const { url, key } = publicConfig();

  const { enviar, ignorados, recusados } = separarArquivos(await lerPasta(pasta));
  console.log(`Supabase: ${url}`);
  console.log(`Pasta: ${pasta}`);
  console.log(`Vão para o depósito "kids" (pasta v1/): ${enviar.length} arquivos, ${mb(enviar.reduce((s, a) => s + a.tamanho, 0))}.`);
  if (ignorados.length) console.log(`Ficam de fora (o jogo não usa): ${ignorados.join(", ")}`);
  for (const r of recusados) console.log(`NÃO VAI: ${r.nome} (${r.motivo})`);
  if (!enviar.length) { console.log("Nada para enviar."); return 1; }
  console.log("");

  const email = (await ask("E-mail da equipe (não aparece ao digitar): ", { hidden: true })).trim();
  let password = await ask("Senha (não aparece ao digitar): ", { hidden: true });
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const login = await supabase.auth.signInWithPassword({ email, password });
  password = ""; // a senha não fica guardada nem na memória do script
  if (login.error || !login.data.session) { console.log(`FALHA login: ${login.error?.message || "sem sessão"}`); return 1; }
  console.log("OK    login da equipe");
  try {
    const membro = await supabase.from("team_members").select("user_id").eq("user_id", login.data.user.id).limit(1);
    if (membro.error || !membro.data?.length) { console.log(`FALHA acesso da equipe: ${membro.error?.message || "este login não está na equipe"}`); return 1; }

    const { enviados, falhas } = await enviarArquivos(supabase, enviar, ({ feitos, total, nome }) => console.log(`      ${feitos} de ${total}: ${nome}`));
    console.log(`OK    enviados: ${enviados.length} de ${enviar.length}`);
    for (const f of falhas) console.log(`FALHA ${f.nome}: ${f.motivo}`);

    const conferencia = await conferirEnvio(supabase, enviar);
    if (conferencia.erro) console.log(`FALHA não consegui listar o depósito: ${conferencia.erro}`);
    for (const n of conferencia.faltando) console.log(`FALHA não está no depósito: ${n}`);
    for (const t of conferencia.tamanhoErrado) console.log(`FALHA tamanho diferente: ${t.nome} (pasta ${t.esperado} bytes, depósito ${t.noDeposito})`);
    if (conferencia.ok && !falhas.length) {
      console.log(`OK    conferido pela lista: os ${enviar.length} arquivos estão no depósito com o tamanho certo.`);
      return 0;
    }
    console.log("\nAlgo não foi. Rode de novo (o que já foi é só substituído).");
    return 1;
  } finally {
    await supabase.auth.signOut().catch(() => {});
  }
}

main().then((code) => { process.exitCode = code; }, (error) => { console.error(error.message || error); process.exitCode = 1; });
