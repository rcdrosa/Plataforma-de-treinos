import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import vinext from "vinext";
import { defineConfig, loadEnv, type Plugin } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { kidsArquivosLocais } from "./build/kids-arquivos-locais";
import { sites } from "./build/sites-vite-plugin";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// Item 5 (modo-base-real): a versão do app que vai no relato de erro (coluna versao_app): a versão do package.json e, quando
// há git (GitHub Actions, notebook), o hash curto do commit. Vale no dev, no build do Pages e nos testes; sem git, só a versão.
function versaoDoApp() {
  const versao = (JSON.parse(readFileSync("package.json", "utf8")) as { version?: string }).version || "0.0.0";
  try {
    const hash = execFileSync("git", ["rev-parse", "--short", "HEAD"], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    return /^[0-9a-f]{4,40}$/.test(hash) ? `${versao}+${hash}` : versao;
  } catch {
    return versao;
  }
}
process.env.NEXT_PUBLIC_TERRA_VERSAO ??= versaoDoApp();

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async ({ mode }) => {
  // Jogo Kids no modo local: pasta dos arquivos do jogo FORA do repositório (TERRA_KIDS_ARQUIVOS no .env.local).
  // O plugin só age no servidor de desenvolvimento (npm run dev); no build não serve nem copia nada, e o build do
  // Pages fica só com o vinext (contrato em tests/build-pages.test.mjs).
  const pastaKids = loadEnv(mode, process.cwd(), "TERRA_KIDS_").TERRA_KIDS_ARQUIVOS;

  // GitHub Pages (npm run build:pages): site estático, sem Worker/D1 (os dados vêm do Supabase).
  // O Worker e o D1 continuam no projeto e no build normal; só não entram neste.
  if (process.env.TERRA_PAGES === "1") {
    return { plugins: [vinext()] };
  }

  // Testes de navegador num Windows em que o Controle Inteligente de Aplicativos bloqueia o workerd.exe (o programa que
  // o plugin da Cloudflare abre): TERRA_SEM_WORKERD=1 sobe o servidor de desenvolvimento só com o vinext e os arquivos
  // do Kids, sem o Worker/D1 (que o app com a nuvem ligada não usa). Sem a variável, nada muda.
  // Sem o Worker, a mesma regra dele (worker/index.ts, paginaDoApp) fica aqui: caminho sem extensão de arquivo
  // (/treinador/…, /aluno/…, /entrar/…) recebe a página principal; o app lê o endereço no navegador.
  if (process.env.TERRA_SEM_WORKERD === "1") {
    const rotasDoApp: Plugin = {
      name: "terra-rotas-sem-workerd",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          const url = new URL(req.url || "/", "http://local");
          const pagina = (req.method === "GET" || req.method === "HEAD") && url.pathname !== "/" && !/^\/(_|@|api\/|assets\/|node_modules\/|src\/)/.test(url.pathname) && !/\.[A-Za-z0-9]+$/.test(url.pathname);
          if (pagina) req.url = req.originalUrl = "/" + url.search; // o vinext lê o originalUrl
          next();
        });
      },
    };
    return { server: { host: "0.0.0.0", strictPort: true }, plugins: [rotasDoApp, vinext(), kidsArquivosLocais(pastaKids)] };
  }

  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      host: "0.0.0.0",
      port: 5173,
      strictPort: true,
      allowedHosts: ["terminal.local"],
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      vinext(),
      kidsArquivosLocais(pastaKids),
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: localBindingConfig,
      }),
    ],
  };
});
