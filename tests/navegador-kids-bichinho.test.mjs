// Planeta Terrinha: o bichinho que o monstro derrotado vira FICA no mapa (relato de 23/12/2026 02:36), no navegador de
// verdade (modo local; arquivos e TIRAS do pacote v3 FALSOS, de uma cor só). O monstro da missão é posto no Gelo (o
// sorteio é aleatório: o teste muda a parada no jogo guardado e reabre a página). Confere pelo gancho de quadro
// (window.__terraKids.bichinhos, "<id da parada>:<quadro>"): antes de enfrentar, nada; derrotado, o bichinho aparece
// no quadro 5 (acena); depois de recarregar a página, continua. Com TERRA_CAPTURAS=<pasta> grava bichinho-gelo.png
// (tiras FALSAS: sem arte do pacote).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { LUGARES_PARADA } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { criarPastaKidsFalsa, criarTirasFalsas } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";
import { ajudasDoJogo } from "./helpers/kids-jogo-navegador.mjs";

const reais = process.env.TERRA_KIDS_ARQUIVOS_REAIS;
const pastaFalsa = reais ? null : await criarPastaKidsFalsa();
if (pastaFalsa) await criarTirasFalsas(pastaFalsa);
process.env.TERRA_KIDS_ARQUIVOS = reais || pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-bichinho-"); });
after(async () => { await b?.close(); await stopApp(); if (pastaFalsa) await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { js, existe, clicarAte, tecla } = jogo;
const GANHA = { P: "2", A: "3", T: "1" }; // tecla que ganha da jogada do monstro (P pedra, A papel, T tesoura)
const desenhados = () => b.evaluate("window.__terraKids?.bichinhos??null");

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

let parada;
test("o monstro do Gelo derrotado vira bichinho no mapa (quadro 5); antes de enfrentar, nada", async () => {
  await b.navigate(`${appUrl}#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}?b=1#kids`);
  await planeta.pin();
  await planeta.criancaComTreino("Lia");
  await planeta.jogar([["Lia", "unicornio"]]);
  await jogo.rolarDado();
  // põe o monstro da missão num lugar do Gelo (fora do jogo: a página do jogo fechada, para ela não regravar por cima)
  const s = await jogo.sessaoDe("Lia");
  const m = s.missao.paradas.find((x) => x.tipo === "monstro");
  assert.ok(m, "o treino de 3 exercícios tem 1 monstro");
  const usados = new Set(s.missao.paradas.filter((x) => x.bioma === "gelo" && x.id !== m.id).map((x) => x.n));
  const lugar = LUGARES_PARADA.gelo.find((l) => !usados.has(l.n));
  await b.navigate(`${appUrl}?fora=1`);
  await b.waitFor("document.readyState==='complete'");
  await b.evaluate(`(()=>{const g=JSON.parse(localStorage.getItem('terra-kids-jogo-v1'));const a=g.abas.find(x=>x.praticante.nome==='Lia');const p=a.missao.paradas.find(x=>x.id===${js(m.id)});Object.assign(p,{bioma:'gelo',x:${lugar.x},y:${lugar.y},n:${lugar.n}});localStorage.setItem('terra-kids-jogo-v1',JSON.stringify(g));return true})()`);
  await b.navigate(`${appUrl}?b=2#kids`);
  await jogo.esperarMapa();
  parada = (await jogo.sessaoDe("Lia")).missao.paradas.find((x) => x.id === m.id);
  assert.equal(parada.bioma, "gelo");
  // perto do monstro, mas ainda sem enfrentar: nenhum bichinho
  await jogo.irPara("gelo", 836, 470);
  await b.waitFor("window.__terraKids.cena==='gelo'", 30000);
  assert.deepEqual(await desenhados(), []);
  // enfrenta e ganha
  await jogo.irPara("gelo", parada.x, parada.y);
  await b.waitFor(existe("[data-kids=texto-exercicio]"), 30000);
  await clicarAte("[data-kids=acabei]", existe("[data-kids=ppt]"));
  for (let rodada = 0; rodada < 40; rodada += 1) {
    await b.waitFor(`${existe("[data-kids=ppt]")}||${existe("[data-kids=tarefinha]")}||${existe("[data-kids=fim-monstro]")}`, 30000);
    if (await b.evaluate(existe("[data-kids=fim-monstro]"))) break;
    if (await b.evaluate(existe("[data-kids=tarefinha]"))) { await clicarAte("[data-kids=fiz]", `!(${existe("[data-kids=tarefinha]")})`); continue; }
    const mon = (await jogo.sessaoDe("Lia")).encontro.monstro;
    await tecla(GANHA[mon.sequencia[mon.cursor % mon.sequencia.length]]);
    await b.waitFor(existe("[data-kids=resultado-jogada]"), 10000);
    await b.waitFor(`!(${existe("[data-kids=resultado-jogada]")})`, 10000);
  }
  await b.waitFor("document.querySelector('[data-kids=fim-monstro]')?.dataset.resultado==='derrotado'", 30000);
  await clicarAte("[data-kids=continuar]", "document.querySelector('[data-kids=area-zoom]')===null");
  await jogo.esperarMapa();
  await b.waitFor(`(window.__terraKids.bichinhos||[]).includes(${js(`${parada.id}:5`)})`, 30000);
  if (process.env.TERRA_CAPTURAS) {
    // só para a captura: a criança dá uns passos para o lado, senão ela fica em cima do bichinho
    const lado = parada.x > 836 ? -45 : 45;
    await jogo.irPara("gelo", parada.x + lado, parada.y);
    await b.waitFor(`Math.abs((window.__terraKids.posicao?.x??0)-${parada.x + lado})<6`, 15000).catch(() => {});
    await capturar("bichinho-gelo.png");
  }
});

test("depois de recarregar a página no meio do jogo, o bichinho continua no mapa", async () => {
  await b.waitFor(`(JSON.parse(localStorage.getItem('terra-kids-jogo-v1'))?.abas||[]).some(a=>a.estados[${js(parada.id)}]?.resultado==='derrotado')`, 10000);
  await b.navigate(`${appUrl}?b=3#kids`);
  await jogo.esperarMapa();
  assert.equal(await b.evaluate("window.__terraKids.cena"), "gelo");
  await b.waitFor(`(window.__terraKids.bichinhos||[]).includes(${js(`${parada.id}:5`)})`, 30000);
  // longe da névoa aberta não aparece: o ponto do bichinho está aberto (a criança passou lá)
  assert.equal(await b.evaluate(`window.__terraKids.nevoaEm('gelo',${parada.x},${parada.y})`), 255);
});
