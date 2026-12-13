import type { NextConfig } from "next";

// Publicação no GitHub Pages (npm run build:pages): site estático servido em
// https://<usuário>.github.io/Plataforma-de-treinos/. Fora desse modo nada muda.
export const PAGES_BASE_PATH = "/Plataforma-de-treinos";
const pages = process.env.TERRA_PAGES === "1";

const nextConfig: NextConfig = pages
  ? {
      output: "export",
      basePath: PAGES_BASE_PATH,
      assetPrefix: PAGES_BASE_PATH,
      images: { unoptimized: true },
    }
  : {};

export default nextConfig;
