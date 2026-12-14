// Endereços forjados no navegador de verdade: papel, aba ou id com nome de propriedade do Object
// (constructor, __proto__, toString…) nunca podem derrubar a tela. A pessoa cai na seleção de perfil
// ou numa tela de acesso negado, sem tela em branco e sem erro não tratado.
import assert from "node:assert/strict";
import test from "node:test";
import { connectBrowser, startViteApp } from "./helpers/browser.mjs";

const CAPTURA_ERROS = "window.__terraErros=[];window.addEventListener('error',e=>window.__terraErros.push(String(e.message)));window.addEventListener('unhandledrejection',e=>window.__terraErros.push('rejeicao: '+String(e.reason&&e.reason.message||e.reason)))";
const ENDERECOS = [
  "/?papel=constructor",
  "/?papel=__proto__",
  "/?papel=toString&area=treinador",
  "/?area=treinador&papel=hasOwnProperty&aba=valueOf",
  "/treinador/constructor",
  "/treinador/__proto__",
  "/entrar/treinador/constructor",
  "/aluno/__proto__",
  "/aluno/constructor/toString",
];

test("endereços com nomes de propriedade do Object mostram uma tela útil, sem quebrar", { timeout: 300000 }, async () => {
  const app = process.env.TERRA_E2E_URL ? { url: process.env.TERRA_E2E_URL, stop: () => {} } : await startViteApp();
  let browser;
  try {
    browser = await connectBrowser("terra-forjados-");
    await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: CAPTURA_ERROS });
    const base = new URL(app.url);
    const prefixo = base.pathname.replace(/\/$/, "");
    const NOMES = /constructor|__proto__|toString|hasOwnProperty|valueOf/g;
    // o que a pessoa vê e o endereço final, depois que a tela assenta
    const ver = async (endereco) => {
      await browser.navigate(new URL(`${prefixo}${endereco}`, base).href);
      await browser.waitFor("document.body.innerText.trim().length>0", 60000);
      await browser.waitFor("document.querySelector('.select-screen,.pin-screen,.access-denied,.admin-tabs,.app-shell')!==null", 60000);
      await new Promise((resolve) => setTimeout(resolve, 2500)); // deixa a hidratação e o redirecionamento assentarem
      return {
        texto: await browser.evaluate("document.body.innerText.replace(/\\s+/g,' ').trim()"),
        caminho: await browser.evaluate(`location.pathname.replace(${JSON.stringify(prefixo)},'')+location.search`),
        erros: await browser.evaluate("JSON.stringify(window.__terraErros||[])"),
      };
    };
    for (const endereco of ENDERECOS) {
      const forjado = await ver(endereco);
      assert.equal(forjado.erros, "[]", `${endereco}: erro não tratado ${forjado.erros}`);
      assert.doesNotMatch(forjado.texto, /native code|\[object Object\]|TypeError|RUNTIME ERROR/, `${endereco}: texto de erro na tela`);
      // o nome do Object tem de se comportar EXATAMENTE como qualquer outro texto desconhecido
      const controle = await ver(endereco.replace(NOMES, "inventado"));
      assert.equal(forjado.texto, controle.texto, `${endereco}: tela diferente da de um valor desconhecido comum`);
      assert.equal(forjado.caminho.replace(NOMES, "inventado"), controle.caminho, `${endereco}: endereço final diferente`);
    }
  } finally {
    await browser?.close?.();
    await app.stop();
  }
});
