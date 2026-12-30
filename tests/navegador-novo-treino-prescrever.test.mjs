// M-20261230-01, item 4: «+ Novo treino» na barra de cima da aba Treinos, visível em Prescrever e em
// Biblioteca (um botão só, nunca duplicado), escondido em «Treinos ocultos»; com zero treinos a
// mensagem de Prescrever aponta para ele. Base vazia, modo local, Chrome de verdade.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");

let appUrl, pararApp, navegador;
before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => { await navegador?.fechar().catch(() => {}); await pararApp?.(); });
const url = (caminho) => new URL(caminho.replace(/^\//, ""), appUrl).href;

const CAPTURAS = process.env.TERRA_CAPTURAS; // pasta (dentro de docs/) para guardar capturas de tela
async function capturar(a, nome) { if (!CAPTURAS) return; const { data } = await a.send("Page.captureScreenshot", { format: "png" }); const { writeFile, mkdir } = await import("node:fs/promises"); await mkdir(CAPTURAS, { recursive: true }); await writeFile(`${CAPTURAS}/${nome}.png`, Buffer.from(data, "base64")); }
const BOTOES = "[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='+ Novo treino'&&b.offsetParent!==null)";
const subAba = (rotulo) => `[...document.querySelectorAll('.gr-subtabs button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(rotulo)}))`;

test("«+ Novo treino» aparece uma vez em Prescrever e em Biblioteca, some em Ocultos, e a mensagem de zero treinos aponta para ele", { timeout: 300_000 }, async () => {
  navegador = await abrirNavegador({ rotulo: "novo-treino", gravacoes: false });
  const a = navegador.abaInicial;
  await a.ir(url("entrar/administrador"));
  await a.pin("0000");
  await a.esperar("document.querySelector('#troca-pin-admin-novo')!==null", 60000);
  await a.preencher("#troca-pin-admin-novo", "4826");
  await a.preencher("#troca-pin-admin-confirmacao", "4826");
  await a.clicarBotao("Salvar PIN");
  await a.esperar("document.querySelector('.admin-tabs')!==null", 120000);
  await a.ir(url("treinador/treinos?perfil=administrador"));
  await a.esperar(`${subAba("Prescrever")}!==undefined`, 60000);

  // Prescrever (sub-aba inicial da aba Treinos aberta pelo menu)
  await a.clicar(subAba("Prescrever"), "Prescrever");
  await a.esperar(`${subAba("Prescrever")}?.getAttribute('aria-pressed')==='true'`);
  assert.equal(await a.ev(`${BOTOES}.length`), 1, "Prescrever: um botão «+ Novo treino»");
  assert.equal(await a.ev(`${BOTOES}[0].classList.contains('primary')`), true, "mesma classe primary");
  await capturar(a, "item4-prescrever-zero-treinos");
  assert.match(await a.ev("document.querySelector('.workouts-admin').innerText"), /Nenhum treino criado ainda\. Use «\+ Novo treino»/, "mensagem de zero treinos aponta para o botão");

  // Biblioteca: o mesmo botão, sem duplicar
  await a.clicar(subAba("Biblioteca"), "Biblioteca");
  await a.esperar(`${subAba("Biblioteca")}?.getAttribute('aria-pressed')==='true'`);
  assert.equal(await a.ev(`${BOTOES}.length`), 1, "Biblioteca: um botão só (sem duplicar)");
  await capturar(a, "item4-biblioteca");

  // Treinos ocultos: escondido
  await a.clicarBotao("Ocultos (0)");
  await a.esperar("document.body.innerText.includes('Treinos ocultos')");
  assert.equal(await a.ev(`${BOTOES}.length`), 0, "Treinos ocultos: sem «+ Novo treino»");
  await a.clicarBotao("Voltar à Biblioteca");
  await a.esperar(`${BOTOES}.length===1`);

  // de Prescrever, abre o mesmo construtor (mesma ação openWorkoutBuilder)
  await a.clicar(subAba("Prescrever"), "Prescrever");
  await a.esperar(`${subAba("Prescrever")}?.getAttribute('aria-pressed')==='true'`);
  await a.clicar(`${BOTOES}[0]`, "+ Novo treino");
  await a.esperar("document.querySelector('input[placeholder=\"Ex.: Força de Base\"]')!==null", 60000);
  assert.match(await a.ev("location.pathname"), /treinador\/treinos\/novo/, "abre o construtor de treino novo");
});
