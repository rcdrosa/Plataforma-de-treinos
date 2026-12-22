// Planeta Terrinha: um encontro completo com o monstro no navegador de verdade (modo local), com as TIRAS do pacote v3
// FALSAS (uma cor só; o que se confere é qual quadro aparece em cada momento, pelos data-quadro e data-monstro):
//   véu roxo no bioma com monstro pendente -> chegada: o monstro ruge (base 1) e fica parado (base 0), a cena
//   amaldiçoa -> exercício -> jokenpô: os dois sacodem (0..2), mostram a jogada (3 pedra, 4 papel, 5 tesoura);
//   1ª partida perdida de propósito: monstro ri (reações 0..2), unicórnio triste e corajoso (3..5) -> tarefinha ->
//   2ª partida ganha: monstro triste (3..5), unicórnio feliz (0..2) -> tira "derrotado" até acenar, a maldição sai
//   (cross-fade de ~1 s) -> volta ao mapa sem o véu.
// Com TERRA_KIDS_ARQUIVOS_REAIS=<pasta do pacote> usa a arte de verdade (só leitura) e, com TERRA_CAPTURAS, grava as
// capturas ali (elas têm arte: NÃO vão para o repositório).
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
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-monstro-"); });
after(async () => { await b?.close(); await stopApp(); if (pastaFalsa) await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { existe, clicarAte, tecla } = jogo;
const PERDE = { P: "3", A: "1", T: "2" }; // tecla que perde para a jogada do monstro (P pedra, A papel, T tesoura)
const GANHA = { P: "2", A: "3", T: "1" };
const quadro = (quem) => b.evaluate(`(()=>{const el=document.querySelector('[data-kids^=tira-${quem}]');return el?[el.dataset.kids.replace('tira-${quem}-',''),Number(el.dataset.quadro)]:null})()`);
const canvasZoom = (campo) => b.evaluate(`document.querySelector('[data-kids=area-zoom] canvas')?.dataset.${campo}??null`);

async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

/** Espera a condição sobre os quadros das duas tiras e devolve o que viu. */
async function esperarQuadros(cond, timeout = 10000) {
  const fim = Date.now() + timeout;
  let ultimo;
  while (Date.now() < fim) {
    ultimo = { u: await quadro("unicornio"), m: await quadro("monstro") };
    if (ultimo.u && ultimo.m && cond(ultimo)) return ultimo;
    await b.evaluate("new Promise(r=>requestAnimationFrame(()=>r(1)))");
  }
  throw Error(`quadros não chegaram: ${JSON.stringify(ultimo)}`);
}

/** Uma partida: aperta a tecla e confere sacudir -> jogada -> reação. */
async function partida(teclaEscolhida, esperado) {
  const s = await jogo.sessaoDe("Lia");
  const m = s.encontro.monstro;
  const letra = m.sequencia[m.cursor % m.sequencia.length];
  const jogadaMonstro = { P: 3, A: 4, T: 5 }[letra];
  const jogadaCrianca = { 1: 3, 2: 4, 3: 5 }[teclaEscolhida];
  await tecla(teclaEscolhida);
  const vistos = new Set();
  await esperarQuadros(({ u, m: mm }) => { if (u[0] === "jokenpo" && u[1] <= 2) vistos.add(u[1]); return mm[0] === "jokenpo" && mm[1] >= 3; });
  assert.ok(vistos.size >= 2, `sacudiu (viu os quadros ${[...vistos]})`);
  const jogada = await esperarQuadros(({ u, m: mm }) => u[0] === "jokenpo" && u[1] >= 3 && mm[1] >= 3);
  assert.deepEqual([jogada.u[1], jogada.m[1]], [jogadaCrianca, jogadaMonstro], "cada um mostra a sua jogada");
  assert.equal(await b.evaluate("document.querySelector('[data-kids=resultado-jogada]').dataset.resultado"), esperado);
  const reacao = await esperarQuadros(({ u, m: mm }) => u[0] === "reacoes" && mm[0] === "reacoes");
  if (esperado === "vitoria") { assert.ok(reacao.m[1] >= 3, "monstro triste"); assert.ok(reacao.u[1] <= 2, "unicórnio feliz"); }
  else {
    assert.ok(reacao.m[1] <= 2, "monstro ri"); assert.ok(reacao.u[1] >= 3, "unicórnio triste");
    await esperarQuadros(({ u }) => u[0] === "reacoes" && u[1] === 5); // termina corajoso
  }
  await capturar(`monstro-${esperado}.png`);
  await b.waitFor(`!(${existe("[data-kids=resultado-jogada]")})`, 10000);
}

test("encontro completo: véu, rugido, maldição, jokenpô animado (perde e ganha), derrota, maldição sai, véu sai", async () => {
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  await planeta.criancaComTreino("Lia");
  await planeta.jogar([["Lia", "unicornio-azul"]]);
  await jogo.rolarDado();
  const s = await jogo.sessaoDe("Lia");
  const p = s.missao.paradas.find((x) => x.tipo === "monstro");
  assert.ok(p, "o treino de 3 exercícios tem 1 monstro");
  // véu roxo: no bioma do monstro, num lugar sem parada
  const usados = new Set(s.missao.paradas.filter((x) => x.bioma === p.bioma).map((x) => x.n));
  const livre = LUGARES_PARADA[p.bioma].find((l) => !usados.has(l.n));
  await jogo.irPara(p.bioma, livre.x, livre.y);
  await b.waitFor("window.__terraKids.cena!==null&&window.__terraKids.veu>0.1", 30000);
  assert.equal(await b.evaluate("window.__terraKids.veu"), 0.15);

  await jogo.irPara(p.bioma, p.x, p.y);
  await b.waitFor(existe("[data-kids=area-zoom]"), 30000);
  await b.waitFor(`document.querySelector('[data-kids=area-zoom] canvas')?.dataset.monstro==='base:1'`, 30000);
  await b.waitFor(`document.querySelector('[data-kids=area-zoom] canvas')?.dataset.monstro==='base:0'`, 30000);
  await b.waitFor(`document.querySelector('[data-kids=area-zoom] canvas')?.dataset.maldicao==='1.00'`, 30000);
  await capturar("monstro-chegada.png");

  await b.waitFor(existe("[data-kids=texto-exercicio]"), 30000);
  await clicarAte("[data-kids=acabei]", existe("[data-kids=duelo]"));
  assert.deepEqual([await quadro("unicornio"), await quadro("monstro")], [["jokenpo", 0], ["jokenpo", 0]], "antes de jogar, os dois parados");
  const letra1 = (await jogo.sessaoDe("Lia")).encontro.monstro;
  await partida(PERDE[letra1.sequencia[letra1.cursor % letra1.sequencia.length]], "derrota");
  await b.waitFor(existe("[data-kids=tarefinha]"), 10000);
  await clicarAte("[data-kids=fiz]", existe("[data-kids=duelo]"));
  const letra2 = (await jogo.sessaoDe("Lia")).encontro.monstro;
  await partida(GANHA[letra2.sequencia[letra2.cursor % letra2.sequencia.length]], "vitoria");

  await b.waitFor(`document.querySelector('[data-kids=fim-monstro]')?.dataset.resultado==='derrotado'`, 10000);
  await b.waitFor(`document.querySelector('[data-kids=area-zoom] canvas')?.dataset.monstro?.startsWith('derrotado:')`, 10000);
  const t0 = Date.now();
  await b.waitFor(`document.querySelector('[data-kids=area-zoom] canvas')?.dataset.maldicao==='0.00'`, 10000);
  const fade = Date.now() - t0;
  assert.ok(fade < 2500, `a maldição saiu em ~1 s (${fade} ms)`);
  await b.waitFor(`document.querySelector('[data-kids=area-zoom] canvas')?.dataset.monstro==='derrotado:5'`, 10000);
  await capturar("monstro-derrotado.png");
  assert.equal(await canvasZoom("monstro"), "derrotado:5", "a versão fofa acena");

  await clicarAte("[data-kids=continuar]", "document.querySelector('[data-kids=area-zoom]')===null");
  await jogo.esperarMapa();
  await b.waitFor("window.__terraKids.veu===0", 30000);
});
