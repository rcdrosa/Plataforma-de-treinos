// Servidor estático que imita o GitHub Pages: arquivo existente -> 200; pasta -> index.html; senão 404.html com 404.
// Uso: node servidor.mjs <pasta raiz (contém Plataforma-de-treinos/)> <porta>
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const [raiz, porta] = process.argv.slice(2);
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg" };
const tipo = (f) => TIPOS[path.extname(f).toLowerCase()] || "application/octet-stream";

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  let alvo = path.join(raiz, decodeURIComponent(url.pathname));
  try {
    const info = await stat(alvo);
    if (info.isDirectory()) alvo = path.join(alvo, "index.html");
    const corpo = await readFile(alvo);
    res.writeHead(200, { "content-type": tipo(alvo) });
    res.end(corpo);
  } catch {
    try {
      const corpo = await readFile(path.join(raiz, "Plataforma-de-treinos", "404.html"));
      res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
      res.end(corpo);
    } catch { res.writeHead(404); res.end("404"); }
  }
}).listen(Number(porta), "127.0.0.1", () => console.log(`servindo ${raiz} em http://127.0.0.1:${porta}/`));
