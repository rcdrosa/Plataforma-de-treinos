// Build do site para o GitHub Pages (npm run build:pages). Resultado: dist/client/
//
// Por que um script próprio: o build normal (npm run build) é o do Cloudflare (Worker + D1) e a
// validação dele (validate-artifact) exige esses vínculos. Aqui o site é estático, servido em
// https://<usuário>.github.io/Plataforma-de-treinos/, e os dados vêm do Supabase.
//
// Passos: 1) vinext build com TERRA_PAGES=1 (next.config: output 'export' + basePath);
// 2) o vinext 0.0.50 ainda não pré-renderiza a página principal quando há basePath, então este
//    script sobe o servidor do próprio build, pede /Plataforma-de-treinos e grava o index.html;
// 3) copia o index.html para o 404.html (rotas em português no F5);
// 4) confere o resultado: páginas e arquivos referenciados existem e nenhuma chave secreta entrou.
//
// Variáveis: NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (no GitHub: Variables do
// repositório). Sem elas, o site abre em modo local (dados só no navegador). Localmente, se não
// estiverem no ambiente, são lidas de .env.cloud.local.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { localBin, projectRoot, runLocalBin } from "./runtime.mjs";

const BASE = "/Plataforma-de-treinos";
const out = path.join(projectRoot, "dist", "client");

function loadPublicSupabaseEnv() {
  const file = path.join(projectRoot, ".env.cloud.local");
  // no GitHub Actions valem só as Variables do repositório
  if (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.TERRA_PAGES_SEM_NUVEM === "1" || process.env.GITHUB_ACTIONS === "true" || !existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = /^\s*(NEXT_PUBLIC_SUPABASE_(?:URL|PUBLISHABLE_KEY))\s*=\s*(.*?)\s*$/.exec(line);
    if (match) process.env[match[1]] ??= match[2].replace(/^["']|["']$/g, "");
  }
}

function assertBrowserSafeKey(key) {
  if (!key) return;
  if (key.startsWith("sb_publishable_")) return;
  const payload = key.split(".")[1];
  try {
    if (payload && JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).role === "anon") return;
  } catch { /* cai no erro abaixo */ }
  throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY não é a chave publicável. O site só pode usar a chave publicável (sb_publishable_...).");
}

/**
 * Confere as duas variáveis públicas antes do build. Uma sem a outra, ou URL fora do formato, sempre falha.
 * No GitHub Actions (GITHUB_ACTIONS=true) faltar as duas também falha: senão o site seria publicado em modo
 * local, sem nuvem, sem ninguém perceber. Para publicar de propósito sem nuvem: TERRA_PAGES_SEM_NUVEM=1.
 */
function publicSupabaseEnvProblem(env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL, key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url && !key) {
    if (env.GITHUB_ACTIONS === "true" && env.TERRA_PAGES_SEM_NUVEM !== "1") {
      return "Faltam as Variables NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY do repositório (Settings > Secrets and variables > Actions > aba Variables). Sem elas o site seria publicado sem a nuvem. Veja docs/PUBLICACAO.md.";
    }
    return null;
  }
  if (!url || !key) return `Falta ${url ? "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" : "NEXT_PUBLIC_SUPABASE_URL"}: as duas variáveis do Supabase precisam estar preenchidas juntas.`;
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(url)) return `NEXT_PUBLIC_SUPABASE_URL não parece o endereço do projeto (esperado algo como https://xxxx.supabase.co): ${url}`;
  return null;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
  });
}

async function renderIndex(env) {
  const port = await freePort();
  const child = spawn(process.execPath, [await localBin("vinext"), "start", "--port", String(port)], { cwd: projectRoot, env, stdio: ["ignore", "pipe", "pipe"] });
  let logs = "";
  child.stdout.on("data", (chunk) => { logs += chunk; });
  child.stderr.on("data", (chunk) => { logs += chunk; });
  try {
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}${BASE}`);
        if (response.ok) return await response.text();
        if (response.status !== 404 && response.status !== 503) throw new Error(`a página respondeu ${response.status}`);
      } catch (error) {
        if (!/ECONNREFUSED|fetch failed/.test(String(error?.cause?.code || error?.message))) throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error(`o servidor do build não respondeu a tempo.\n${logs.slice(-2000)}`);
  } finally {
    child.kill();
  }
}

function filesUnder(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? filesUnder(full) : [full];
  });
}

function verify(html) {
  const problems = [];
  if (!html.includes(`${BASE}/assets/`)) problems.push("index.html não aponta para os arquivos em /Plataforma-de-treinos/assets/");
  for (const [, ref] of html.matchAll(/(?:src|href)="(\/[^"#?]+)/g)) {
    if (!ref.startsWith(`${BASE}/`)) { problems.push(`referência fora do subcaminho: ${ref}`); continue; }
    if (!existsSync(path.join(out, ref.slice(BASE.length + 1)))) problems.push(`arquivo referenciado não existe: ${ref}`);
  }
  for (const file of filesUnder(out)) {
    if (!/\.(html|js|css|json|txt|rsc)$/.test(file)) continue;
    const text = readFileSync(file, "utf8");
    // uma chave secreta de verdade (o prefixo sozinho aparece no código que RECUSA chaves secretas)
    if (/sb_secret_[A-Za-z0-9_-]{10,}/.test(text)) problems.push(`chave secreta (sb_secret_…) em ${path.relative(projectRoot, file)}`);
    for (const [token] of text.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g)) {
      try {
        if (JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")).role !== "anon") problems.push(`token que não é anon em ${path.relative(projectRoot, file)}`);
      } catch { /* não é um JWT */ }
    }
  }
  return problems;
}

try {
  loadPublicSupabaseEnv();
  const envProblem = publicSupabaseEnvProblem(process.env);
  if (envProblem) throw new Error(envProblem);
  assertBrowserSafeKey(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  process.env.TERRA_PAGES = "1";
  process.env.NEXT_PUBLIC_TERRA_BASE_PATH = BASE;
  console.log(process.env.NEXT_PUBLIC_SUPABASE_URL ? `Nuvem: ${process.env.NEXT_PUBLIC_SUPABASE_URL}` : "Sem variáveis do Supabase: o site vai abrir em modo local.");
  rmSync(path.join(projectRoot, "dist"), { recursive: true, force: true });
  const code = await runLocalBin("vinext", "vinext", ["build"], { timeoutMs: 300_000 });
  if (code !== 0) process.exit(code);

  const indexFile = path.join(out, "index.html");
  if (!existsSync(indexFile)) {
    console.log("Gerando index.html pelo servidor do build (basePath)…");
    writeFileSync(indexFile, await renderIndex({ ...process.env }));
  }
  // Rotas em português (/aluno/…, /treinador/…): o GitHub Pages não conhece esses caminhos e responde
  // com o 404.html. Ele é idêntico ao index.html, então o app abre e lê o endereço (src/app/rotas.mjs).
  writeFileSync(path.join(out, "404.html"), readFileSync(indexFile));
  writeFileSync(path.join(out, ".nojekyll"), "");
  const problems = verify(readFileSync(indexFile, "utf8"));
  if (!readFileSync(path.join(out, "404.html")).equals(readFileSync(indexFile))) problems.push("404.html diferente do index.html (as rotas /aluno/… e /treinador/… não abririam no F5)");
  if (problems.length) {
    console.error(`Build do Pages com problemas:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  console.log(`Build do Pages pronto em ${path.relative(projectRoot, out)}/ (${filesUnder(out).length} arquivos).`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
