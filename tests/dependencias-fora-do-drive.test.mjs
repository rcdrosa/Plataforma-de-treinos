// As dependências (node_modules) e o cache do npm ficam fora do Google Drive, em %LOCALAPPDATA%:
// o npm ci dentro do Drive quebra (TAR_ENTRY_ERROR) e o G: do Drive não aceita atalho de pasta (junção).
// Os comandos rodam numa cópia de trabalho em %LOCALAPPDATA%\PlataformaTerra\trabalho, atualizada a partir do Drive.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  copiarUm,
  espelhar,
  estaNoEspelho,
  pastasLocaisDoPc,
  removerNodeModulesDoProjeto,
} from "../scripts/dependencias-locais.mjs";

test("no Windows, cópia de trabalho e cache vão para %LOCALAPPDATA%\\PlataformaTerra", () => {
  const base = path.join("C:\\Users\\alguem\\AppData\\Local", "PlataformaTerra");
  const pastas = pastasLocaisDoPc({ plataforma: "win32", env: { LOCALAPPDATA: "C:\\Users\\alguem\\AppData\\Local" } });
  assert.deepEqual(pastas, { base, trabalho: path.join(base, "trabalho"), runtime: path.join(base, "runtime") });
  assert.equal(estaNoEspelho(path.join(base, "trabalho"), pastas), true);
  assert.equal(estaNoEspelho("G:\\My Drive\\Claude Projects\\Plataforma Terra", pastas), false);
});

test("fora do Windows (GitHub Actions) ou sem LOCALAPPDATA, nada muda; TERRA_DEPS_DIR escolhe outra pasta", () => {
  assert.equal(pastasLocaisDoPc({ plataforma: "linux", env: { LOCALAPPDATA: "/x" } }), null);
  assert.equal(pastasLocaisDoPc({ plataforma: "win32", env: {} }), null);
  assert.equal(pastasLocaisDoPc({ plataforma: "linux", env: { TERRA_DEPS_DIR: "/opt/t" } }).trabalho, path.join("/opt/t", "trabalho"));
});

async function montar(t) {
  const raiz = await mkdtemp(path.join(os.tmpdir(), "terra-espelho-"));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const origem = path.join(raiz, "drive");
  const destino = path.join(raiz, "trabalho");
  const escrever = async (rel, texto) => {
    await mkdir(path.dirname(path.join(origem, rel)), { recursive: true });
    await writeFile(path.join(origem, rel), texto);
  };
  return { origem, destino, escrever };
}

test("espelhar copia só o que mudou, apaga o que saiu do projeto e não toca no node_modules da cópia", async (t) => {
  const { origem, destino, escrever } = await montar(t);
  await escrever("package.json", "{}");
  await escrever("src/a.ts", "a1");
  await escrever("src/b.ts", "b1");
  await mkdir(path.join(destino, "node_modules", "react"), { recursive: true });
  await writeFile(path.join(destino, "node_modules", "react", "index.js"), "react");

  assert.deepEqual(await espelhar(origem, destino, ["package.json", "src/a.ts", "src/b.ts"]), { copiados: 3, apagados: 0 });
  assert.deepEqual(await espelhar(origem, destino, ["package.json", "src/a.ts", "src/b.ts"]), { copiados: 0, apagados: 0 }, "nada mudou");

  await escrever("src/a.ts", "a2 maior");
  await rm(path.join(origem, "src/b.ts"));
  assert.deepEqual(await espelhar(origem, destino, ["package.json", "src/a.ts"]), { copiados: 1, apagados: 1 });
  assert.equal(await readFile(path.join(destino, "src/a.ts"), "utf8"), "a2 maior");
  await assert.rejects(stat(path.join(destino, "src/b.ts")), { code: "ENOENT" });
  assert.equal(await readFile(path.join(destino, "node_modules/react/index.js"), "utf8"), "react", "dependências intactas");
});

test("mudança com o mesmo tamanho também é copiada (data diferente)", async (t) => {
  const { origem, destino, escrever } = await montar(t);
  await escrever("x.ts", "aaa");
  await espelhar(origem, destino, ["x.ts"]);
  await escrever("x.ts", "bbb");
  const depois = new Date(Date.now() + 5000);
  await utimes(path.join(origem, "x.ts"), depois, depois);
  assert.deepEqual(await espelhar(origem, destino, ["x.ts"]), { copiados: 1, apagados: 0 });
  assert.equal(await readFile(path.join(destino, "x.ts"), "utf8"), "bbb");
});

test("copiarUm (usado pelo dev ao vivo) copia o arquivo novo e apaga o que sumiu; recusa caminho para fora", async (t) => {
  const { origem, destino, escrever } = await montar(t);
  await escrever("src/novo.ts", "n");
  assert.equal(await copiarUm(origem, destino, "src/novo.ts"), "copiado");
  assert.equal(await readFile(path.join(destino, "src/novo.ts"), "utf8"), "n");
  await rm(path.join(origem, "src/novo.ts"));
  assert.equal(await copiarUm(origem, destino, "src/novo.ts"), "apagado");
  await assert.rejects(stat(path.join(destino, "src/novo.ts")), { code: "ENOENT" });
  assert.equal(await copiarUm(origem, destino, "../fora.txt"), "ignorado");
  assert.equal(await copiarUm(origem, destino, "node_modules/x.js"), "ignorado");
  assert.equal(await copiarUm(origem, destino, ".git/HEAD"), "ignorado");
});

test("o node_modules quebrado do Drive é apagado", async (t) => {
  const { origem, escrever } = await montar(t);
  await escrever("node_modules/pacote/lixo.txt", "meio instalado");
  await removerNodeModulesDoProjeto(origem);
  await assert.rejects(stat(path.join(origem, "node_modules")), { code: "ENOENT" });
  await removerNodeModulesDoProjeto(origem); // sem pasta: não dá erro
});
