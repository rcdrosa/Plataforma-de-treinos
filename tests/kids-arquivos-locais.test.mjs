// Jogo Kids, modo local: o plugin do servidor de desenvolvimento (build/kids-arquivos-locais.ts) que serve os
// arquivos do jogo de uma pasta FORA do repositório. Executa o plugin como o Vite (configureServer + middleware),
// com pastas temporárias. Confere: só responde a quem está no próprio computador (o servidor de desenvolvimento
// escuta na rede); endereço malformado não derruba o servidor; pasta dentro do repositório é recusada, inclusive
// com nome começando por ".." e por atalho (junção) que aponta para dentro dele; nome fora do padrão não é servido.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { kidsArquivosLocais, pastaKidsPermitida } from "../build/kids-arquivos-locais.ts";

const base = mkdtempSync(join(tmpdir(), "terra-kids-plugin-"));
const repo = join(base, "repo");
const fora = join(base, "arquivos-do-jogo");
mkdirSync(join(repo, "sub"), { recursive: true });
mkdirSync(fora);
writeFileSync(join(fora, "vila_ia.webp"), "imagem");
writeFileSync(join(fora, "Nota Solta.txt"), "x");
after(() => rmSync(base, { recursive: true, force: true }));

function middleware(pasta) {
  let fn;
  kidsArquivosLocais(pasta).configureServer({ config: { root: repo, logger: { warn() {} } }, middlewares: { use(_caminho, f) { fn = f; } } });
  return (url, remoteAddress = "127.0.0.1") => new Promise((resolve, reject) => {
    const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(corpo) { resolve({ status: this.statusCode, corpo: corpo === undefined ? "" : String(corpo), headers: this.headers }); } };
    Promise.resolve(fn({ url, socket: { remoteAddress } }, res)).catch(reject);
  });
}

test("serve a lista e o arquivo para o próprio computador (IPv4, IPv6 e IPv4 em IPv6)", async () => {
  const pedir = middleware(fora);
  for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1"]) {
    const lista = await pedir("/lista.json", ip);
    assert.equal(lista.status, 200, ip);
    assert.deepEqual(JSON.parse(lista.corpo), [{ nome: "vila_ia.webp", tamanho: 6 }], "só nomes válidos");
  }
  const arq = await pedir("/vila_ia.webp");
  assert.equal(arq.status, 200); assert.equal(arq.corpo, "imagem"); assert.equal(arq.headers["Content-Type"], "image/webp");
});

test("outro computador da rede não recebe nada (o servidor de desenvolvimento escuta em 0.0.0.0)", async () => {
  const pedir = middleware(fora);
  for (const ip of ["192.168.0.23", "10.0.0.5", "::ffff:192.168.0.23", null]) {
    assert.equal((await pedir("/lista.json", ip)).status, 403, String(ip));
    assert.equal((await pedir("/vila_ia.webp", ip)).status, 403, String(ip));
  }
});

test("endereço malformado responde 404 e não derruba o servidor; nome fora do padrão não é servido", async () => {
  const pedir = middleware(fora);
  assert.equal((await pedir("/%E0")).status, 404);
  assert.equal((await pedir("/..%2F..%2Fsegredo.png")).status, 404);
  assert.equal((await pedir("/Nota%20Solta.txt")).status, 404);
});

test("pasta dentro do repositório é recusada: a própria raiz, subpasta, nome começando por '..' e junção para dentro", () => {
  assert.equal(pastaKidsPermitida(repo, repo), null);
  assert.equal(pastaKidsPermitida(repo, join(repo, "sub")), null);
  mkdirSync(join(repo, "..arte"));
  assert.equal(pastaKidsPermitida(repo, join(repo, "..arte")), null, "'..arte' é uma subpasta, não a pasta de cima");
  const atalho = join(base, "atalho-para-dentro");
  symlinkSync(join(repo, "sub"), atalho, "junction");
  assert.equal(pastaKidsPermitida(repo, atalho), null, "junção que aponta para dentro do repositório");
  assert.equal(pastaKidsPermitida(repo, join(base, "nao-existe")), null, "pasta que não existe");
  assert.ok(pastaKidsPermitida(repo, fora), "pasta fora do repositório vale");
});
