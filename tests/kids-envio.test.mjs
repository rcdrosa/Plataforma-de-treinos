// Jogo Kids: envio dos arquivos para o depósito privado (scripts/enviar-kids.mjs + src/funcionalidades/kids/envio-kids.mjs)
// com o Supabase falso (tests/helpers/fake-cloud.mjs), sem rede. Ensaio de ponta a ponta: o que o script envia é o
// que o jogo baixa depois (fonteSupabase + baixarArquivos). E o script recusa rodar sem terminal (não aceita senha
// vinda de arquivo ou de outro programa).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fakeSupabaseKids } from "./helpers/fake-cloud.mjs";
import { conferirEnvio, enviarArquivos, LIMITE_ARQUIVO, separarArquivos } from "../src/funcionalidades/kids/envio-kids.mjs";
import { baixarArquivos, fonteSupabase } from "../src/funcionalidades/kids/arquivos-kids.mjs";
import { ARQUIVOS_OBRIGATORIOS } from "../src/funcionalidades/kids/config/temporada-1.mjs";

// a pasta do pacote (27 arquivos), com tamanhos pequenos no lugar dos de verdade
const PACOTE = ["aves.png", "deserto.png", "deserto_ia.webp", "erm_192.png", "floresta.png", "floresta_ia.webp", "floresta_monstro.mp3", "floresta_musica.mp3", "fox_192.png", "gelo.png", "gelo_ia.webp", "gelo_monstro.mp3", "gelo_musica.mp3", "pantano.png", "pantano_ia.webp", "thumb_deserto.jpg", "thumb_floresta.jpg", "thumb_gelo.jpg", "thumb_pantano.jpg", "thumb_vila.jpg", "uni.png", "vila.png", "vila_ia.webp", "vila_musica.mp3", "vila_walk.png", "zoom_floresta_1.jpg", "zoom_floresta_1_maldito.jpg"];
const arquivo = (nome, tamanho = 10 + nome.length) => ({ nome, tamanho, ler: async () => new Uint8Array(tamanho).fill(nome.length) });

test("separar: os 27 do pacote → 21 vão; os 5 cenários originais e o vila_walk ficam de fora; nome estranho e grande demais não vão", () => {
  const { enviar, ignorados, recusados } = separarArquivos([...PACOTE.map((n) => arquivo(n)), arquivo("Foto Minha.PNG"), arquivo("enorme.webp", LIMITE_ARQUIVO + 1), arquivo("vazio.png", 0), arquivo("notas.txt")]);
  assert.equal(enviar.length, 21);
  assert.deepEqual(ignorados, ["deserto.png", "floresta.png", "gelo.png", "pantano.png", "vila.png", "vila_walk.png"]);
  assert.deepEqual(recusados.map((r) => r.nome).sort(), ["Foto Minha.PNG", "enorme.webp", "notas.txt", "vazio.png"]);
  for (const n of ARQUIVOS_OBRIGATORIOS) assert.ok(enviar.some((a) => a.nome === n), `vai o obrigatório ${n}`);
});

test("envio: cada arquivo vai para kids/v1/ com o tipo certo e substituindo (upsert); a conferência pela lista bate nome e tamanho", async () => {
  const { state, supabase } = fakeSupabaseKids();
  const { enviar } = separarArquivos(PACOTE.map((n) => arquivo(n)));
  const progresso = [];
  const r = await enviarArquivos(supabase, enviar, (p) => progresso.push(p.feitos));
  assert.equal(r.enviados.length, 21); assert.deepEqual(r.falhas, []);
  assert.deepEqual(progresso, Array.from({ length: 21 }, (_, i) => i + 1));
  assert.ok(state.chamadas.includes("upload:kids/v1/vila_ia.webp:image/webp:upsert"));
  assert.ok(state.chamadas.includes("upload:kids/v1/vila_musica.mp3:audio/mpeg:upsert"));
  assert.ok(state.chamadas.includes("upload:kids/v1/zoom_floresta_1.jpg:image/jpeg:upsert"));
  assert.ok(state.chamadas.includes("upload:kids/v1/uni.png:image/png:upsert"));
  assert.ok(!state.chamadas.some((c) => c.includes("vila_walk") || c.includes("/vila.png")), "o que o jogo não usa não vai");
  const c = await conferirEnvio(supabase, enviar);
  assert.equal(c.ok, true); assert.equal(c.totalNoDeposito, 21);
  // rodar de novo só substitui (nada duplica, nada falha)
  const de_novo = await enviarArquivos(supabase, enviar);
  assert.equal(de_novo.falhas.length, 0);
  assert.equal((await conferirEnvio(supabase, enviar)).totalNoDeposito, 21);
});

test("conferência: arquivo que não chegou ou chegou com outro tamanho aparece; sessão caída vira falha de cada arquivo", async () => {
  const { state, supabase } = fakeSupabaseKids();
  const lista = [arquivo("vila_ia.webp", 50), arquivo("uni.png", 40)];
  await enviarArquivos(supabase, [lista[0]]);
  state.objetos.set("kids/v1/vila_ia.webp", { bytes: Buffer.alloc(49), tipo: "image/webp" }); // chegou cortado
  const c = await conferirEnvio(supabase, lista);
  assert.equal(c.ok, false);
  assert.deepEqual(c.faltando, ["uni.png"]);
  assert.deepEqual(c.tamanhoErrado, [{ nome: "vila_ia.webp", esperado: 50, noDeposito: 49 }]);
  state.autenticado = false;
  const r = await enviarArquivos(supabase, lista);
  assert.equal(r.enviados.length, 0);
  assert.deepEqual(r.falhas.map((f) => f.nome), ["vila_ia.webp", "uni.png"]);
  assert.match(r.falhas[0].motivo, /JWT/);
  assert.equal((await conferirEnvio(supabase, lista)).ok, false);
});

test("ensaio de ponta a ponta: o que o envio põe no depósito é o que o jogo baixa (com a sessão da equipe)", async () => {
  const { supabase } = fakeSupabaseKids();
  const { enviar } = separarArquivos(PACOTE.map((n) => arquivo(n)));
  await enviarArquivos(supabase, enviar);
  const blobs = await baixarArquivos(fonteSupabase(supabase));
  assert.equal(blobs.size, 21);
  for (const a of enviar) assert.equal(blobs.get(a.nome).size, a.tamanho, `${a.nome} igual ao enviado`);
});

test("script: sem terminal (entrada de outro programa) recusa antes de ler qualquer configuração ou pedir senha", () => {
  const r = spawnSync(process.execPath, ["scripts/enviar-kids.mjs", "pasta-qualquer"], { input: "email\nsenha\n", encoding: "utf8", timeout: 30000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr + r.stdout, /Rode no PowerShell/);
  assert.doesNotMatch(r.stdout, /Supabase:|senha/i);
});
