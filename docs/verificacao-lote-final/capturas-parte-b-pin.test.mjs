// M-20261230-02, Parte B: o PIN do administrador pelo teclado da TELA, com clique REAL de mouse (CDP
// Input.dispatchMouseEvent no centro de cada botão), em 1920 x 1080. Evidência, fora da suíte; roda por
//   node scripts/local.mjs test:arquivo docs/verificacao-lote-final/capturas-parte-b-pin.test.mjs
// com TERRA_CAPTURAS=<pasta dentro de docs/> (grava pin-admin-mouse-2-digitos.png e pin-admin-mouse-aceito.png).
// Modo local (sem nuvem), navegador limpo: o PIN inicial do administrador é 0000 (abre a troca obrigatória).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, startViteApp } = await import("../../tests/helpers/browser.mjs");

let appUrl, stopApp = async () => {}, b;
before(async () => {
  const app = await startViteApp(); appUrl = app.url; stopApp = app.stop;
  b = await connectBrowser("terra-pin-mouse-");
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
});
after(async () => { await b?.close(); await stopApp(); });

async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

/** Clique de mouse de verdade (mover, apertar, soltar) no centro do botão do teclado da tela com o número d. */
async function clicarTecla(d) {
  const centro = await b.evaluate(`(()=>{const x=[...document.querySelectorAll('.pin-screen .keypad button')].find(x=>x.textContent.trim()===${JSON.stringify(d)});if(!x)return null;const r=x.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  assert.ok(centro, `botão ${d} no teclado da tela`);
  await b.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: centro.x, y: centro.y });
  await b.send("Input.dispatchMouseEvent", { type: "mousePressed", x: centro.x, y: centro.y, button: "left", clickCount: 1 });
  await b.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: centro.x, y: centro.y, button: "left", clickCount: 1 });
}
const preenchidos = () => b.evaluate("[...document.querySelectorAll('.pin-screen .pin-fields.main input')].filter(i=>i.value).length");

test("Parte B: /entrar/administrador, 4 cliques de mouse no teclado da tela entram no PIN e submetem", async () => {
  await b.navigate(`${appUrl}?limpar`);
  await b.evaluate("localStorage.clear();sessionStorage.clear()");
  await b.navigate(`${appUrl.replace(/\/$/, "")}/entrar/administrador`);
  await b.waitFor("document.querySelector('.pin-screen .keypad button')!==null", 60000);
  await clicarTecla("0"); await b.waitFor("[...document.querySelectorAll('.pin-screen .pin-fields.main input')].filter(i=>i.value).length===1", 10000);
  await clicarTecla("0"); await b.waitFor("[...document.querySelectorAll('.pin-screen .pin-fields.main input')].filter(i=>i.value).length===2", 10000);
  assert.equal(await preenchidos(), 2, "2 números entraram pelos cliques");
  await capturar("pin-admin-mouse-2-digitos.png");
  await clicarTecla("0"); await b.waitFor("[...document.querySelectorAll('.pin-screen .pin-fields.main input')].filter(i=>i.value).length===3", 10000);
  await clicarTecla("0");
  await b.waitFor("document.querySelector('.pin-screen')===null||document.getElementById('troca-pin-admin-titulo')!==null", 15000);
  await capturar("pin-admin-mouse-aceito.png");
});
