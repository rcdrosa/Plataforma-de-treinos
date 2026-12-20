// Jogo Kids, modo local (npm run dev sem nuvem): serve os arquivos do jogo de uma pasta FORA do repositório,
// indicada em .env.local por TERRA_KIDS_ARQUIVOS (ex.: TERRA_KIDS_ARQUIVOS=G:\Jogo Kids pacote\arquivos-do-jogo).
// Só no servidor de desenvolvimento (apply: "serve"): nada disto entra no build nem no site publicado.
// Endereços: /__kids-arquivos/lista.json (nomes e tamanhos) e /__kids-arquivos/<nome>.
// O servidor de desenvolvimento escuta na rede (host 0.0.0.0): estes endereços só respondem ao próprio computador.
import { realpathSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { Plugin } from "vite";

const NOME_VALIDO = /^[a-z0-9][a-z0-9_-]{0,80}\.(png|webp|jpe?g|mp3)$/;
const TIPO: Record<string, string> = { png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", mp3: "audio/mpeg" };

const real = (caminho: string): string | null => { try { return realpathSync.native(resolve(caminho)); } catch { return null; } };

/**
 * A pasta só vale se existir e ficar FORA do repositório (o repositório é público). Compara os caminhos reais
 * (uma junção ou letra de unidade que aponta para dentro do repositório também é recusada).
 */
export function pastaKidsPermitida(raizProjeto: string, pasta: string | undefined): string | null {
  if (!pasta) return null;
  const absoluta = real(pasta), raiz = real(raizProjeto) ?? resolve(raizProjeto);
  if (!absoluta) return null;
  const rel = relative(raiz, absoluta);
  const fora = rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);
  return fora ? absoluta : null;
}

const LOCAL = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

export function kidsArquivosLocais(pasta: string | undefined): Plugin {
  return {
    name: "terra-kids-arquivos-locais",
    apply: "serve",
    configureServer(server) {
      const raiz = server.config.root;
      const permitida = pastaKidsPermitida(raiz, pasta);
      if (pasta && !permitida) server.config.logger.warn("[kids] TERRA_KIDS_ARQUIVOS aponta para dentro do repositório: recusado (o repositório é público).");
      server.middlewares.use("/__kids-arquivos", async (req, res) => {
        const nao = (codigo: number) => { res.statusCode = codigo; res.end(); };
        if (!LOCAL.has(String(req.socket?.remoteAddress || ""))) return nao(403);
        if (!permitida) return nao(404);
        try {
          const caminho = decodeURIComponent(String(req.url || "/").split("?")[0]).replace(/^\/+/, "");
          if (caminho === "lista.json") {
            const nomes = (await readdir(permitida)).filter((n) => NOME_VALIDO.test(n));
            const lista = await Promise.all(nomes.map(async (nome) => ({ nome, tamanho: (await stat(join(permitida, nome))).size })));
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.setHeader("Cache-Control", "no-store");
            return res.end(JSON.stringify(lista));
          }
          if (!NOME_VALIDO.test(caminho)) return nao(404);
          const bytes = await readFile(join(permitida, caminho));
          res.setHeader("Content-Type", TIPO[caminho.split(".").pop() || ""] || "application/octet-stream");
          res.setHeader("Cache-Control", "no-store");
          return res.end(bytes);
        } catch {
          return nao(404);
        }
      });
    },
  };
}
