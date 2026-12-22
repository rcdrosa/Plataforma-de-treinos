// Planeta Terrinha: o dado D20 da missão no navegador de verdade (modo local; arquivos do jogo FALSOS).
//   1. treino de 3 exercícios: o dado tem as faces 1 a 5, rola em 3D e para com a face 3 virada para a tela;
//      depois mostra a divisão (2 baús, 1 monstro);
//   2. treino de 7 exercícios: faces 1 a 9, para no 7 (4 baús, 3 monstros);
//   3. sem WebGL (getContext devolve null): o dado 2D mostra o mesmo N, e o jogo segue.
// Se o próprio navegador do teste não tiver WebGL (Chrome sem tela de um CI), 1 e 2 conferem o dado 2D com o mesmo N e
// o jogo seguindo, e só na ÚLTIMA linha saem como PULADOS na parte 3D (com o motivo): uma falha antes disso derruba o
// teste. No GitHub o Chrome sobe com SwiftShader (CI=true,
// ver tests/helpers/browser.mjs) e tem WebGL. Para ensaiar sem WebGL aqui: TERRA_CHROME_SEM_WEBGL=1.
// A face "virada para a tela" vem da rotação REAL do dado depois de parar (a normal que mais aponta para a câmera),
// não do alvo pedido. Com TERRA_CAPTURAS=<pasta> grava dado-n3.png, dado-n7.png e dado-2d.png (o dado é desenhado
// por código: as capturas não têm arte do pacote).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { criarPastaKidsFalsa } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
process.env.TERRA_KIDS_ARQUIVOS = pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-dado-"); });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const planeta = ajudasDoPlaneta({ evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) });
const { existe, clicar } = planeta;
const texto = (sel) => b.evaluate(`document.querySelector(${JSON.stringify(sel)})?.textContent??null`);

async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  // o botão "Registrar erro" dos ADULTOS fica por cima: some com ele só durante a captura
  const esconder = "[...document.body.querySelectorAll('*')].filter(el=>!el.closest('.kj-tela')&&getComputedStyle(el).position==='fixed')";
  await b.evaluate(`${esconder}.forEach(el=>{el.dataset.capturaEscondido=el.style.visibility||'-';el.style.visibility='hidden'})`);
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await b.evaluate("document.querySelectorAll('[data-captura-escondido]').forEach(el=>{el.style.visibility=el.dataset.capturaEscondido==='-'?'':el.dataset.capturaEscondido;delete el.dataset.capturaEscondido})");
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

