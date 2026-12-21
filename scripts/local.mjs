// Roda um comando do projeto (um script do package.json) na cópia de trabalho deste PC, fora do Google Drive.
//   node scripts/local.mjs dev
//   node scripts/local.mjs kids:enviar "G:\My Drive\...\arquivos-do-jogo"
//   node scripts/local.mjs install:ci        (reinstala as dependências na cópia)
// Antes de rodar: copia do Drive o que mudou (git ls-files + .env*), instala as dependências se o
// package-lock.json mudou e, no dev, continua copiando cada arquivo salvo no Drive (o Vite recarrega).
// Fora do Windows (GitHub Actions) ou já dentro da cópia, roda o comando ali mesmo, sem copiar.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, watch } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  copiarUm,
  espelhar,
  estaNoEspelho,
  pastasLocaisDoPc,
  removerNodeModulesDoProjeto,
} from "./dependencias-locais.mjs";

const projeto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function npmCli() {
  const candidatos = [process.env.npm_execpath, path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js")];
  const achado = candidatos.find((c) => c && /npm-cli\.js$/.test(c) && existsSync(c));
  if (!achado) throw new Error("Não achei o npm junto do Node. Reinstale o Node.js (que traz o npm).");
  return achado;
}

function rodarNpm(pasta, argumentos) {
  return new Promise((resolve, reject) => {
    const filho = spawn(process.execPath, [npmCli(), ...argumentos], { cwd: pasta, stdio: "inherit" });
    filho.once("error", reject);
    filho.once("exit", (codigo, sinal) => resolve(sinal ? 1 : (codigo ?? 1)));
  });
}

function arquivosDoProjeto() {
  let saida;
  try {
    saida = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: projeto, maxBuffer: 64 * 1024 * 1024 });
  } catch {
    throw new Error("Não consegui listar os arquivos com o git. Confira se o Git está instalado neste PC.");
  }
  const lista = saida.toString("utf8").split("\0").filter(Boolean);
  // configurações locais (.env.local, .env.cloud.local): o git ignora, mas o app e os scripts precisam delas
  for (const nome of readdirSync(projeto)) if (/^\.env/.test(nome)) lista.push(nome);
  return lista.filter((rel) => existsSync(path.join(projeto, rel)));
}

const hashDoLock = (pasta) => createHash("sha256").update(readFileSync(path.join(pasta, "package-lock.json"))).digest("hex");
function instalado(pasta) {
  try {
    const marca = JSON.parse(readFileSync(path.join(pasta, "node_modules", ".sites-install.json"), "utf8"));
    return marca.lockfile_sha256 === hashDoLock(pasta);
  } catch { return false; }
}

function vigiarDrive(trabalho) {
  const pendentes = new Set();
  let timer;
  const descarregar = async () => {
    const lote = [...pendentes];
    pendentes.clear();
    for (const rel of lote) {
      try {
        const r = await copiarUm(projeto, trabalho, rel);
        if (r === "copiado" || r === "apagado") console.log(`[local] ${r}: ${rel}`);
      } catch (erro) { console.error(`[local] não copiei ${rel}: ${erro.message}`); }
    }
  };
  const vigia = watch(projeto, { recursive: true }, (_evento, nome) => {
    if (!nome) return;
    pendentes.add(nome.toString());
    clearTimeout(timer);
    timer = setTimeout(descarregar, 250);
  });
  return () => { clearTimeout(timer); vigia.close(); };
}

async function main() {
  const [script, ...argumentos] = process.argv.slice(2);
  if (!script) throw new Error('Diga o comando. Ex.: node scripts/local.mjs dev   ou   node scripts/local.mjs kids:enviar "<pasta>"');
  const extras = argumentos.length ? ["--", ...argumentos] : [];
  const pastas = pastasLocaisDoPc();

  if (!pastas || estaNoEspelho(projeto, pastas)) return await rodarNpm(projeto, ["run", script, ...extras]);

  const { trabalho } = pastas;
  console.log(`[local] cópia de trabalho: ${trabalho}`);
  await removerNodeModulesDoProjeto(projeto); // resto de uma instalação dentro do Drive (quebra o Drive e o git status)
  const inicio = Date.now();
  const { copiados, apagados } = await espelhar(projeto, trabalho, arquivosDoProjeto());
  console.log(`[local] atualizada a partir do Drive: ${copiados} copiado(s), ${apagados} apagado(s) (${Math.round((Date.now() - inicio) / 1000)} s)`);

  if (script === "install:ci" || !instalado(trabalho)) {
    console.log("[local] instalando as dependências na cópia (fora do Drive)…");
    const codigo = await rodarNpm(trabalho, ["run", "install:ci"]);
    if (codigo !== 0 || script === "install:ci") return codigo;
  }

  const parar = script.startsWith("dev") ? vigiarDrive(trabalho) : () => {};
  try { return await rodarNpm(trabalho, ["run", script, ...extras]); }
  finally { parar(); }
}

main().then(
  (codigo) => { process.exitCode = codigo; },
  (erro) => { console.error(erro instanceof Error ? erro.message : erro); process.exitCode = 1; },
);
