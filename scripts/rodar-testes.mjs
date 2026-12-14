// Roda uma fatia da suíte, sem mudar o `test:all` nem o CI:
//   node scripts/rodar-testes.mjs rapido      testes que NÃO abrem navegador (segundos)
//   node scripts/rodar-testes.mjs navegador   só os que abrem o Chrome (minutos; precisa de Chrome)
//   node scripts/rodar-testes.mjs listar      mostra a divisão, sem rodar
// Um teste é "de navegador" quando importa tests/helpers/browser.mjs (connectBrowser/startViteApp).
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pasta = fileURLToPath(new URL("../tests/", import.meta.url));
const arquivos = readdirSync(pasta).filter(nome => nome.endsWith(".test.mjs")).sort();
const abreNavegador = nome => /helpers\/browser\.mjs/.test(readFileSync(join(pasta, nome), "utf8"));
const navegador = arquivos.filter(abreNavegador);
const rapido = arquivos.filter(nome => !abreNavegador(nome));

const modo = process.argv[2];
if (!["rapido", "navegador", "listar"].includes(modo)) {
  console.error("Uso: node scripts/rodar-testes.mjs rapido | navegador | listar");
  process.exit(2);
}
if (modo === "listar") {
  console.log(`rapido (${rapido.length}):\n  ${rapido.join("\n  ")}\n\nnavegador (${navegador.length}):\n  ${navegador.join("\n  ")}`);
  process.exit(0);
}
const escolhidos = (modo === "rapido" ? rapido : navegador).map(nome => `tests/${nome}`);
console.log(`${modo}: ${escolhidos.length} arquivos de teste`);
const resultado = spawnSync(process.execPath, ["--test", "--test-concurrency=1", "--test-timeout=120000", ...escolhidos], { stdio: "inherit" });
process.exit(resultado.status ?? 1);
