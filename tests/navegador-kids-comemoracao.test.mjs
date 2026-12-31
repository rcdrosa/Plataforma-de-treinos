// Planeta Terrinha: o Professor Terrinha na fonte e a comemoração, no navegador de verdade (modo local), com as tiras
// FALSAS do pacote v3 (uma cor só; confere qual tira e quadro aparece, por window.__terraKids.professor e data-quadro):
//   o ciclo de exercícios roda em loop, longe e perto (C4; antes perto acenava); ao falar com ele, a comemoração:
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

/** C4: 3 capturas lado a lado do Professor (+10%/20 px, +20%/40 px, +30%/60 px) e a montagem das três numa imagem. */
async function capturasTamanhoProfessor() {
  const variantes = [[1.1, 20], [1.2, 40], [1.3, 60]];
  const recortes = [];
  for (const [escala, descerPx] of variantes) {
    await b.evaluate(`window.__terraKids.ajustarProfessor({cicloSempre:true,escala:${escala},descerPx:${descerPx}})`);
    await b.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))");
    // onde o Professor está na tela (px da página), pela conversão tela -> cenário do motor
    const caixa = await b.evaluate(`(()=>{const c=document.querySelector('.kj-canvas'),r=c.getBoundingClientRect(),k=window.__terraKids,a=k.pontoDaTela(0,0),d=k.pontoDaTela(100,0);
      const sc=100/(d.x-a.x),css=r.width/c.width,x=r.left+(${PROFESSOR_TERRA.x}-a.x)*sc*css,y=r.top+(${PROFESSOR_TERRA.y}-a.y)*sc*css,u=sc*css;
      return {x:Math.max(0,x-55*u),y:Math.max(0,y-70*u),width:110*u,height:150*u};})() // até 80 px do cenário abaixo do ponto (cabe a descida de 60)`);
    const { data } = await b.send("Page.captureScreenshot", { format: "png", clip: { ...caixa, scale: 1 } });
    const pct = Math.round((escala - 1) * 100);
    await writeFile(path.join(process.env.TERRA_CAPTURAS, `professor-c4-${pct}pct-${descerPx}px.png`), Buffer.from(data, "base64"));
    recortes.push({ data, rotulo: `+${pct}% · ${descerPx} px${pct === 20 ? " (padrão)" : ""}` });
  }
  await b.evaluate("window.__terraKids.ajustarProfessor(null)");
  const lado = await b.evaluate(`(async()=>{const fontes=${JSON.stringify(recortes)};const imgs=await Promise.all(fontes.map(f=>new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.src='data:image/png;base64,'+f.data;})));
    const w=imgs.reduce((s,i)=>s+i.width+12,12),h=Math.max(...imgs.map(i=>i.height))+48,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,w,h);let x=12;g.fillStyle='#111';g.font='bold 18px system-ui';
    imgs.forEach((i,n)=>{g.drawImage(i,x,36);g.fillText(fontes[n].rotulo,x,24);x+=i.width+12;});return c.toDataURL('image/png').split(',')[1];})()`);
  await writeFile(path.join(process.env.TERRA_CAPTURAS, "professor-c4-lado-a-lado.png"), Buffer.from(lado, "base64"));
}

test("Professor: ciclo de exercícios em loop longe e perto (C4); comemoração: high five, pose e placar", async () => {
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
  // perto (dentro de 4 × raio, fora do raio da conversa): C4 (M-20261230-02), o ciclo continua em loop (antes parava
  // e acenava); dá para ver pelo menos dois exercícios diferentes ali também
  const xPerto = PROFESSOR_TERRA.x - PROFESSOR_TERRA.raioConversa * 2.5;
  await jogo.irPara(PROFESSOR_TERRA.cena, xPerto, PROFESSOR_TERRA.y);
  await b.waitFor(`window.__terraKids.posicao.x===${xPerto}`, 10000);
  const pertoVistos = new Set();
  const fimPerto = Date.now() + 8000;
  while (pertoVistos.size < 2 && Date.now() < fimPerto) { pertoVistos.add((await b.evaluate("window.__terraKids.professor")).split(":")[0]); await b.evaluate("new Promise(r=>setTimeout(r,100))"); }
  assert.ok(pertoVistos.size >= 2 && [...pertoVistos].every((x) => /^terrinha_(flexao|polichinelo|barra|agua)$/.test(x)), `perto, o ciclo continua (viu ${[...pertoVistos]})`);
  await capturar("professor-perto-loop.png");
  if (process.env.TERRA_CAPTURAS) await capturasTamanhoProfessor();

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
