// Compara duas pastas de captura: innerText (byte a byte, sem diferença de fim de linha) e pixels (PNG decodificado).
// Uso: node comparar.mjs <pasta A> <pasta B> <arquivo de saída>
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(new URL("../../../package.json", import.meta.url));
const sharp = require("sharp");

const [a, b, saida] = process.argv.slice(2);
const linhas = [];
let textoIgual = 0, textoTotal = 0, pixelIgual = 0, pixelTotal = 0;
const lf = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
for (const nome of readdirSync(a).filter(n => /-\d+\.txt$/.test(n)).sort()) {
  textoTotal++;
  const igual = lf(path.join(a, nome)) === lf(path.join(b, nome));
  if (igual) textoIgual++;
  else {
    const la = lf(path.join(a, nome)).split("\n"), lb = lf(path.join(b, nome)).split("\n");
    const i = la.findIndex((linha, k) => linha !== lb[k]);
    linhas.push(`${nome}: TEXTO DIFERENTE na linha ${i + 1}: ${JSON.stringify(la[i])} x ${JSON.stringify(lb[i])}`);
  }
}
for (const nome of readdirSync(a).filter(n => n.endsWith(".png")).sort()) {
  pixelTotal++;
  const [ia, ib] = await Promise.all([path.join(a, nome), path.join(b, nome)].map(f => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (ia.info.width !== ib.info.width || ia.info.height !== ib.info.height) {
    linhas.push(`${nome}: TAMANHO DIFERENTE ${ia.info.width}x${ia.info.height} x ${ib.info.width}x${ib.info.height}`);
    continue;
  }
  let dif = 0;
  for (let i = 0; i < ia.data.length; i += 4) if (ia.data[i] !== ib.data[i] || ia.data[i + 1] !== ib.data[i + 1] || ia.data[i + 2] !== ib.data[i + 2]) dif++;
  const total = ia.info.width * ia.info.height;
  if (!dif) pixelIgual++;
  linhas.push(`${nome}: ${ia.info.width}x${ia.info.height} pixels diferentes=${dif} (${(dif / total * 100).toFixed(4)}%)`);
}
linhas.unshift(`A: ${a}`, `B: ${b}`, `texto (innerText) igual: ${textoIgual}/${textoTotal}`, `pixels idênticos: ${pixelIgual}/${pixelTotal}`, "");
writeFileSync(saida, linhas.join("\n") + "\n");
console.log(linhas.filter(l => !/pixels diferentes=0 /.test(l)).join("\n"));
