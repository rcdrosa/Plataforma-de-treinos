import type { Metadata } from "next";
// Fontes do Grimório autohospedadas (o app roda offline e no GitHub Pages: nada vem de CDN).
import "@fontsource-variable/fraunces";
import "@fontsource-variable/figtree";
import "./globals.css";
// Telas do Grimório: carregado depois do globals.css para prevalecer sobre as regras antigas.
import "../tema/grimorio/telas.css";
// Jogo Kids (tela cheia; classes kj-, não encostam no resto).
import "../funcionalidades/kids/componentes/kids.css";
import { assetUrl } from "../compartilhado/utilitarios/asset-url";

// As fontes Geist (next/font) foram retiradas: nenhuma regra do CSS usava --font-geist-*, então nunca
// apareciam na tela, e no GitHub Pages os arquivos .woff2 eram pedidos fora do subcaminho (404).

export const metadata: Metadata = {
  title: "RPG TERRA",
  description: "Plataforma de treinos da TERRA — Escola da Força.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: assetUrl("/favicon.svg"),
    shortcut: assetUrl("/favicon.svg"),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
