// Planeta Terrinha: a música no navegador de verdade (relato de 23/12/2026 02:35, "música não toca"). Modo local, arquivos
// do jogo FALSOS, com um mp3 CURTO DE VERDADE (só silêncio, feito pelo teste: mp3Silencioso) como vila_musica.mp3 e
// gelo_musica.mp3. Os cliques que contam como gesto da criança são cliques de verdade (Input.dispatchMouseEvent), não
// el.click(): é o que o navegador exige para deixar tocar.
//   1. OK do dado -> mapa na Vila: o AudioContext está "running", a faixa da Vila está tocando e o botão diz
//      "🔊 Música ligada" (data-som=tocando). Se este teste passa, o defeito NÃO se reproduz neste caminho;
//   2. no Deserto (sem arquivo no depósito, por desenho): o botão diz "🔈 Sem música neste lugar"; voltar à Vila toca;
//   3. recarregar no meio do jogo: antes de um toque o botão diz "O navegador bloqueou o som: toque aqui"; um toque no
//      mapa destrava e a Vila toca;
//   4. desligar pelo botão: "🔇 Música desligada", guardado; recarregar continua desligada.
// Com TERRA_CAPTURAS=<pasta> grava musica-ligada.png, musica-sem-musica.png, musica-bloqueada.png e musica-desligada.png.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { criarPastaKidsFalsa, mp3Silencioso } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";
import { ajudasDoJogo } from "./helpers/kids-jogo-navegador.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
for (const nome of ["vila_musica.mp3", "gelo_musica.mp3"]) await writeFile(path.join(pastaFalsa, nome), mp3Silencioso());
process.env.TERRA_KIDS_ARQUIVOS = pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-musica-"); });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { js, existe, clicar } = jogo;
const som = () => b.evaluate("document.querySelector('[data-kids=musica]')?.dataset.som??null");
const textoSom = () => b.evaluate("document.querySelector('[data-kids=musica]')?.textContent??null");
const diagnostico = () => b.evaluate("window.__terraKids?.musica??null");

async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  const esconder = "[...document.body.querySelectorAll('*')].filter(el=>!el.closest('.kj-tela,.kj-ad-modal')&&getComputedStyle(el).position==='fixed')";
  await b.evaluate(`${esconder}.forEach(el=>{el.dataset.capturaEscondido=el.style.visibility||'-';el.style.visibility='hidden'})`);
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await b.evaluate("document.querySelectorAll('[data-captura-escondido]').forEach(el=>{el.style.visibility=el.dataset.capturaEscondido==='-'?'':el.dataset.capturaEscondido;delete el.dataset.capturaEscondido})");
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

/** Clique DE VERDADE (conta como gesto para o navegador) no meio do elemento, ou num ponto da tela. */
async function clicarDeVerdade(alvo) {
  const ponto = typeof alvo === "string"
    ? await b.evaluate(`(()=>{const r=document.querySelector(${js(alvo)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`)
    : alvo;
  for (const type of ["mousePressed", "mouseReleased"]) await b.send("Input.dispatchMouseEvent", { type, x: ponto.x, y: ponto.y, button: "left", clickCount: 1 });
}
const esperarSom = (estado) => b.waitFor(`document.querySelector('[data-kids=musica]')?.dataset.som===${js(estado)}`, 20000);

test("1. OK do dado -> mapa na Vila: o AudioContext está running e a música da Vila toca", async () => {
  await b.navigate(`${appUrl}#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}?m=1#kids`);
  await planeta.pin();
  await planeta.criancaComTreino("Lia");
  await planeta.jogar([["Lia", "unicornio"]]);
  await b.waitFor(existe("[data-kids=rolar]:not([disabled])"), 60000);
  await clicar("[data-kids=rolar]");
  await b.waitFor(existe("[data-kids=ok-dado]"), 30000);
  await clicarDeVerdade("[data-kids=ok-dado]");
  await jogo.esperarMapa();
  assert.equal(await b.evaluate("window.__terraKids.cena"), "vila");
  await esperarSom("tocando");
  const d = await diagnostico();
  assert.equal(d.ac, "running", "o AudioContext está tocando");
  assert.equal(d.faixa, "vila_musica.mp3", "a faixa da Vila está tocando");
  assert.equal(await textoSom(), "🔊 Música ligada");
  await capturar("musica-ligada.png");
});

test("2. no Deserto (sem arquivo no depósito): o botão diz \"Sem música neste lugar\"; de volta à Vila, toca", async () => {
  await jogo.irPara("deserto", 836, 470);
  await b.waitFor("window.__terraKids.cena==='deserto'", 30000);
  await esperarSom("sem-musica");
  assert.equal(await textoSom(), "🔈 Sem música neste lugar");
  assert.equal((await diagnostico()).faixa, null, "nada tocando (silêncio por desenho)");
  await capturar("musica-sem-musica.png");
  await jogo.irPara("vila", 836, 470);
  await b.waitFor("window.__terraKids.cena==='vila'", 30000);
  await esperarSom("tocando");
  assert.equal((await diagnostico()).faixa, "vila_musica.mp3");
});

test("3. recarregar no meio do jogo: antes de um toque \"O navegador bloqueou o som: toque aqui\"; o toque destrava", async () => {
  await b.navigate(`${appUrl}?m=2#kids`);
  await jogo.esperarMapa();
  await esperarSom("bloqueada");
  assert.equal(await textoSom(), "🔇 O navegador bloqueou o som: toque aqui");
  await capturar("musica-bloqueada.png");
  await clicarDeVerdade({ x: 200, y: 300 });
  await esperarSom("tocando");
  assert.equal((await diagnostico()).ac, "running");
});

test("4. desligar pelo botão: \"Música desligada\", guardado; recarregar continua desligada", async () => {
  await clicarDeVerdade("[data-kids=musica]");
  await esperarSom("desligada");
  assert.equal(await textoSom(), "🔇 Música desligada");
  assert.equal(await b.evaluate("localStorage.getItem('terra-kids-musica-v1')"), "desligada");
  await capturar("musica-desligada.png");
  await b.navigate(`${appUrl}?m=3#kids`);
  await jogo.esperarMapa();
  await clicarDeVerdade({ x: 200, y: 300 });
  await b.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))");
  assert.equal(await som(), "desligada", "a escolha da criança é lembrada");
  await clicarDeVerdade("[data-kids=musica]");
  await esperarSom("tocando");
});
