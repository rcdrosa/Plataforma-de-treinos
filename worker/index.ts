/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import type { D1Binding } from "../db";
import { handleWorkoutHistoryApi } from "./api-historico";

interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: AssetFetcher;
  DB: D1Binding;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

function paginaDoApp(request: Request, url: URL) {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (url.pathname === "/" || url.pathname.startsWith("/_") || url.pathname.startsWith("/api/") || url.pathname.startsWith("/assets/")) return false;
  return !/\.[A-Za-z0-9]+$/.test(url.pathname);
}

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    if (url.pathname === "/api/workout-history") {
      return handleWorkoutHistoryApi(request, env.DB);
    }

    // Rotas em português (/aluno/…, /treinador/…, /entrar/…): o app tem uma página só, que lê o
    // endereço no navegador (src/app/rotas.mjs). Caminho sem extensão de arquivo recebe a página principal;
    // rota desconhecida também (o app mostra a seleção de perfil).
    if (paginaDoApp(request, url)) {
      const principal = new URL(request.url);
      principal.pathname = "/";
      return handler.fetch(new Request(principal, request), env, ctx);
    }

    return handler.fetch(request, env, ctx);
  },
};

export default worker;
