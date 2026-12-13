// Publicação no GitHub Pages: site estático em /Plataforma-de-treinos/, sem chave secreta.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { avatarAssetPath } from "../src/funcionalidades/gamificacao/catalogo-avatares.mjs";
import { assetUrl } from "../src/compartilhado/utilitarios/asset-url.ts";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("assetUrl só acrescenta o subcaminho na hora de exibir, e só no Pages", () => {
  const previous = process.env.NEXT_PUBLIC_TERRA_BASE_PATH;
  try {
    delete process.env.NEXT_PUBLIC_TERRA_BASE_PATH;
    assert.equal(assetUrl("/avatars/a.png"), "/avatars/a.png", "fora do Pages nada muda");
    process.env.NEXT_PUBLIC_TERRA_BASE_PATH = "/Plataforma-de-treinos";
    assert.equal(assetUrl("/avatars/a.png"), "/Plataforma-de-treinos/avatars/a.png");
    assert.equal(assetUrl("/Plataforma-de-treinos/avatars/a.png"), "/Plataforma-de-treinos/avatars/a.png", "não repete o prefixo");
    for (const untouched of ["blob:http://x/1", "data:image/png;base64,AA", "https://exemplo.com/a.png", "//cdn/a.png", "relativo.png"]) assert.equal(assetUrl(untouched), untouched);
    assert.equal(assetUrl(undefined), undefined);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_TERRA_BASE_PATH; else process.env.NEXT_PUBLIC_TERRA_BASE_PATH = previous;
  }
});

