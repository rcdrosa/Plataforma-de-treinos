// Área logada no navegador de verdade (Supabase simulado por HTTP): sem login nada aparece; com login, 3 cartões;
// Treinos abre a escolha de perfil; "← Menu" volta ao menu sem PIN (D1); endereço de dentro do app entra direto.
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

test("sem login: só o formulário de entrada, nenhum cartão nem módulo", async () => {
  await ligarSupabaseFalso(b, { docs: [], history: [] });
  await b.navigate(appUrl);
  await b.waitFor("document.querySelector('form[aria-label=\"Login da equipe\"]')!==null", 60000);
  assert.equal(await b.evaluate("document.querySelectorAll('.al-card,.al-pagina,.select-screen').length"), 0);
  const texto = await b.evaluate("document.body.innerText");
  assert.doesNotMatch(texto, /Educacional|Kids|Abrir Treinos/);
});

test("com login: 3 cartões; Treinos abre; ← Menu volta ao menu SEM PIN (D1); Educacional tem Menu", async () => {
  await semearSessao(b);
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 90000);
  assert.equal(await b.evaluate("document.querySelector('.select-screen')"), null, "o menu vem antes da escolha de perfil");
  assert.equal(await b.evaluate("document.querySelector('[data-modulo=kids] button').disabled"), false, "Kids abre o jogo");
  assert.match(await b.evaluate("document.querySelector('[data-modulo=kids]').innerText"), /Jogo da Vila Terra para as crianças/);
  assert.ok(await clicarTexto(".al-card button", "Abrir Treinos"));
  await b.waitFor("document.querySelector('.select-screen')!==null", 60000);
  assert.ok(await clicarTexto("[data-menu-botao]", "← Menu"));
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
  assert.equal(await b.evaluate("document.querySelector('.al-pin-campo')"), null, "nenhum PIN para voltar ao menu");
  assert.ok(await clicarTexto(".al-card button", "Abrir Educacional"));
  await b.waitFor("document.querySelectorAll('.al-tema').length===3");
  assert.ok(await clicarTexto("[data-menu-botao]", "← Menu"));
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
});

test("endereço de dentro do app entra direto em Treinos, sem passar pelo menu, e tem ← Menu (D1)", async () => {
  await b.navigate(`${appUrl}?papel=guild-master`);
  await b.waitFor("document.querySelector('.pin-screen,.select-screen,.admin-tabs,.profile-tabs')!==null||document.body.innerText.includes('PIN')", 90000);
  await delay(300);
  assert.equal(await b.evaluate("document.querySelectorAll('.al-card').length"), 0);
  await b.waitFor("document.querySelector('[data-menu-botao]')!==null");
  // D1: o ícone Terra também leva ao menu dos 3 cartões
  await b.evaluate("document.querySelector('.topbar .brand').click()");
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
  assert.equal(await b.evaluate("sessionStorage.getItem('terra-sessao-acesso-v1')"), null);
});

test("Kids: abre o jogo com a sessão da equipe (depósito privado); sem arquivos, explica, tem Tentar de novo e ← Menu volta", async () => {
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 90000);
  assert.ok(await clicarTexto(".al-card button", "Abrir Kids"));
  await b.waitFor("document.querySelector('[data-kids=erro-carga]')!==null", 60000);
  assert.match(await b.evaluate("document.querySelector('[data-kids=erro-carga]').innerText"), /Faltam arquivos do jogo no depósito/);
  assert.ok(b.__supabaseFalso.estado.requisicoes.some((r) => r.includes("/storage/v1/object/list/kids")), "pede a lista ao depósito kids");
  const pedidos = b.__supabaseFalso.estado.requisicoes.filter((r) => r.includes("/storage/v1/object/list/kids")).length;
  assert.ok(await clicarTexto("[data-kids=tentar-de-novo]", "Tentar de novo"));
  // as requisições ficam do lado do Node (Supabase falso): espera a contagem crescer, sem pausa fixa
  const contar = () => b.__supabaseFalso.estado.requisicoes.filter((r) => r.includes("/storage/v1/object/list/kids")).length;
  for (const limite = Date.now() + 60000; contar() <= pedidos && Date.now() < limite;) await new Promise((r) => setImmediate(r));
  assert.ok(contar() > pedidos, "Tentar de novo pede a lista de novo");
  await b.waitFor("document.querySelector('[data-kids=erro-carga]')!==null", 60000);
  assert.ok(await clicarTexto("[data-kids=erro-carga] [data-menu-botao]", "← Menu"));
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
});
