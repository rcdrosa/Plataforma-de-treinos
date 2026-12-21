// Planeta Terrinha: o Professor Terrinha na fonte e a comemoração, no navegador de verdade (modo local), com as tiras
// FALSAS do pacote v3 (uma cor só; confere qual tira e quadro aparece, por window.__terraKids.professor e data-quadro):
//   longe, ele faz o ciclo de exercícios; perto, acena (terrinha_base 4); ao falar com ele, a comemoração:
//   high five (quadros 0..5) e a pose final; o placar "Missão cumprida!", "Parabéns, Lia!", Continuar.
// Com TERRA_KIDS_ARQUIVOS_REAIS=<pasta do pacote> usa a arte de verdade (só leitura); capturas com TERRA_CAPTURAS
// (com arte: NÃO vão para o repositório).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { PROFESSOR_TERRA } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { criarPastaKidsFalsa, criarTirasTerrinhaFalsas } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";
import { ajudasDoJogo } from "./helpers/kids-jogo-navegador.mjs";

const reais = process.env.TERRA_KIDS_ARQUIVOS_REAIS;
const pastaFalsa = reais ? null : await criarPastaKidsFalsa();
if (pastaFalsa) await criarTirasTerrinhaFalsas(pastaFalsa);
process.env.TERRA_KIDS_ARQUIVOS = reais || pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-festa-"); });
after(async () => { await b?.close(); await stopApp(); if (pastaFalsa) await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { existe } = jogo;

async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  const esconder = "[...document.body.querySelectorAll('*')].filter(el=>!el.closest('.kj-tela')&&getComputedStyle(el).position==='fixed')";
  await b.evaluate(`${esconder}.forEach(el=>{el.dataset.capturaEscondido=el.style.visibility||'-';el.style.visibility='hidden'})`);
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await b.evaluate("document.querySelectorAll('[data-captura-escondido]').forEach(el=>{el.style.visibility=el.dataset.capturaEscondido==='-'?'':el.dataset.capturaEscondido;delete el.dataset.capturaEscondido})");
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

test("Professor: ciclo de exercícios longe, acena perto; comemoração: high five, pose e placar", async () => {
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  await planeta.criancaComTreino("Lia");
  await planeta.jogar([["Lia", "unicornio-verde"]]);
  await jogo.rolarDado();
  const s = await jogo.sessaoDe("Lia");
  for (const p of s.missao.paradas) await jogo.resolverParada(p);
  await b.waitFor(existe("[data-kids=volte-vila]"), 30000);

  // longe: o ciclo (vê pelo menos dois exercícios diferentes)
  await jogo.irPara(PROFESSOR_TERRA.cena, PROFESSOR_TERRA.x - 160, PROFESSOR_TERRA.y);
  const vistos = new Set();
  await b.waitFor("window.__terraKids.cena==='vila'&&/^terrinha_(flexao|polichinelo|barra|agua):/.test(window.__terraKids.professor)", 30000);
  const fim = Date.now() + 8000;
  while (vistos.size < 2 && Date.now() < fim) { vistos.add((await b.evaluate("window.__terraKids.professor")).split(":")[0]); await b.evaluate("new Promise(r=>setTimeout(r,100))"); }
  assert.ok(vistos.size >= 2, `o ciclo troca de exercício (viu ${[...vistos]})`);
  await capturar("professor-exercicio.png");
  // perto (dentro de 4 × raio, fora do raio da conversa): para e acena
  await jogo.irPara(PROFESSOR_TERRA.cena, PROFESSOR_TERRA.x - PROFESSOR_TERRA.raioConversa * 2.5, PROFESSOR_TERRA.y);
  await b.waitFor("window.__terraKids.professor==='terrinha_base:4'", 10000);
  await capturar("professor-acena.png");

  // a conversa: comemoração
  await jogo.irPara(PROFESSOR_TERRA.cena, PROFESSOR_TERRA.x, PROFESSOR_TERRA.y);
  await b.waitFor(existe("[data-kids=comemoracao]"), 30000);
  const quadros = new Set();
  const ate = Date.now() + 15000;
  while (Date.now() < ate) {
    const q = await b.evaluate("document.querySelector('[data-kids=comemoracao]')?.dataset.quadro??''");
    if (q) quadros.add(q);
    if (q.startsWith("pose:")) break;
    await b.evaluate("new Promise(r=>requestAnimationFrame(()=>r(1)))");
  }
  assert.ok(quadros.has("highfive:0") && quadros.has("highfive:3") && quadros.has("highfive:5"), `high five do 0 ao 5 (viu ${[...quadros]})`);
  assert.ok([...quadros].some((q) => /^pose:[01]$/.test(q)), "termina numa pose");
  if (!reais) { // a Vila falsa é de uma cor só (96, 160, 90): escurecida 60%, fica com ~40% de cada canal
    const px = await b.evaluate("(()=>{const c=document.querySelector('[data-kids=comemoracao]');return [...c.getContext('2d').getImageData(c.width-3,c.height-3,1,1).data]})()");
    assert.ok(Math.abs(px[0] - 38) <= 4 && Math.abs(px[1] - 64) <= 4 && Math.abs(px[2] - 36) <= 4, `a Vila escureceu ~60% (pixel ${px})`);
  }
  const placar = await b.evaluate("document.querySelector('[data-kids=conclusao]').innerText");
  assert.match(placar, /Missão cumprida!/);
  assert.match(placar, /Parabéns, Lia!/);
  assert.match(placar, /Treino 100% concluído/);
  await b.waitFor(existe("[data-kids=fechar-aba]"), 30000);
  assert.match(placar + await b.evaluate("document.querySelector('[data-kids=conclusao]').innerText"), /Continuar/);
  await capturar("comemoracao.png");
  await b.send("Emulation.clearDeviceMetricsOverride");
});
