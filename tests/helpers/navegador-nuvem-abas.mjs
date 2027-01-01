// Ajudantes para testes de navegador em MODO NUVEM com várias abas e dois navegadores contra a MESMA nuvem falsa
// (tests/helpers/nuvem-falsa-servidor.mjs). Cada "aba" é uma página do Chrome conectada pelo DevTools.
// Espera sempre por CONDIÇÃO (waitFor), nunca por pausa fixa.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connectBrowser, delay } from "./browser.mjs";
import { SCRIPT_DATA_SIMULADA } from "./data-simulada.mjs";

const js = (valor) => JSON.stringify(valor);

/** Conecta a uma página (target) do Chrome e devolve os ajudantes daquela aba. */
async function conectarPagina(webSocketDebuggerUrl, rotulo) {
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let serial = 0;
  const pendentes = new Map();
  const ouvintes = new Set();
  socket.addEventListener("message", (evento) => {
    const m = JSON.parse(evento.data);
    if (m.id && pendentes.has(m.id)) { const p = pendentes.get(m.id); pendentes.delete(m.id); if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result); return; }
    for (const ouvinte of ouvintes) ouvinte(m);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++serial; const limite = setTimeout(() => { pendentes.delete(id); reject(Error(rotulo + ": o DevTools não respondeu a " + method)); }, 60000); pendentes.set(id, { resolve: (v) => { clearTimeout(limite); resolve(v); }, reject: (e) => { clearTimeout(limite); reject(e); } }); socket.send(JSON.stringify({ id, method, params })); });
  return aba({ send, socket, ouvintes, rotulo });
}

function aba({ send, socket, ouvintes, rotulo }) {
  const consoleLinhas = [];
  ouvintes.add((m) => {
    if (m.method === "Runtime.consoleAPICalled") consoleLinhas.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description ?? "").join(" ")}`);
    if (m.method === "Runtime.exceptionThrown") consoleLinhas.push(`exceção: ${m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text}`);
    // janela do navegador (alert/confirm/beforeunload) prende a aba: registra o texto e aceita
    if (m.method === "Page.javascriptDialogOpening") { dialogos.push(`${m.params.type}: ${m.params.message}`); void send("Page.handleJavaScriptDialog", { accept: true }).catch(() => {}); }
  });
  const dialogos = [];
  const ev = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(`${rotulo}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
    return r.result.value;
  };
  const texto = () => ev("document.body?document.body.innerText.slice(0,600):''").catch(() => "(sem página)");
  const esperar = async (expression, ms = 30000) => {
    const inicio = Date.now();
    while (Date.now() - inicio < ms) { try { if (await ev(`!!(${expression})`)) return; } catch { /* navegando */ } await delay(100); }
    throw Error(`${rotulo}: esperei ${expression}\nna tela: ${await texto()}\njanelas: ${dialogos.join(" | ")}\nconsole: ${consoleLinhas.slice(-8).join(" | ")}`);
  };
  const ir = async (url) => { await send("Page.navigate", { url }); await esperar("document.readyState==='complete'&&document.body&&document.body.innerText.trim().length>0", 60000); };
  const recarregar = async () => { await send("Page.reload", { ignoreCache: false }); await esperar("document.readyState==='complete'&&document.body&&document.body.innerText.trim().length>0", 60000); };
  const botao = (textoBotao, raiz = "document") => `[...${raiz}.querySelectorAll('button,a')].find(b=>b.textContent.trim().startsWith(${js(textoBotao)})&&!b.disabled)`;
  const clicar = async (expression, descricao = expression) => {
    const ok = await ev(`(()=>{const t=${expression};if(!t)return false;t.scrollIntoView({block:'center'});t.click();return true})()`);
    if (!ok) throw Error(`${rotulo}: não achei para clicar: ${descricao}\nna tela: ${await texto()}`);
  };
  const clicarBotao = async (textoBotao, raiz) => { await esperar(botao(textoBotao, raiz)); await clicar(botao(textoBotao, raiz), textoBotao); };
  /** Troca o valor de um campo controlado pelo React (input, textarea ou select). */
  const preencher = async (seletorOuExpressao, valor) => {
    const alvo = seletorOuExpressao.startsWith("document") || seletorOuExpressao.startsWith("[") ? seletorOuExpressao : `document.querySelector(${js(seletorOuExpressao)})`;
    const ok = await ev(`(()=>{const el=${alvo};if(!el)return false;const proto=el instanceof HTMLSelectElement?HTMLSelectElement.prototype:el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${js(String(valor))});el.dispatchEvent(new Event(el instanceof HTMLSelectElement?'change':'input',{bubbles:true}));return true})()`);
    if (!ok) throw Error(`${rotulo}: não achei o campo: ${seletorOuExpressao}\nna tela: ${await texto()}`);
  };
  const lido = (chave) => ev(`JSON.parse(localStorage.getItem(${js(chave)})||'null')`);
  const pin = async (digitos = "0000") => {
    await esperar("document.querySelector('.keypad')!==null", 60000);
    for (const d of digitos) { await clicar(`[...document.querySelectorAll('.keypad button')].find(b=>b.textContent.trim()===${js(d)})`, `tecla ${d}`); await delay(60); }
  };
  /** Foco na aba (como o usuário clicando nela): traz para a frente e dispara focus/visibilitychange. */
  const focar = async () => {
    await send("Page.bringToFront");
    await ev("window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));true");
  };
  const fechar = async () => { try { await send("Page.close"); } catch { /* já fechada */ } try { socket.close(); } catch { /* já fechado */ } };
  return { rotulo, dialogos, send, ev, texto, esperar, ir, recarregar, botao, clicar, clicarBotao, preencher, lido, pin, focar, fechar, consoleLinhas };
}

