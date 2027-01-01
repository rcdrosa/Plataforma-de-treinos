// Item 3 (M-20261231-01, decisão D2): no modo nuvem, a faixa do topo mostra «Enviando para a nuvem…» enquanto há algo
// na fila de envio e, ao terminar, «Salvo na nuvem» por alguns segundos (SALVO_NA_NUVEM_MS). Sem nada para enviar, nada
// aparece (nem pisca numa leitura da nuvem). Sem internet: o aviso de hoje («Sem internet: …»), que tem prioridade.
// Nuvem falsa COM ESTADO como servidor local (dados de demonstração); a mudança é feita pela tela (um exercício novo na aba
// Exercícios). Espera CONDIÇÕES; a lentidão da rede é a do DevTools (não é pausa do teste).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";

const { iniciarNuvemFalsa } = await import("./helpers/nuvem-falsa-servidor.mjs");
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");

const CAPTURAS = process.env.TERRA_CAPTURAS; // pasta (dentro de docs/) para as capturas de cada estado
let appUrl, pararApp = async () => {}, navegador;
before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => { await navegador?.fechar().catch(() => {}); await pararApp(); await nuvem.parar(); });
const url = (caminho) => new URL(caminho.replace(/^\//, ""), appUrl).href;

const ENVIANDO = "Enviando para a nuvem…", SALVO = "Salvo na nuvem";
const OFFLINE = "Sem internet: as alterações ficam guardadas neste computador e serão enviadas quando a conexão voltar.";
// guarda cada texto que a faixa do topo mostrou (para saber se algo piscou entre duas conferências)
const OBSERVAR = "(()=>{if(window.__faixas)return;window.__faixas=[];const ver=()=>{const t=[...document.querySelectorAll('.restoration-gate-message')].map(e=>e.textContent).join('|');if(t!==window.__faixas[window.__faixas.length-1])window.__faixas.push(t);};new MutationObserver(ver).observe(document.documentElement,{subtree:true,childList:true,characterData:true});ver();})()";
const faixa = "[...document.querySelectorAll('.restoration-gate-message')].map(e=>e.textContent).join('|')";

/** Espera uma condição do lado do Node (a nuvem falsa roda neste processo). */
async function ate(condicao, ms, oque) {
  const limite = Date.now() + ms;
  while (!condicao()) {
    if (Date.now() > limite) throw new Error(`não aconteceu em ${ms} ms: ${oque}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
const escritas = () => nuvem.estado.eventos.filter((e) => e.tipo === "atualizar" || e.tipo === "inserir");

async function capturar(a, nome) {
  if (!CAPTURAS) return;
  const { data } = await a.send("Page.captureScreenshot", { format: "png" });
  await mkdir(CAPTURAS, { recursive: true });
  await writeFile(`${CAPTURAS}/${nome}`, Buffer.from(data, "base64"));
}

test("indicador da nuvem: «Enviando…» enquanto sobe, «Salvo na nuvem» depois; nada sem mudança; sem internet, o aviso de hoje", { timeout: 300_000 }, async () => {
  navegador = await abrirNavegador({ rotulo: "indicador", scriptSessao: nuvem.scriptSessao, gravacoes: false });
  const a = navegador.abaInicial;
  // entra como administrador (a troca do PIN da primeira entrada recarrega a página) e abre a aba de exercícios
  await a.ir(url("entrar/administrador"));
  await a.pin("0000");
  await a.esperar("document.querySelector('#troca-pin-admin-novo')!==null", 60000);
  await a.preencher("#troca-pin-admin-novo", "4826");
  await a.preencher("#troca-pin-admin-confirmacao", "4826");
  await a.clicarBotao("Salvar PIN");
  await a.esperar("document.querySelector('.admin-tabs')!==null", 120000);
  await ate(() => nuvem.estado.docs.has("terra-versao-minima-v1") && nuvem.estado.docs.has("terra-perfil-administrador-v1"), 120000, "a versão mínima e o PIN subiram");
  await a.ir(url("treinador/exercicios?perfil=administrador"));
  await a.esperar("document.querySelector('input[placeholder=\"Ex.: Goblet squat\"]')!==null", 60000);
  await a.esperar(`${faixa}===''`, 30000);
  await a.ev(OBSERVAR);

  // sem nada para enviar: uma leitura da nuvem (foco na janela) não faz a faixa aparecer
  const leiturasAntes = nuvem.estado.eventos.filter((e) => e.tipo === "ler-documentos").length, escritasAntes = escritas().length;
  await a.ev("window.dispatchEvent(new Event('focus'))");
  await ate(() => nuvem.estado.eventos.filter((e) => e.tipo === "ler-documentos").length > leiturasAntes, 30000, "a aba leu a nuvem");
  await a.esperar("document.readyState==='complete'"); // ida e volta à aba depois da leitura
  assert.equal(escritas().length, escritasAntes, "nada foi enviado");
  assert.deepEqual((await a.ev("window.__faixas")).filter(Boolean), [], "sem mudança, a faixa não apareceu");

  // mudança pela tela (um exercício novo), com a rede lenta (o envio demora o bastante para ver o «Enviando…»)
  await a.send("Network.enable");
  await a.send("Network.emulateNetworkConditions", { offline: false, latency: 2500, downloadThroughput: -1, uploadThroughput: -1 });
  await a.preencher("input[placeholder=\"Ex.: Goblet squat\"]", "Agachamento do indicador");
  await a.clicar("document.querySelector('form.admin-form button[type=submit]')", "Salvar exercício");
  await a.esperar(`${faixa}===${JSON.stringify(ENVIANDO)}`, 30000);
  await capturar(a, "indicador-1-enviando.png");
  await a.esperar(`${faixa}===${JSON.stringify(SALVO)}`, 60000);
  await capturar(a, "indicador-2-salvo.png");
  assert.ok((nuvem.documento("terra-exercicios-catalogo")?.value || []).some((x) => x.name === "Agachamento do indicador"), "o exercício novo chegou à nuvem");
  await a.esperar(`${faixa}===''`, 30000); // some sozinho depois de alguns segundos
  const vistas = (await a.ev("window.__faixas")).filter(Boolean);
  assert.deepEqual(vistas, [ENVIANDO, SALVO], `a faixa mostrou: ${JSON.stringify(vistas)}`);

  // sem internet: o aviso de hoje, não o «Enviando…»
  await a.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await a.ev("window.dispatchEvent(new Event('focus'))");
  await a.esperar(`${faixa}===${JSON.stringify(OFFLINE)}`, 60000);
  await capturar(a, "indicador-3-sem-internet.png");
  await a.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
});
