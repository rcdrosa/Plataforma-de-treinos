// Publicação no GitHub Pages: site estático em /Plataforma-de-treinos/, sem chave secreta.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { avatarAssetPath } from "../app/avatar-catalog.mjs";
import { assetUrl } from "../lib/asset-url.ts";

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
  await walk("components");
  await walk("app");
  assert.deepEqual(offenders, []);
  assert.match(await read("components/achievements/SpecialAchievementBlobImage.tsx"), /createObjectURL|blob/i, "a exceção 'source' é a imagem em blob");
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
  assert.match(workflow, /actions\/upload-pages-artifact@v3[\s\S]*path: dist\/client/);
  assert.match(workflow, /actions\/deploy-pages@v4/);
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

test("guia de publicação cobre os passos manuais e os avisos de segurança", async () => {
  const doc = await read("docs/PUBLICACAO.md");
  for (const text of ["Source**, escolha **GitHub Actions**", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "aba **Variables**", "O repositório é público", "Allow new users to sign up", "team_members", "Enviar os dados deste computador para a nuvem", "smoke:nuvem"]) {
    assert.ok(doc.includes(text), text);
  }
});