/**
 * Um navegador (perfil próprio = localStorage próprio). `scriptSessao` semeia a sessão falsa da equipe na 1ª aba.
 * Devolve { abaInicial, novaAba(url), fechar }.
 */
export async function abrirNavegador({ rotulo, scriptSessao, gravacoes = true, limparMedidas = false }) {
  const b = await connectBrowser(`terra-${rotulo}-`);
  const porta = Number((await readFile(join(b.profileDir, "DevToolsActivePort"), "utf8")).split("\n")[0]);
  // conta as gravações do localStorage por chave em cada aba (para medir eco entre abas e regravações por foco)
  const instrumento = gravacoes ? `(()=>{if(window.__gravacoesLigadas)return;window.__gravacoesLigadas=true;const set=Storage.prototype.setItem;window.__gravacoes={};window.__linhaGravacoes=[];Storage.prototype.setItem=function(k,v){if(this===window.localStorage){window.__gravacoes[k]=(window.__gravacoes[k]||0)+1;window.__linhaGravacoes.push([Date.now(),k]);if(window.__linhaGravacoes.length>5000)window.__linhaGravacoes.shift();}return set.call(this,k,v)};})()` : "";
  const preparar = async (a) => {
    await a.send("Page.enable"); await a.send("Runtime.enable");
    if (SCRIPT_DATA_SIMULADA) await a.send("Page.addScriptToEvaluateOnNewDocument", { source: SCRIPT_DATA_SIMULADA });
    if (instrumento) await a.send("Page.addScriptToEvaluateOnNewDocument", { source: instrumento });
    // só para reproduzir o eco antigo no modo de desenvolvimento: o React de desenvolvimento guarda uma medição de
    // desempenho por renderização e, com o eco, a aba estourava a memória antes de o aluno concluir
    if (limparMedidas) await a.send("Page.addScriptToEvaluateOnNewDocument", { source: "setInterval(()=>{performance.clearMeasures();performance.clearMarks();},200)" });
    return a;
  };
  const listar = async () => (await fetch(`http://127.0.0.1:${porta}/json`)).json();
  const primeira = (await listar()).find((t) => t.type === "page");
  const abaInicial = await preparar(await conectarPagina(primeira.webSocketDebuggerUrl, `${rotulo}#1`));
  if (scriptSessao) await abaInicial.send("Page.addScriptToEvaluateOnNewDocument", { source: scriptSessao });
  let contador = 1;
  /** Abre uma aba nova no MESMO navegador (como o link «Abrir perfil», que abre em aba nova). */
  async function novaAba(url) {
    const { targetId } = await abaInicial.send("Target.createTarget", { url: "about:blank" });
    let alvo;
    for (let i = 0; i < 100 && !alvo; i += 1) { alvo = (await listar()).find((t) => t.id === targetId); if (!alvo) await delay(100); }
    assert.ok(alvo, "a aba nova abriu");
    const a = await preparar(await conectarPagina(alvo.webSocketDebuggerUrl, `${rotulo}#${++contador}`));
    if (url) await a.ir(url);
    return a;
  }
  return { abaInicial, novaAba, fechar: () => b.close(), perfil: b.profileDir };
}
