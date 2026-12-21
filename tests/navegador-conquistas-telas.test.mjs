// Telas de conquistas e avatares no navegador de verdade (Chrome sem janela, servidor local).
// Substitui testes que só liam o código:
//   A) a abertura apaga a chave antiga de conquistas (sem isso o backup recusa com "forbidden-legacy")
//      e não grava o catálogo de conquistas sozinha;
//   B) o Conselheiro não vê as abas Conquistas e Avatares (o Mestre vê: controle positivo);
//   C) o avatar do Mestre só é gravado depois de "Confirmar avatar"; "Cancelar" não grava;
//      uma mudança de treinadores feita em outra aba (evento "storage") aparece na tela.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { connectBrowser, delay, startViteApp } from "./helpers/browser.mjs";
import { initialPerfisTreinador } from "../src/funcionalidades/treinadores/perfis-treinador.mjs";
import { comTreinadorInicial, scriptGravarLocal } from "./helpers/semente-teste.mjs";

const CHAVE_LEGADA = "rpg-terra-achievements";
const CHAVE_CATALOGO = "terra-conquistas-catalogo-v1";
const CHAVE_AVATAR_MESTRE = "terra-perfil-administrador-v1";
const CHAVE_TREINADORES = "terra-treinadores-v1";
const sessao = (role, profileId) => `sessionStorage.setItem('terra-sessao-acesso-v1',${JSON.stringify(JSON.stringify({ role, profileId }))})`;
const abas = "[...document.querySelectorAll('.admin-tabs button')].map(item=>item.textContent.trim())";
const abaAtual = "document.querySelector('.admin-tabs [aria-current=\"page\"]')?.textContent.trim()||''";

let appUrl = process.env.TERRA_E2E_URL;
let stopApp = async () => {};

before(async () => {
  if (!appUrl) {
    // com a máquina sobrecarregada o servidor local às vezes fica devolvendo 500 na raiz e não "sobe";
    // um servidor novo costuma subir normalmente: até 3 tentativas
    let app;
    for (let tentativa = 1; !app; tentativa += 1) {
      try { app = await startViteApp({ readyTimeoutMs: 150000 }); }
      catch (error) { if (tentativa === 3) throw error; }
    }
    appUrl = app.url;
    stopApp = app.stop;
  }
  // aquece no navegador as duas telas usadas (seleção de perfil e painel): com a máquina ocupada a
  // primeira compilação do Vite passa de 2 minutos, e os fluxos não devem pagar por isso
  await comNavegador("terra-conquistas-aquece-", async (browser) => {
    await abrirSemeado(browser, "/treinador/conquistas?perfil=administrador", sessao("guild-master", "guild-master"));
    await esperar(browser, "document.querySelector('.admin-tabs')!==null", 300000);
    await abrirSemeado(browser, "/");
    await esperar(browser, "document.querySelector('.select-screen')!==null", 300000);
  });
}, { timeout: 900000 });

after(async () => { await stopApp(); });

async function comNavegador(prefixo, fluxo) {
  const browser = await connectBrowser(prefixo);
  try { await fluxo(browser); } finally { await browser.close(); }
}

/**
 * Abre o endereço com um script que roda antes do app só nesta navegação. Se o servidor local devolver a
 * página de erro da renderização no servidor ("Error: internal error", "Error: Network connection lost",
 * que aparecem com a máquina sobrecarregada), abre de novo (até 3 vezes): é falha do servidor de
 * desenvolvimento, não do app, e nenhuma conferência dos fluxos é afrouxada por isso.
 */
async function abrirSemeado(browser, caminho, semente = "") {
  const seed = await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: semente });
  try {
    for (let tentativa = 1; ; tentativa += 1) {
      await browser.navigate(new URL(caminho.replace(/^\//, ""), appUrl).href);
      const erroDoServidor = await browser.evaluate("/^Error: (internal error|Network connection lost)/.test((document.body?.innerText||'').trim())");
      if (!erroDoServidor || tentativa === 3) return;
      await delay(3000);
    }
  } finally {
    await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: seed.identifier });
  }
}

async function clicar(browser, expression) {
  assert.equal(await browser.evaluate(`Boolean((()=>{const target=${expression};if(!target)return false;target.click();return true})())`), true, `alvo do clique não encontrado: ${expression}`);
}

/** Espera a condição; se o tempo acabar, mostra onde a página estava e o começo do texto dela. */
async function esperar(browser, expression, timeout = 60000) {
  try { await browser.waitFor(expression, timeout); }
  catch (error) { throw new Error(`${error.message}\nem ${await browser.evaluate("location.href")}: ${await browser.evaluate("document.body?.innerText.slice(0,300)||''")}`); }
}

const lerChave = (browser, chave) => browser.evaluate(`localStorage.getItem(${JSON.stringify(chave)})`);

test("abertura apaga a chave antiga de conquistas, preserva o resto e não grava o catálogo", { timeout: 300000 }, async () => {
  await comNavegador("terra-conquistas-a-", async (browser) => {
    await abrirSemeado(browser, "/", `localStorage.setItem(${JSON.stringify(CHAVE_LEGADA)},'{dado-antigo');localStorage.setItem('app-alheio','preservar')`);
    await esperar(browser, "document.querySelector('.select-screen')!==null");
    await esperar(browser, `localStorage.getItem(${JSON.stringify(CHAVE_LEGADA)})===null`, 15000);
    assert.equal(await lerChave(browser, "app-alheio"), "preservar");
    assert.equal(await lerChave(browser, CHAVE_CATALOGO), null, "abrir o app não grava o catálogo de conquistas");
  });
});

