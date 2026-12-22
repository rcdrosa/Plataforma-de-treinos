// Mede o "pacote principal" do build:pages: os .js pré-carregados pelo index.html (modulepreload) e procura o three.js.
// Uso: node scripts/tamanho-pacote-pages.mjs <pasta dist/client>. Usado no relatório do Planeta Terrinha (Fase 3e).
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
const dir = process.argv[2];
const html = readFileSync(path.join(dir, "index.html"), "utf8");
const pre = [...new Set([...html.matchAll(/modulepreload" href="[^"]*\/assets\/([^"]+\.js)"/g)].map((m) => m[1]))];
const temThree = (f) => /WebGLRenderer|three\.js|REVISION\s*=\s*"170"|const t="170"/.test(readFileSync(path.join(dir, "assets", f), "utf8"));
let total = 0;
for (const f of pre) { const n = statSync(path.join(dir, "assets", f)).size; total += n; console.log(`principal  ${f}  ${n} bytes  three:${temThree(f) ? "SIM" : "não"}`); }
console.log(`TOTAL do pacote principal: ${total} bytes`);
for (const f of readdirSync(path.join(dir, "assets")).filter((x) => x.endsWith(".js") && !pre.includes(x))) console.log(`sob demanda ${f}  ${statSync(path.join(dir, "assets", f)).size} bytes  three:${temThree(f) ? "SIM" : "não"}`);
