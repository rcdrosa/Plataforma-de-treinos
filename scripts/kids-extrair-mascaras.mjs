#!/usr/bin/env node
// Jogo Kids: copia as MÁSCARAS DE CAMINHO do protótipo (WALKDATA e WALKUNDER de prototipo-referencia.html) para
// src/funcionalidades/kids/dados/mascaras-caminho.mjs.
//
//   node scripts/kids-extrair-mascaras.mjs "<pasta do pacote>/prototipo-referencia.html"
//
// As máscaras são só o desenho em preto e branco de onde o personagem anda (1672x941, PNG em base64), não a arte:
// por isso ficam no repositório (os testes conferem com elas que as paradas são alcançáveis). Cenários, sprites e
// músicas NUNCA entram no repositório: vão para o depósito privado "kids" (npm.cmd run kids:enviar).
// Rodar de novo só quando o Vinicius mudar as máscaras no protótipo.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const origem = process.argv[2];
if (!origem) {
  console.error('Uso: node scripts/kids-extrair-mascaras.mjs "<pasta do pacote>/prototipo-referencia.html"');
  process.exit(2);
}
const html = readFileSync(origem, "utf8");

function objeto(nome) {
  const linha = html.split(/\r?\n/).find((l) => l.startsWith(`const ${nome}={`));
  if (!linha) throw new Error(`Não achei "const ${nome}=" no protótipo.`);
  const json = linha.slice(`const ${nome}=`.length).replace(/;\s*$/, "");
  const valor = JSON.parse(json);
  for (const [cena, uri] of Object.entries(valor)) {
    if (typeof uri !== "string" || !uri.startsWith("data:image/png;base64,")) throw new Error(`${nome}.${cena} não é um PNG em base64.`);
  }
  return valor;
}

const caminho = objeto("WALKDATA");
const embaixo = objeto("WALKUNDER");
const destino = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "funcionalidades", "kids", "dados", "mascaras-caminho.mjs");
const texto = [
  "// GERADO por scripts/kids-extrair-mascaras.mjs a partir de prototipo-referencia.html (pacote do Jogo Kids). Não editar à mão.",
  "// MASCARAS_CAMINHO: onde o personagem anda (branco = caminho). MASCARAS_EMBAIXO: trechos do caminho que passam por baixo",
  "// de pontes/arcos (o personagem aparece em silhueta). PNG 1672x941 em tons de cinza, em base64.",
  `export const MASCARAS_CAMINHO = Object.freeze(${JSON.stringify(caminho, null, 0)});`,
  `export const MASCARAS_EMBAIXO = Object.freeze(${JSON.stringify(embaixo, null, 0)});`,
  "",
].join("\n");
writeFileSync(destino, texto);
console.log(`Gravado ${destino} (${Object.keys(caminho).join(", ")}; embaixo: ${Object.keys(embaixo).join(", ") || "nenhum"}).`);