test("os caminhos SALVOS continuam os originais (sem o subcaminho)", () => {
  const path = avatarAssetPath({ classId: "forjador", gender: "male", stage: 1 });
  assert.match(path, /^\/avatars\//);
});

test("toda imagem exibida passa por assetUrl (menos blob: e data:)", async () => {
  const offenders = [];
  async function walk(dir) {
    for (const item of await readdir(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true })) {
      const path = `${dir}/${item.name}`;
      if (item.isDirectory()) { await walk(path); continue; }
      if (!path.endsWith(".tsx")) continue;
      const text = await read(path);
      for (const match of text.matchAll(/<(?:img|Image)\b[^>]*?\ssrc=(\{[^}]*\}|"[^"]*")/g)) {
        const value = match[1];
        if (/^\{assetUrl\(/.test(value) || /^\{(source|transparentPixel)\}$/.test(value)) continue;
        offenders.push(`${path}: ${value}`);
      }
    }
  }
  await walk("src"); // Etapa 5: app/ e components/ moram em src/
  assert.deepEqual(offenders, []);
  assert.match(await read("src/funcionalidades/gamificacao/componentes/ConquistaEspecialBlobImage.tsx"), /createObjectURL|blob/i, "a exceção 'source' é a imagem em blob");
});

test("modo Pages: export estático com subcaminho, sem Worker/D1; o modo normal não muda", async () => {
  const [nextConfig, viteConfig] = await Promise.all([read("next.config.ts"), read("vite.config.ts")]);
  assert.match(nextConfig, /PAGES_BASE_PATH = "\/Plataforma-de-treinos"/);
  assert.match(nextConfig, /process\.env\.TERRA_PAGES === "1"/);
  assert.match(nextConfig, /output: "export"/);
  assert.match(nextConfig, /basePath: PAGES_BASE_PATH/);
  assert.match(nextConfig, /assetPrefix: PAGES_BASE_PATH/);
  assert.match(nextConfig, /images: \{ unoptimized: true \}/);
  assert.match(nextConfig, /: \{\};/, "fora do Pages a configuração fica vazia, como antes");
  assert.match(viteConfig, /if \(process\.env\.TERRA_PAGES === "1"\) \{\s*return \{ plugins: \[vinext\(\)\] \};/);
  assert.match(viteConfig, /cloudflare\(\{/, "o build normal continua com o Worker/D1");
});

test("workflow do Pages: main + manual, testes antes, só Variables públicas, permissões mínimas", async () => {
  const workflow = await read(".github/workflows/pages.yml");
  assert.match(workflow, /push:\s*\n\s*branches: \[main\]/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /pages: write/);
  assert.match(workflow, /id-token: write/);
  assert.match(workflow, /contents: read/);
  for (const step of ["npm ci", "npm run typecheck", "npm run lint", "npm run test:all", "npm run build:pages"]) assert.ok(workflow.includes(`run: ${step}`), step);
  assert.ok(workflow.indexOf("npm run test:all") < workflow.indexOf("npm run build:pages"), "testes antes do build do site");
  assert.match(workflow, /NEXT_PUBLIC_SUPABASE_URL: \$\{\{ vars\.NEXT_PUBLIC_SUPABASE_URL \}\}/);
  assert.match(workflow, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: \$\{\{ vars\.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \}\}/);
  assert.doesNotMatch(workflow, /secrets\./);
  assert.doesNotMatch(workflow.replace(/^\s*#.*$/gm, ""), /service_role|SERVICE_ROLE|sb_secret_/i);
  assert.match(workflow, /actions\/upload-pages-artifact@v5[\s\S]*path: dist\/client/);
  assert.match(workflow, /actions\/deploy-pages@v5/);
  // permissões por job: o arquivo só lê; escrever no Pages e o id-token ficam só no job de publicação
  const [top, jobs] = workflow.replace(/\r\n/g, "\n").split(/^jobs:/m);
  const [build, deploy] = jobs.split(/^  deploy:/m);
  assert.match(top, /^permissions:\n  contents: read\n\n/m);
  assert.doesNotMatch(top, /pages: write|id-token: write/);
  assert.doesNotMatch(build, /pages: write|id-token: write/);
  assert.match(build, /permissions:\n      contents: read[^\n]*\n      pages: read/);
  assert.match(deploy, /permissions:\n      pages: write[^\n]*\n      id-token: write/);
});

test("build do Pages confere subcaminho e recusa chave que não é a publicável", async () => {
  const script = await read("scripts/build-pages.mjs");
  assert.match(script, /process\.env\.TERRA_PAGES = "1"/);
  assert.match(script, /process\.env\.NEXT_PUBLIC_TERRA_BASE_PATH = BASE/);
  assert.match(script, /assertBrowserSafeKey\(process\.env\.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY\)/);
  assert.match(script, /sb_secret_\[A-Za-z0-9_-\]\{10,\}/);
  assert.match(script, /\.nojekyll/);
  const pkg = JSON.parse(await read("package.json"));
  assert.equal(pkg.scripts["build:pages"], "node scripts/build-pages.mjs");
  assert.equal(pkg.scripts.build, "node scripts/build-verified.mjs", "o build normal não mudou");
});

test("build do Pages no GitHub Actions recusa, antes de compilar, variáveis faltando ou fora do formato", () => {
  const script = fileURLToPath(new URL("../scripts/build-pages.mjs", import.meta.url));
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(NEXT_PUBLIC_SUPABASE_|TERRA_PAGES)/.test(name)));
  const run = (extra) => spawnSync(process.execPath, [script], { env: { ...clean, GITHUB_ACTIONS: "true", ...extra }, encoding: "utf8", timeout: 30000 });
  const missing = run({});
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Faltam as Variables NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  const onlyUrl = run({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" });
  assert.equal(onlyUrl.status, 1);
  assert.match(onlyUrl.stderr, /Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  const badUrl = run({ NEXT_PUBLIC_SUPABASE_URL: "x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_teste" });
  assert.equal(badUrl.status, 1);
  assert.match(badUrl.stderr, /não parece o endereço do projeto/);
  const secret = run({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_abcdefghijkl" });
  assert.equal(secret.status, 1);
  assert.match(secret.stderr, /não é a chave publicável/);
  for (const result of [missing, onlyUrl, badUrl, secret]) assert.doesNotMatch(result.stdout, /vite|Build do Pages pronto/i, "falha antes de compilar");
});

test("guia de publicação cobre os passos manuais e os avisos de segurança", async () => {
  const doc = await read("docs/PUBLICACAO.md");
  for (const text of ["Source**, escolha **GitHub Actions**", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "aba **Variables**", "O repositório é público", "Allow new users to sign up", "team_members", "Enviar os dados deste computador para a nuvem", "smoke:nuvem"]) {
    assert.ok(doc.includes(text), text);
  }
});
