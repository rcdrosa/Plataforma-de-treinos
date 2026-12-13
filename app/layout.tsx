import type { Metadata } from "next";
import "./globals.css";
import { assetUrl } from "../lib/asset-url";

// As fontes Geist (next/font) foram retiradas: nenhuma regra do CSS usava --font-geist-*, então nunca
// apareciam na tela, e no GitHub Pages os arquivos .woff2 eram pedidos fora do subcaminho (404).

export const metadata: Metadata = {
  title: "Starter Project",
  description: "A clean starting point for building your site.",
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
