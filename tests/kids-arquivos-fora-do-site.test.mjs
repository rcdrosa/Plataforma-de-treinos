// Jogo Kids, contrato (categoria C, docs/TESTES-QUE-LEEM-O-CODIGO.md): o repositório é PÚBLICO e o site do Pages
// também. A arte e as músicas do jogo só podem existir no depósito privado "kids" do Supabase.
//   1. Nenhum arquivo do jogo (cenários *_ia.webp, músicas, zooms, miniaturas, atlas, bichos, artes futuras) está nas
//      pastas do repositório (fora de node_modules e das saídas do build).
//   2. O site gerado (dist/, exige `npm run build:pages` ou `npm run build` antes) não tem nenhum desses arquivos,
//      nenhum .mp3 e nenhuma chave secreta do Supabase.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const PULAR = new Set(["node_modules", ".git", "dist", ".vinext", ".wrangler", ".next", ".sites-runtime"]);
// "arquivos-do-jogo" NA RAIZ: pasta de trabalho do Vinicius que pode existir na cópia do Drive; está no .gitignore
// (nunca vai para o GitHub nem para o site). Em qualquer outro lugar (public/arquivos-do-jogo/…) conta. "Jogo Kids"
// saiu do .gitignore (G3, Planeta Terrinha): uma pasta com esse nome no repositório passa a ser conferida também.
const PULAR_NA_RAIZ = new Set(["arquivos-do-jogo"]);

// nomes dos arquivos do jogo (o pacote de hoje e as artes que vão chegar: docs/kids/ARTES.md)
const ARQUIVO_DO_JOGO = [
  /^(vila|gelo|floresta|deserto|pantano)(_ia)?\.(png|webp)$/,
  /^(vila|gelo|floresta|deserto|pantano)_(musica|monstro)\.mp3$/,
  /^(zoom|thumb)_[a-z0-9_]+\.(jpe?g|png|webp)$/,
  /^(uni|aves|fox_192|erm_192|vila_walk|bau|bau_aberto|professor_terra|figurinha)\.(png|webp)$/,
  /^(personagem|monstro)_[a-z0-9_-]+\.(png|webp)$/,
  /^(terrinha|unicornio)_[a-z0-9_-]+\.(png|webp)$/, // tiras do pacote v3 (Professor Terrinha, unicórnio, comemoração)
];
// depois do build o Vite pode acrescentar um código ao nome (vila_ia-AbC123.webp)
const semCodigo = (nome) => nome.replace(/-[A-Za-z0-9_]{6,12}(\.[a-z0-9]+)$/, "$1");
const eDoJogo = (nome) => ARQUIVO_DO_JOGO.some((r) => r.test(nome) || r.test(semCodigo(nome)));

// chave secreta de verdade: a nova (sb_secret_…) ou a antiga, um JWT com role "service_role" (a palavra sozinha
// aparece nos comentários da biblioteca supabase-js e não é chave)
function chavesSecretas(texto) {
  const achadas = texto.match(/sb_secret_[A-Za-z0-9_-]{10,}/g) || [];
  for (const jwt of texto.match(/eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g) || []) {
    try { if (JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")).role === "service_role") achadas.push(`${jwt.slice(0, 12)}…`); } catch { /* não é JWT */ }
  }
  return achadas;
}

async function arquivos(pasta, pular = PULAR, pularAqui = pular === PULAR ? PULAR_NA_RAIZ : new Set()) {
  const saida = [];
  for (const e of await readdir(pasta, { withFileTypes: true })) {
    if (pular.has(e.name) || pularAqui.has(e.name)) continue;
    const caminho = join(pasta, e.name);
    if (e.isDirectory()) saida.push(...await arquivos(caminho, pular, new Set()));
    else saida.push(caminho);
  }
  return saida;
}

test("o detector de chave secreta pega sb_secret_ e JWT service_role, e não a palavra nem a chave publicável", () => {
  const jwt = (role) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role, iss: "supabase" })).toString("base64url")}.assinaturaassinatura`;
  assert.equal(chavesSecretas(`const k = "sb_secret_abcdefghijklmnop";`).length, 1);
  assert.equal(chavesSecretas(`const k = "${jwt("service_role")}";`).length, 1);
  assert.equal(chavesSecretas(`const k = "${jwt("anon")}"; // Never expose your service_role key`).length, 0);
  assert.equal(chavesSecretas(`const k = "sb_publishable_abcdefghijklmnop";`).length, 0);
});

test("o reconhecedor de nomes pega os arquivos do pacote e deixa passar os do site", () => {
  for (const n of ["vila_ia.webp", "gelo_musica.mp3", "floresta_monstro.mp3", "zoom_floresta_1_maldito.jpg", "thumb_vila.jpg", "uni.png", "fox_192.png", "personagem_unicornio.png", "monstro_gelo.png", "vila_ia-Ab12Cd34.webp", "pantano.png"]) assert.ok(eDoJogo(n), n);
  for (const n of ["logo-terra.png", "mestre-ricardo-rr.png", "index-Ab12Cd34.js", "favicon.ico"]) assert.ok(!eDoJogo(n), n);
});

test("nenhum arquivo do jogo (nem .mp3) nas pastas do repositório", async () => {
  const achados = (await arquivos(RAIZ)).map((c) => relative(RAIZ, c)).filter((c) => {
    const nome = c.split(/[\\/]/).pop();
    return eDoJogo(nome) || /\.mp3$/i.test(nome);
  });
  assert.deepEqual(achados, [], "arte e música do jogo só no depósito privado do Supabase");
});

test("o site gerado (dist/) não tem arquivo do jogo, .mp3 nem chave secreta", async () => {
  const dist = join(RAIZ, "dist");
  assert.ok(existsSync(dist), "rode npm.cmd run build:pages (ou build) antes deste teste");
  const todos = await arquivos(dist, new Set());
  assert.ok(todos.length > 0);
  const doJogo = todos.filter((c) => { const nome = c.split(/[\\/]/).pop(); return eDoJogo(nome) || /\.mp3$/i.test(nome); });
  assert.deepEqual(doJogo.map((c) => relative(dist, c)), []);
  for (const c of todos.filter((x) => /\.(js|mjs|html|css|json|txt|map)$/.test(x))) {
    const texto = await readFile(c, "utf8");
    assert.deepEqual(chavesSecretas(texto), [], `${relative(dist, c)} sem chave secreta`);
  }
});
