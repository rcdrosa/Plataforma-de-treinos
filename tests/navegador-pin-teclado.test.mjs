// Relato R3 (21/12/2026, Vinicius, 1920 x 1080, /entrar/administrador): "na tela do PIN do mestre não está funcionando o
// teclado numérico para o PIN; ao clicar com o mouse não é seguro". Teclado DE VERDADE pelo DevTools (Input.dispatchKeyEvent,
// o mesmo que o puppeteer usa em keyboard.press/type): linha de cima (Digit0..9) e teclado numérico (Numpad0..9).
// Também a tela do PIN do Planeta Terrinha (TelaPinKids), que usa o mesmo componente (PinFields).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { criarPastaKidsFalsa } from "./helpers/kids-arquivos-falsos.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
process.env.TERRA_KIDS_ARQUIVOS = pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => {
  const app = await startViteApp(); appUrl = app.url; stopApp = app.stop;
  b = await connectBrowser("terra-pin-teclado-");
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
});
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

/** Uma tecla de verdade: "linha" (Digit0..9, keyboard.type/press) ou "numerico" (Numpad0..9); também Backspace e Enter. */
async function tecla(k, teclado = "linha") {
  let code, vk, texto;
  if (k === "Backspace") { code = "Backspace"; vk = 8; }
  else if (k === "Enter") { code = "Enter"; vk = 13; texto = "\r"; }
  else if (teclado === "numerico") { code = `Numpad${k}`; vk = 96 + Number(k); texto = k; }
  else { code = `Digit${k}`; vk = 48 + Number(k); texto = k; }
  await b.send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...(texto ? { text: texto, unmodifiedText: texto } : {}), ...(teclado === "numerico" ? { location: 3 } : {}) });
  await b.send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...(teclado === "numerico" ? { location: 3 } : {}) });
}
async function digitar(pin, teclado = "linha") { for (const k of pin) await tecla(k, teclado); }

const foco = () => b.evaluate("(()=>{const a=document.activeElement;return a?a.tagName+(a.getAttribute('aria-label')?' '+a.getAttribute('aria-label'):'')+(a.dataset&&a.dataset.relatoBotao!==undefined?' [Registrar erro]':''):'nada'})()");
/** O PIN do administrador foi aceito: a tela do PIN saiu (painel) ou abriu a troca obrigatória do PIN 0000. */
const aceito = "document.querySelector('.pin-screen')===null||document.getElementById('troca-pin-admin-titulo')!==null";
async function esperarAceito(contexto) {
  try { await b.waitFor(aceito, 15000); }
  catch { throw Error(`${contexto}: o PIN digitado pelo teclado não entrou (foco: ${await foco()}; campos: ${await b.evaluate("[...document.querySelectorAll('.pin-screen .pin-fields.main input')].map(i=>i.value?'*':'_').join('')")})`); }
}
async function abrirPinAdministrador(caminho = "/entrar/administrador") {
  await b.navigate(`${appUrl.replace(/\/$/, "")}${caminho}`);
  await b.waitFor("document.querySelector('.pin-screen .pin-fields.main input')!==null", 60000);
}
async function sair() {
  await b.evaluate("sessionStorage.clear()");
}

test("R3: /entrar/administrador em 1920 x 1080: 4 números pela linha de cima entram no PIN e submetem, sem clicar", async () => {
  await b.navigate(`${appUrl}?limpar`);
  await b.evaluate("localStorage.clear();sessionStorage.clear()");
  await abrirPinAdministrador();
  await digitar("0000");
  await esperarAceito("ao abrir a tela");
});

test("R3: depois de um PIN errado, o teclado numérico (Numpad) entra e submete", async () => {
  await sair();
  await abrirPinAdministrador();
  await digitar("1234", "numerico");
  await b.waitFor("document.getElementById('profile-pin-error')!==null", 15000);
  await digitar("0000", "numerico");
  await esperarAceito("depois do PIN errado");
});

test("R3: voltar aos perfis e entrar de novo no administrador: o teclado continua funcionando", async () => {
  await sair();
  await abrirPinAdministrador();
  await b.evaluate("[...document.querySelectorAll('.pin-screen button')].find(x=>x.textContent.includes('Voltar aos perfis')).click()");
  await b.waitFor("document.querySelector('.select-screen')!==null", 30000);
  await b.evaluate("location.pathname"); // garante a tela redesenhada
  await abrirPinAdministrador();
  await digitar("0000", "numerico");
  await esperarAceito("depois de voltar aos perfis e entrar de novo");
});

