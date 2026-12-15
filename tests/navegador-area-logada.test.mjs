// Área logada no navegador de verdade (Supabase simulado por HTTP): sem login nada aparece; com login, 3 cartões;
// Treinos abre a escolha de perfil; "← Menu" exige o PIN do administrador; endereço de dentro do app entra direto.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://teste-terra.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { connectBrowser, delay, startViteApp } = await import("./helpers/browser.mjs");
const { ligarSupabaseFalso, semearSessao } = await import("./helpers/supabase-falso-http.mjs");

let appUrl = process.env.TERRA_E2E_URL;
let stopApp = async () => {};
let b;
before(async () => { if (!appUrl) { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; } b = await connectBrowser(); });
after(async () => { await b?.close(); await stopApp(); });

const clicarTexto = (seletor, texto) => b.evaluate(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(seletor)})].find(x=>x.textContent.trim()===${JSON.stringify(texto)});if(!el)return false;el.click();return true})()`);
async function digitarPin(pin) {
  await b.evaluate("document.querySelector('.al-pin-campo').focus()");
  await b.send("Input.insertText", { text: pin });
}

test("sem login: só o formulário de entrada, nenhum cartão nem módulo", async () => {
  await ligarSupabaseFalso(b, { docs: [], history: [] });
  await b.navigate(appUrl);
  await b.waitFor("document.querySelector('form[aria-label=\"Login da equipe\"]')!==null", 60000);
  assert.equal(await b.evaluate("document.querySelectorAll('.al-card,.al-pagina,.select-screen').length"), 0);
  const texto = await b.evaluate("document.body.innerText");
  assert.doesNotMatch(texto, /Educacional|Kids|Abrir Treinos/);
});

test("com login: 3 cartões; Treinos abre; Menu pede PIN; PIN errado fica, certo volta ao menu; Educacional tem Menu", async () => {
  await semearSessao(b);
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 90000);
  assert.equal(await b.evaluate("document.querySelector('.select-screen')"), null, "o menu vem antes da escolha de perfil");
  assert.equal(await b.evaluate("document.querySelector('[data-modulo=kids] button').disabled"), true, "Kids em breve");
  assert.ok(await clicarTexto(".al-card button", "Abrir Treinos"));
  await b.waitFor("document.querySelector('.select-screen')!==null", 60000);
  assert.ok(await clicarTexto("[data-menu-botao]", "← Menu"));
  await b.waitFor("document.querySelector('.al-pin-campo')!==null");
  await digitarPin("1111");
  await b.waitFor("document.querySelector('.al-pin [role=alert]')!==null");
  assert.equal(await b.evaluate("document.querySelector('.select-screen')!==null"), true, "PIN errado não sai de Treinos");
  await digitarPin("0000");
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
  assert.ok(await clicarTexto(".al-card button", "Abrir Educacional"));
  await b.waitFor("document.querySelectorAll('.al-tema').length===3");
  assert.ok(await clicarTexto("[data-menu-botao]", "← Menu"));
  await b.waitFor("document.querySelector('.al-pin-campo')!==null");
  await digitarPin("0000");
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
});

test("endereço de dentro do app entra direto em Treinos, sem passar pelo menu", async () => {
  await b.navigate(`${appUrl}?papel=guild-master`);
  await b.waitFor("document.querySelector('.pin-screen,.select-screen,.admin-tabs,.profile-tabs')!==null||document.body.innerText.includes('PIN')", 90000);
  await delay(300);
  assert.equal(await b.evaluate("document.querySelectorAll('.al-card').length"), 0);
});
