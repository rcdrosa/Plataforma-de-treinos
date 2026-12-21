// Botão "Registrar erro" no navegador de verdade, com o Supabase simulado por HTTP (nada sai para a rede):
// aparece na escolha de perfil, grava o relato com tela/URL/navegador/erros do console, trata falha sem perder o texto.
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
const esperarTexto = (texto, ms = 15000) => b.waitFor(`document.body.innerText.includes(${JSON.stringify(texto)})`, ms);
async function digitar(texto) {
  await b.evaluate("document.querySelector('#relato-texto').focus()");
  await b.send("Input.insertText", { text: texto });
}

test("Registrar erro: abre a caixa, grava o relato e mostra a confirmação", async () => {
  const falso = await ligarSupabaseFalso(b, { docs: [], history: [] });
  await semearSessao(b);
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.al-card').length===3||document.querySelector('.select-screen')!==null", 90000);
  if (await b.evaluate("document.querySelectorAll('.al-card').length===3")) {
    assert.equal(await b.evaluate("document.querySelectorAll('[data-relato-botao]').length"), 1, "o botão também aparece no menu");
    await clicarTexto(".al-card button", "Abrir Treinos");
  }
  await b.waitFor("document.querySelector('.select-screen')!==null", 90000);
  assert.equal(await b.evaluate("document.querySelectorAll('[data-relato-botao]').length"), 1, "um botão visível na escolha de perfil");
  await b.evaluate("console.error('erro de teste do console', {codigo: 42})");
  assert.ok(await clicarTexto("[data-relato-botao]", "Registrar erro"));
  await b.waitFor("document.querySelector('[role=dialog] #relato-texto')!==null");
  assert.equal(await b.evaluate("document.activeElement?.id"), "relato-texto", "o foco vai para a caixa de texto");
  assert.equal(await b.evaluate("[...document.querySelectorAll('[role=dialog] button')].find(x=>x.textContent==='Registrar erro').disabled"), true, "sem texto não envia");
  await digitar("A lista de alunos não carregou direito");
  assert.ok(await clicarTexto("[role=dialog] button", "Registrar erro"));
  await esperarTexto("Erro registrado");
  assert.equal(falso.relatos.length, 1);
  const relato = falso.relatos[0];
  assert.equal(relato.descricao, "A lista de alunos não carregou direito");
  assert.match(relato.tela, /Quem vai treinar hoje/);
  assert.ok(relato.url.startsWith("http://127.0.0.1"));
  assert.equal(relato.perfil, null, "ninguém entrou ainda");
  // item 5 (modo-base-real): a coluna versao_app chegava vazia em todos os relatos; agora leva a versão do app (package.json + hash do commit quando há git)
  assert.match(relato.versao_app, /^\d+\.\d+\.\d+(\+[0-9a-f]{4,40})?$/, "o relato leva a versão do app");
  assert.ok(relato.navegador.userAgent && relato.navegador.janela);
  assert.ok(relato.console_erros.some((e) => e.texto.includes("erro de teste do console")), "o erro do console vai junto");
  assert.equal(await b.evaluate("document.querySelector('#relato-texto').value"), "", "a caixa esvazia depois de registrar");
  await b.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  await b.waitFor("document.querySelector('[role=dialog]')===null");
});

test("Registrar erro: se a nuvem recusar, o texto continua na caixa e há aviso", async () => {
  const falso = await ligarSupabaseFalso(b, { docs: [], history: [], relatoStatus: 403 });
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.al-card').length===3||document.querySelector('.select-screen')!==null", 90000);
  if (await b.evaluate("document.querySelectorAll('.al-card').length===3")) {
    assert.equal(await b.evaluate("document.querySelectorAll('[data-relato-botao]').length"), 1, "o botão também aparece no menu");
    await clicarTexto(".al-card button", "Abrir Treinos");
  }
  await b.waitFor("document.querySelector('.select-screen')!==null", 90000);
  await clicarTexto("[data-relato-botao]", "Registrar erro");
  await b.waitFor("document.querySelector('#relato-texto')!==null");
  await digitar("Texto que não pode se perder");
  await clicarTexto("[role=dialog] button", "Registrar erro");
  await esperarTexto("Não consegui registrar agora");
  assert.equal(await b.evaluate("document.querySelector('#relato-texto').value"), "Texto que não pode se perder");
  assert.ok(falso.relatos.length >= 1);
  await delay(50);
});