/** Começa do zero (navegador limpo), monta um treino com `n` exercícios para a criança e chega na tela do dado. */
async function chegarNoDado(crianca, n) {
  await b.navigate(`${appUrl}?dado=${crianca}#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  const nomes = ["Agachamento", "Polichinelo", "Pulo", "Corrida", "Abdominal", "Flexão", "Ponte"].slice(0, n);
  for (const ex of nomes) await planeta.exercicio(ex, "repetições");
  await planeta.treino(`Treino de ${n}`, nomes.map((ex) => [ex, 5]));
  await planeta.crianca(crianca);
  await planeta.porNaFila(`Treino de ${n}`);
  await planeta.jogar([[crianca, "unicornio"]]);
  await b.waitFor(`${existe("[data-kids=tela-dado]")}&&document.querySelector('[data-kids=tela-dado]').dataset.modo!=='carregando'`, 60000);
}

/** O navegador do teste tem WebGL? (o mesmo teste que o jogo faz: um contexto webgl de um canvas novo) */
const temWebGL = () => b.evaluate("(()=>{try{const c=document.createElement('canvas');return Boolean(c.getContext('webgl2')||c.getContext('webgl'))}catch{return false}})()");

const MOTIVO_3D_PULADO = "parte 3D pulada: este navegador não tem WebGL (o dado 2D foi conferido)";

/**
 * Rola o dado e devolve { face, pulou3D }. Com WebGL, EXIGE o 3D (a face virada para a tela). Sem WebGL (Chrome sem
 * tela de algum CI), confere o dado 2D como no teste 3 e só ANOTA que o 3D foi pulado (t.diagnostic). Não chama
 * t.skip() aqui: no node:test, depois de t.skip() uma falha que venha em seguida não derruba o teste (ele continua
 * "pulado" e o comando sai com 0). O skip é feito por pularSe3D(), na ÚLTIMA linha do teste, depois de tudo conferido.
 */
async function rolar(t, n) {
  if (!(await temWebGL())) {
    assert.equal(await b.evaluate("document.querySelector('[data-kids=tela-dado]').dataset.modo"), "2d", "sem WebGL o dado é 2D");
    await clicar("[data-kids=rolar]");
    await b.waitFor(existe("[data-kids=dado-2d][data-face]"), 30000);
    assert.equal(await texto("[data-kids=dado-2d]"), String(n), "o dado 2D mostra o mesmo número");
    t.diagnostic(MOTIVO_3D_PULADO);
    return { face: await b.evaluate("document.querySelector('[data-kids=dado-2d]').dataset.face"), pulou3D: true };
  }
  return { face: await rolar3D(), pulou3D: false };
}

/** Última linha dos testes 1 e 2: só marca como pulado (na parte 3D) o teste que passou em todo o resto. */
function pularSe3D(t, rolagem) {
  if (rolagem.pulou3D) t.skip(MOTIVO_3D_PULADO);
}

/** Rola o dado 3D e devolve a face que ficou virada para a tela. */
async function rolar3D() {
  assert.equal(await b.evaluate("document.querySelector('[data-kids=tela-dado]').dataset.modo"), "3d", "o navegador tem WebGL: o dado é 3D");
  assert.equal(await b.evaluate("document.querySelector('[data-kids=dado-3d]').dataset.fase"), "solto");
  await clicar("[data-kids=rolar]");
  await b.waitFor("document.querySelector('[data-kids=dado-3d]').dataset.fase==='rolando'");
  await b.waitFor("document.querySelector('[data-kids=dado-3d]').dataset.fase==='parado'", 30000);
  await b.waitFor(existe("[data-kids=missao]"));
  return b.evaluate("document.querySelector('[data-kids=dado-3d]').dataset.face");
}

const missao = () => b.evaluate("(()=>{const m=document.querySelector('[data-kids=missao]');return{face:m.dataset.face,baus:m.dataset.baus,monstros:m.dataset.monstros,texto:m.textContent}})()");

test("1. treino de 3: o D20 tem as faces 1 a 5, rola em 3D e para no 3; depois mostra 2 baús e 1 monstro", async (t) => {
  await chegarNoDado("Bia", 3);
  assert.equal(await texto("[data-kids=faces-do-dado]"), "1,2,3,4,5,1,2,3,4,5,1,2,3,4,5,1,2,3,4,5");
  const rolagem = await rolar(t, 3);
  assert.equal(rolagem.face, "3", "a face 3 parou virada para a tela");
  const m = await missao();
  assert.deepEqual([m.face, m.baus, m.monstros], ["3", "2", "1"]);
  assert.match(m.texto, /Saiu 3! Sua missão: 2 baús 🧰, 1 monstro 👾 e 1 figurinha ⭐/);
  await capturar("dado-n3.png");
  await clicar("[data-kids=ok-dado]");
  await b.waitFor(existe("[data-kids=mapa]"), 60000);
  pularSe3D(t, rolagem);
});

test("2. treino de 7: faces 1 a 9, para no 7; 4 baús e 3 monstros", async (t) => {
  await chegarNoDado("Caio", 7);
  assert.equal(await texto("[data-kids=faces-do-dado]"), "1,2,3,4,5,6,7,8,9,1,2,3,4,5,6,7,8,9,1,2");
  const rolagem = await rolar(t, 7);
  assert.equal(rolagem.face, "7", "a face 7 parou virada para a tela");
  const m = await missao();
  assert.deepEqual([m.face, m.baus, m.monstros], ["7", "4", "3"]);
  await capturar("dado-n7.png");
  // o jogo segue (também no 2D)
  await clicar("[data-kids=ok-dado]");
  await b.waitFor(existe("[data-kids=mapa]"), 60000);
  pularSe3D(t, rolagem);
});

test("3. sem WebGL: o dado 2D mostra o mesmo N e o jogo segue", async () => {
  const { identifier } = await b.send("Page.addScriptToEvaluateOnNewDocument", {
    source: "(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...r){return /webgl/i.test(String(t))?null:g.call(this,t,...r)}})()",
  });
  try {
    await chegarNoDado("Duda", 3);
    assert.equal(await b.evaluate("document.querySelector('[data-kids=tela-dado]').dataset.modo"), "2d");
    assert.ok(await b.evaluate("document.querySelector('[data-kids=dado-3d]').hidden"), "o canvas do 3D fica escondido");
    await clicar("[data-kids=rolar]");
    await b.waitFor(existe("[data-kids=dado-2d][data-face]"), 30000);
    assert.equal(await b.evaluate("document.querySelector('[data-kids=dado-2d]').dataset.face"), "3");
    assert.equal(await texto("[data-kids=dado-2d]"), "3");
    const m = await missao();
    assert.deepEqual([m.face, m.baus, m.monstros], ["3", "2", "1"]);
    await capturar("dado-2d.png");
    await clicar("[data-kids=ok-dado]");
    await b.waitFor(existe("[data-kids=mapa]"), 60000);
  } finally {
    await b.send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
  }
});