test("Conselheiro não vê as abas Conquistas e Avatares; o Mestre vê", { timeout: 300000 }, async () => {
  await comNavegador("terra-conquistas-b-", async (browser) => {
    const conselheira = initialPerfisTreinador.find((item) => item.role === "counselor").id;
    // base zerada: o app não cria mais a Conselheira modelo; o teste a grava antes de o app montar
    const treinadorSemeado = scriptGravarLocal(comTreinadorInicial());
    for (const aba of ["conquistas", "avatares"]) {
      await abrirSemeado(browser, `/treinador/${aba}?perfil=${conselheira}`, `${sessao("counselor", conselheira)};${treinadorSemeado}`);
      await esperar(browser, "document.querySelector('.admin-tabs')!==null");
      const rotulos = await browser.evaluate(abas);
      assert.ok(rotulos.some((item) => item.startsWith("Treinos")), `o painel da Conselheira abriu (${rotulos})`);
      assert.equal(rotulos.some((item) => item.startsWith("Conquistas") || item.startsWith("Avatares")), false, `${aba}: abas vistas ${rotulos}`);
      assert.match(await browser.evaluate(abaAtual), /^Treinos/, `${aba}: cai em Treinos`);
      assert.equal(await browser.evaluate("document.querySelector('.achievement-library,.achievement-library-denied,.avatar-admin-gallery')===null"), true, `${aba}: nada da Biblioteca nem dos avatares`);
    }
    // controle positivo: com a sessão do Mestre as mesmas abas existem e abrem
    await abrirSemeado(browser, "/treinador/conquistas?perfil=administrador", sessao("guild-master", "guild-master"));
    await esperar(browser, "document.querySelector('.achievement-library')!==null", 60000);
    const rotulos = await browser.evaluate(abas);
    assert.ok(rotulos.some((item) => item.startsWith("Conquistas")) && rotulos.some((item) => item.startsWith("Avatares")), `Mestre: ${rotulos}`);
    await clicar(browser, "[...document.querySelectorAll('.admin-tabs button')].find(item=>item.textContent.trim().startsWith('Avatares'))");
    await esperar(browser, "document.querySelector('.avatar-admin-gallery')!==null", 30000);
  });
});

test("avatar do Mestre só grava ao confirmar e mudança de outra aba aparece na tela", { timeout: 300000 }, async () => {
  await comNavegador("terra-conquistas-c-", async (browser) => {
    const treinadores = JSON.stringify(initialPerfisTreinador);
    await abrirSemeado(browser, "/treinador/treinadores?perfil=administrador", `${sessao("guild-master", "guild-master")};localStorage.setItem(${JSON.stringify(CHAVE_TREINADORES)},${JSON.stringify(treinadores)})`);
    await esperar(browser, "document.querySelector('.admin-tabs')!==null");
    assert.equal(await lerChave(browser, CHAVE_AVATAR_MESTRE), null, "começa sem escolha gravada");

    await clicar(browser, "document.querySelector('.gr-trainer-me')");
    await esperar(browser, "document.querySelector('[aria-label=\"Avatar do administrador\"] button[aria-label=\"Escolher avatar RR\"]')!==null");
    const opcao = "document.querySelector('[aria-label=\"Avatar do administrador\"] button[aria-label=\"Escolher avatar RR\"]')";
    await clicar(browser, opcao);
    assert.equal(await lerChave(browser, CHAVE_AVATAR_MESTRE), null, "escolher (sem confirmar) não grava");
    await esperar(browser, "document.querySelector('.team-avatar-confirm-backdrop')!==null");
    await clicar(browser, "[...document.querySelectorAll('.team-avatar-confirm button')].find(item=>item.textContent.trim()==='Cancelar')");
    await esperar(browser, "document.querySelector('.team-avatar-confirm-backdrop')===null");
    assert.equal(await lerChave(browser, CHAVE_AVATAR_MESTRE), null, "cancelar não grava");

    await clicar(browser, opcao);
    await esperar(browser, "document.querySelector('.team-avatar-confirm-backdrop')!==null");
    await clicar(browser, "[...document.querySelectorAll('.team-avatar-confirm button')].find(item=>item.textContent.trim()==='Confirmar avatar')");
    await esperar(browser, `localStorage.getItem(${JSON.stringify(CHAVE_AVATAR_MESTRE)})!==null`);
    assert.deepEqual(JSON.parse(await lerChave(browser, CHAVE_AVATAR_MESTRE)), { version: 1, avatarId: "master-rr" });

    // outra aba renomeia a Conselheira: o evento "storage" faz esta aba reler os treinadores
    await esperar(browser, "document.body.innerText.includes('Treinadora')", 30000);
    const renomeados = JSON.stringify(initialPerfisTreinador.map((item) => item.role === "counselor" ? { ...item, name: "Conselheira Renomeada Fora" } : item));
    await browser.evaluate(`(()=>{localStorage.setItem(${JSON.stringify(CHAVE_TREINADORES)},${JSON.stringify(renomeados)});window.dispatchEvent(new StorageEvent('storage',{key:${JSON.stringify(CHAVE_TREINADORES)}}));return true})()`);
    await esperar(browser, "document.body.innerText.includes('Conselheira Renomeada Fora')", 5000);
  });
});
