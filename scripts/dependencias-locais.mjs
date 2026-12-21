// Onde ficam as dependências (node_modules) e o cache do npm neste computador.
// No Windows, fora do Google Drive: o npm ci dentro do Drive quebra (TAR_ENTRY_ERROR) e o G: do Drive
// não aceita atalho de pasta (junção nem link simbólico). Por isso os comandos rodam numa CÓPIA DE TRABALHO
// em %LOCALAPPDATA%\PlataformaTerra\trabalho, que tem o node_modules de verdade e é atualizada a partir do
// Drive antes de cada comando (e, no dev, a cada arquivo salvo). O Drive continua sendo a fonte: código e git.
import { copyFile, lstat, mkdir, readFile, rm, stat, unlink, utimes, writeFile } from "node:fs/promises";
import path from "node:path";

const MANIFESTO = ".espelho-arquivos.json";
// pastas que nunca vão para a cópia (nem voltam): dependências, git, saídas de build e caches
const FORA = new Set(["node_modules", ".git", "dist", ".vinext", ".sites-runtime", ".wrangler", ".next"]);

export function pastasLocaisDoPc({ plataforma = process.platform, env = process.env } = {}) {
  let base = env.TERRA_DEPS_DIR;
  if (!base && plataforma === "win32" && env.LOCALAPPDATA) base = path.join(env.LOCALAPPDATA, "PlataformaTerra");
  if (!base) return null;
  return { base, trabalho: path.join(base, "trabalho"), runtime: path.join(base, "runtime") };
}

export function estaNoEspelho(projeto, pastas = pastasLocaisDoPc()) {
  if (!pastas) return false;
  const rel = path.relative(path.resolve(pastas.trabalho), path.resolve(projeto));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

// caminho relativo seguro, dentro do projeto e fora das pastas excluídas; senão null
function relativoValido(rel) {
  const normal = path.normalize(rel);
  if (!normal || normal.startsWith("..") || path.isAbsolute(normal)) return null;
  if (FORA.has(normal.split(path.sep)[0])) return null;
  if (path.basename(normal) === MANIFESTO) return null;
  return normal;
}

async function info(arquivo) {
  try { return await stat(arquivo); } catch (erro) { if (erro?.code === "ENOENT") return null; throw erro; }
}

async function copiarSeMudou(origem, destino, rel) {
  const de = path.join(origem, rel);
  const para = path.join(destino, rel);
  const a = await info(de);
  if (!a?.isFile()) return false;
  const b = await info(para);
  // a data copiada pode voltar com 1 ms de diferença (arredondamento do Windows): tolerância de 2 ms
  if (b && b.size === a.size && Math.abs(b.mtimeMs - a.mtimeMs) < 2) return false;
  await mkdir(path.dirname(para), { recursive: true });
  await copyFile(de, para);
  await utimes(para, a.atime, a.mtime); // mesma data: a próxima comparação sabe que já está igual
  return true;
}

// Deixa `destino` com os mesmos `arquivos` (relativos) que `origem`. Só apaga o que ELE copiou antes
// (lista em .espelho-arquivos.json): node_modules e saídas de build da cópia ficam intactos.
export async function espelhar(origem, destino, arquivos) {
  await mkdir(destino, { recursive: true });
  const lista = [...new Set(arquivos.map(relativoValido).filter(Boolean))];
  let anteriores = [];
  try { anteriores = JSON.parse(await readFile(path.join(destino, MANIFESTO), "utf8")); } catch { /* primeira vez */ }

  let copiados = 0;
  const fila = [...lista];
  const trabalhar = async () => {
    for (let rel = fila.shift(); rel !== undefined; rel = fila.shift()) {
      if (await copiarSeMudou(origem, destino, rel)) copiados++;
    }
  };
  await Promise.all(Array.from({ length: 16 }, trabalhar)); // o Drive responde devagar: 16 de cada vez

  const atuais = new Set(lista);
  let apagados = 0;
  for (const rel of anteriores) {
    const valido = relativoValido(rel);
    if (!valido || atuais.has(valido)) continue;
    await rm(path.join(destino, valido), { force: true });
    apagados++;
  }
  await writeFile(path.join(destino, MANIFESTO), JSON.stringify(lista));
  return { copiados, apagados };
}

// Um arquivo só (o dev ao vivo chama a cada mudança no Drive): copia se existe, apaga se sumiu.
export async function copiarUm(origem, destino, rel) {
  const valido = relativoValido(rel);
  if (!valido) return "ignorado";
  const a = await info(path.join(origem, valido));
  if (a?.isFile()) return (await copiarSeMudou(origem, destino, valido)) ? "copiado" : "igual";
  if (a) return "ignorado"; // pasta: os arquivos dela chegam um por um
  await rm(path.join(destino, valido), { force: true });
  return "apagado";
}

// Tira o node_modules do projeto (pasta quebrada de uma instalação dentro do Drive, ou atalho antigo)
// sem tocar no destino de um atalho.
export async function removerNodeModulesDoProjeto(projeto) {
  const alvo = path.join(projeto, "node_modules");
  let dados;
  try { dados = await lstat(alvo); } catch (erro) { if (erro?.code === "ENOENT") return; throw erro; }
  if (dados.isSymbolicLink()) await unlink(alvo);
  else await rm(alvo, { recursive: true, force: true, maxRetries: 3 });
}