test("R3: aberto numa aba nova (como o clique com o botão do meio na escolha de perfil): o teclado entra", async () => {
  await sair();
  const { targetId } = await b.send("Target.createTarget", { url: `${appUrl.replace(/\/$/, "")}/entrar/administrador`, background: true });
  const { connectChildPage } = await import("./helpers/browser.mjs");
  const aba = await connectChildPage(b, (url) => url.includes("/entrar/administrador"));
  try {
    await aba.waitFor("document.readyState==='complete'&&document.querySelector('.pin-screen .pin-fields.main input')!==null", 60000);
    await b.send("Target.activateTarget", { targetId });
    await aba.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await aba.send("Page.bringToFront");
    for (const k of "0000") {
      await aba.send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: `Digit${k}`, windowsVirtualKeyCode: 48, text: k, unmodifiedText: k });
      await aba.send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: `Digit${k}`, windowsVirtualKeyCode: 48 });
    }
    try { await aba.waitFor(aceito, 15000); }
    catch { throw Error(`aba nova: o PIN não entrou (foco: ${await aba.evaluate("document.activeElement&&document.activeElement.tagName")})`); }
  } finally {
    await aba.close();
    await b.send("Target.closeTarget", { targetId }).catch(() => {});
  }
});

test("R3: foco fora dos campos (clique no fundo da tela): 0 a 9 (as duas fileiras) e Backspace ainda vão para o PIN", async () => {
  await sair();
  await abrirPinAdministrador();
  await b.evaluate("document.activeElement&&document.activeElement.blur()");
  await b.waitFor("document.activeElement===document.body||document.activeElement===null", 5000);
  await digitar("12");
  await tecla("Backspace");
  await tecla("Backspace");
  await b.waitFor("[...document.querySelectorAll('.pin-screen .pin-fields.main input')].every(i=>i.value==='')", 5000);
  await digitar("000", "numerico");
  await digitar("0");
  await esperarAceito("com o foco fora dos campos");
});

test("R3: com a caixa do «Registrar erro» aberta, os números vão para a caixa, não para o PIN", async () => {
  await sair();
  await abrirPinAdministrador();
  await b.evaluate("document.querySelector('[data-relato-botao]').click()");
  await b.waitFor("document.activeElement&&document.activeElement.id==='relato-texto'", 10000);
  await digitar("0000");
  await b.waitFor("document.getElementById('relato-texto').value==='0000'", 5000);
  assert.equal(await b.evaluate("[...document.querySelectorAll('.pin-screen .pin-fields.main input')].map(i=>i.value).join('')"), "", "o PIN continua vazio");
  assert.ok(await b.evaluate("document.querySelector('.pin-screen')!==null"), "continua na tela do PIN");
  await b.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await b.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await b.waitFor("document.getElementById('relato-texto')===null", 5000);
});

test("R3: Ctrl+número não digita no PIN (atalhos do navegador ficam com o navegador)", async () => {
  await sair();
  await abrirPinAdministrador();
  await b.evaluate("document.activeElement&&document.activeElement.blur()");
  await b.send("Input.dispatchKeyEvent", { type: "keyDown", key: "1", code: "Digit1", windowsVirtualKeyCode: 49, modifiers: 2 });
  await b.send("Input.dispatchKeyEvent", { type: "keyUp", key: "1", code: "Digit1", windowsVirtualKeyCode: 49, modifiers: 2 });
  await new Promise((r) => setTimeout(r, 300)); // nada deve acontecer: não há condição para esperar
  assert.equal(await b.evaluate("[...document.querySelectorAll('.pin-screen .pin-fields.main input')].map(i=>i.value).join('')"), "");
});

test("Planeta Terrinha (#kids): o PIN do Professor entra pelo teclado, também com o foco fora dos campos", async () => {
  await sair();
  await b.navigate(`${appUrl}?kids-pin#kids`);
  await b.waitFor("document.querySelector('[data-kids=pin-ricardo] input')!==null", 60000);
  await digitar("1111", "numerico");
  await b.waitFor("document.getElementById('kj-erro-pin')!==null", 10000);
  await b.evaluate("document.activeElement&&document.activeElement.blur()");
  await digitar("0000");
  await b.waitFor("document.querySelector('[data-kids=pin-ricardo]')===null", 15000);
});
