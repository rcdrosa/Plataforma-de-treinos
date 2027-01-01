// E2 (M-20270101-01): a faixa das «Alterações guardadas». Em Segurança dos dados ela diz quantas esperam a decisão
// («Há N alteração(ões) esperando sua decisão abaixo.») e não cobre nenhum título; nas outras telas continua como era.
// Item 7B: só o administrador e a tela de escolha de perfil (ninguém entrou) a mostram; o aluno e o treinador, que não
// podem decidir nada ali, não a veem. O conflito continua guardado e os outros avisos (sem internet…) continuam.
// Nuvem falsa COM ESTADO como servidor local (dados de demonstração). Espera CONDIÇÕES.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import { docsDemonstracao, itemDoAluno, JOY, LIA, PIN_ADMIN, PIN_ALUNO, PIN_TREINADOR, porItens, TREINADOR } from "./helpers/conflitos-demonstracao.mjs";

const { iniciarNuvemFalsa } = await import("./helpers/nuvem-falsa-servidor.mjs");
const nuvem = await iniciarNuvemFalsa({ docs: docsDemonstracao() });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");

const CAPTURAS = process.env.TERRA_CAPTURAS;
let appUrl, pararApp = async () => {}, navegador;
before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => { await navegador?.fechar().catch(() => {}); await pararApp(); await nuvem.parar(); });
const url = (caminho) => new URL(caminho.replace(/^\//, ""), appUrl).href;
const AVISO = "Há alterações guardadas neste computador. Veja em Segurança dos dados.";
const faixa = "[...document.querySelectorAll('.restoration-gate-message')].map(e=>e.textContent).join('|')";
const painel = "document.querySelector('[aria-labelledby=alteracoes-guardadas-title]')";
// títulos por baixo de uma faixa (os retângulos se cruzam)
const COBERTOS = `(()=>{const r=[];for(const f of document.querySelectorAll('.restoration-gate-message')){const a=f.getBoundingClientRect();for(const t of document.querySelectorAll('.data-security-panel h2,.gr-trainer-head h1')){const b=t.getBoundingClientRect();if(b.height&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)r.push(t.textContent.trim());}}return r})()`;

async function capturar(a, nome) {
  if (!CAPTURAS) return;
  const { data } = await a.send("Page.captureScreenshot", { format: "png" });
  await mkdir(CAPTURAS, { recursive: true });
  await writeFile(`${CAPTURAS}/${nome}`, Buffer.from(data, "base64"));
}
const tamanho = (a, width, height) => a.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
const aba = (a, nome) => a.clicar(`[...document.querySelectorAll('.admin-tabs button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(nome)}))`, `aba ${nome}`);

test("faixa das alterações guardadas: em Segurança dos dados conta as que esperam decisão e não cobre título; nas outras telas não muda", { timeout: 300_000 }, async () => {
  navegador = await abrirNavegador({ rotulo: "faixa", scriptSessao: nuvem.scriptSessao, gravacoes: false });
  const a = navegador.abaInicial;
  await tamanho(a, 1366, 768);
  await a.ir(url("entrar/administrador"));
  await a.pin(PIN_ADMIN);
  await a.esperar("document.querySelector('.admin-tabs')!==null", 120000);
  await a.ev(porItens([itemDoAluno(JOY, "Joyzinha", "2027-01-01T08:30:00.000Z"), itemDoAluno(LIA, "Lica", "2027-01-01T08:31:00.000Z")]));
  await a.ev("window.dispatchEvent(new Event('focus'))");

  // outra tela: a faixa de sempre, no mesmo lugar (fixa no alto)
  await aba(a, "Exercícios");
  await a.esperar(`${faixa}===${JSON.stringify(AVISO)}`, 30000);
  assert.equal(await a.ev("getComputedStyle(document.querySelector('.restoration-gate-message')).position"), "fixed");

  // Segurança dos dados, com o painel em janela (1366) e em página inteira (1366 e celular): a contagem, sem cobrir título
  const naTela = async (nome) => {
    await a.esperar(`${painel}!==null`, 60000);
    await a.esperar(`${faixa}==='Há 2 alterações esperando sua decisão abaixo.'`, 15000);
    for (const [onde, rolar] of [["no alto", "document.querySelector('.gr-trainer-head h1').scrollIntoView({block:'start'})"], ["na lista", `${painel}.scrollIntoView({block:'start'})`]]) {
      await a.ev(`${rolar};true`);
      assert.deepEqual(await a.ev(COBERTOS), [], `${nome}, ${onde}: a faixa não cobre título`);
      await capturar(a, `e2-${nome}-${onde.replace(/\s/g, "-")}.png`);
    }
  };
  await aba(a, "Segurança dos dados");
  await naTela("janela");
  await a.ir(url("treinador/seguranca-dados?perfil=administrador"));
  await naTela("pagina");
  await tamanho(a, 390, 844);
  await naTela("celular");
  assert.ok(await a.ev("(()=>{const r=document.querySelector('.restoration-gate-message').getBoundingClientRect();return r.left>=0&&r.right<=document.documentElement.clientWidth})()"), "no celular a faixa cabe na tela");
  await tamanho(a, 1366, 768);

  // decidiu uma: o número acompanha a lista, no singular
  await a.ev(`${porItens([itemDoAluno(JOY, "Joyzinha", "2027-01-01T08:30:00.000Z")])};window.dispatchEvent(new Event('focus'))`);
  await a.esperar(`${faixa}==='Há 1 alteração esperando sua decisão abaixo.'`, 15000);

  // saiu da tela: volta a faixa de sempre
  await aba(a, "Exercícios");
  await a.esperar(`${faixa}===${JSON.stringify(AVISO)}`, 15000);
});

// guarda cada texto que a faixa mostrou desde que a página abriu (uma faixa que pisca também conta)
const OBSERVAR = "(()=>{if(window.__faixas)return;window.__faixas=[];const ver=()=>{for(const e of document.querySelectorAll('.restoration-gate-message'))if(!window.__faixas.includes(e.textContent))window.__faixas.push(e.textContent)};new MutationObserver(ver).observe(document,{subtree:true,childList:true,characterData:true});})()";
const leituras = () => nuvem.estado.eventos.filter((e) => e.tipo === "ler-documentos").length;

test("item 7B: com uma alteração guardada, o aluno e o treinador não veem a faixa; a escolha de perfil e o administrador veem", { timeout: 300_000 }, async () => {
  const a = navegador.abaInicial;
  await a.ev(`sessionStorage.removeItem('terra-sessao-acesso-v1');${porItens([itemDoAluno(JOY, "Joyzinha", "2027-01-01T08:30:00.000Z")])}`);
  await a.send("Page.addScriptToEvaluateOnNewDocument", { source: OBSERVAR });
  const guardados = async () => (await a.lido("terra-nuvem-fila-v1")).conflicts.length;
  /** Depois de uma leitura da nuvem completa (o motor já avisou quantos itens há), o que a faixa mostrou até agora. */
  const mostradas = async () => {
    const antes = leituras();
    await a.ev("window.dispatchEvent(new Event('focus'))");
    for (let i = 0; i < 300 && leituras() === antes; i += 1) await new Promise((r) => setTimeout(r, 50));
    assert.ok(leituras() > antes, "a aba leu a nuvem");
    await a.ev("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))");
    return a.ev("window.__faixas");
  };

  // o menu de entrada (antes da plataforma de treinos) não mostra; a escolha de perfil, sim
  await a.ir(url(""));
  await a.esperar(a.botao("Abrir Treinos"), 30000);
  assert.ok(!(await mostradas()).includes(AVISO), "menu de entrada: a faixa não aparece");
  await a.clicarBotao("Abrir Treinos");
  await a.esperar(`${faixa}===${JSON.stringify(AVISO)}`, 30000);
  assert.equal(await a.ev("document.querySelector('.select-screen')!==null"), true, "é a tela de escolha de perfil");
  await capturar(a, "7b-escolha-de-perfil.png");

  await a.ir(url(`aluno/${JOY.id}`)); await a.pin(PIN_ALUNO);
  await a.esperar("document.querySelector('.profile-tabs')!==null", 60000);
  assert.ok(!(await mostradas()).includes(AVISO), "aluno: a faixa não aparece (nem pisca)");
  await capturar(a, "7b-aluno.png");
  assert.equal(await guardados(), 1, "a alteração continua guardada");
  // os outros avisos não mudam: sem internet, o aluno continua sendo avisado
  // (abrir o perfil grava e envia a base dos avisos: só corta a internet depois que tudo subiu)
  await a.esperar("!(JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}').pending||[]).length&&![...document.querySelectorAll('.restoration-gate-message')].some(e=>e.textContent.startsWith('Enviando'))", 60000);
  await a.send("Network.enable");
  await a.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await a.ev("window.dispatchEvent(new Event('focus'))");
  await a.esperar(`${faixa}.startsWith('Sem internet:')`, 30000);
  await a.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await a.ev("window.dispatchEvent(new Event('focus'))");
  await a.esperar(`!${faixa}.includes('Sem internet')`, 30000);

  await a.ir(url(`entrar/treinador/${TREINADOR.id}`)); await a.pin(PIN_TREINADOR);
  await a.esperar("document.querySelector('.admin-tabs')!==null", 60000);
  assert.ok(!(await mostradas()).includes(AVISO), "treinador: a faixa não aparece (nem pisca)");
  await capturar(a, "7b-treinador.png");
  assert.equal(await guardados(), 1, "a alteração continua guardada");

  await a.ev("sessionStorage.removeItem('terra-sessao-acesso-v1')");
  await a.ir(url("entrar/administrador")); await a.pin(PIN_ADMIN);
  await a.esperar("document.querySelector('.admin-tabs')!==null", 60000);
  await a.esperar(`${faixa}===${JSON.stringify(AVISO)}`, 30000);
  await capturar(a, "7b-administrador.png");
  assert.equal(await guardados(), 1, "a alteração continua guardada");
});

test("item 7C: «Treinos ocultos» e «Exercícios aposentados» têm o mesmo nome na aba de origem e na lista das alterações guardadas", { timeout: 300_000 }, async () => {
  const a = navegador.abaInicial; // continua na sessão do administrador
  const item = (key) => ({ key, localValue: "[]", baseVersion: 1, remoteVersion: 2, at: "2027-01-01T08:30:00.000Z" });
  await a.ev(porItens([item("terra-treinos-quarentena-v1"), item("terra-exercicios-quarentena-v1"), item("terra-treinos-arquivados-v1")]));
  await aba(a, "Treinos"); await a.clicarBotao("Biblioteca", "document.querySelector('.gr-subtabs')"); await a.clicarBotao("Ocultos (");
  await a.esperar("[...document.querySelectorAll('.section-toolbar strong')].some(e=>e.textContent==='Treinos ocultos')");
  await aba(a, "Exercícios");
  await a.esperar("[...document.querySelectorAll('.exercise-library-nav button')].some(e=>/^Aposentados \\(/.test(e.textContent))");
  await aba(a, "Segurança dos dados");
  await a.esperar(`${painel}!==null`);
  assert.deepEqual(await a.ev(`[...${painel}.querySelectorAll('h3')].map(e=>e.textContent)`), ["Treinos ocultos", "Exercícios aposentados", "Treinos arquivados"]);
  await a.ev(`${painel}.scrollIntoView({block:'start'});true`);
  await capturar(a, "7c-nomes-das-listas.png");
});
