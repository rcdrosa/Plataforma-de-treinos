// Ajudantes dos testes de navegador (servidor de desenvolvimento + Chrome headless pelo DevTools).
// Usado por tests/navegador-celebracao-treino.test.mjs e tests/navegador-zoom-avatar.test.mjs.
//
// Robustez para a suíte completa no Windows:
//   - o Vite tem até 2 minutos para responder (na suíte cheia a primeira compilação demora);
//   - o Chrome é fechado de verdade antes de apagar o perfil temporário (espera o processo sair);
//   - o perfil é apagado com novas tentativas (EBUSY: arquivo ainda preso por um processo filho do Chrome);
//   - se mesmo assim não der, o perfil fica na pasta temporária do sistema e o teste NÃO falha por isso.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer as createTcpServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCRIPT_DATA_SIMULADA } from "./data-simulada.mjs";

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const chromePath = process.env.TERRA_CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createTcpServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const chosen = server.address().port; server.close(() => resolve(chosen)); });
  });
}

/** Espera o processo terminar (ou o tempo acabar). */
function waitForExit(child, ms) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), ms);
    child.once("exit", () => { clearTimeout(timer); resolve(true); });
  });
}

/** Encerra o processo e espera ele sair; no Windows usa taskkill /T para levar junto os processos filhos. */
export async function stopProcess(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill();
  if (await waitForExit(child, 5000)) return;
  if (process.platform === "win32" && child.pid) {
    await new Promise((resolve) => spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" }).once("exit", resolve).once("error", resolve));
  } else child.kill("SIGKILL");
  await waitForExit(child, 5000);
}

/** Apaga a pasta temporária tentando de novo (até 5 vezes, com ~500 ms entre elas). */
export async function removeTempDir(dir) {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try { await rm(dir, { recursive: true, force: true }); return true; }
    catch (error) {
      if (!["EBUSY", "EPERM", "ENOTEMPTY"].includes(error?.code)) throw error;
      await delay(500);
    }
  }
  console.warn(`[teste] pasta temporária do Chrome ficou para trás (arquivo preso): ${dir}`);
  return false;
}

/**
 * Aquece o Vite: pede a página e percorre os módulos que ela importa (como o navegador faria), para que a
 * primeira compilação — lenta na suíte cheia — aconteça ANTES de o teste abrir o Chrome e começar a contar tempo.
 */
export async function warmUpVite(url, { budgetMs = 120_000, maxModules = 1500 } = {}) {
  const origin = new URL(url).origin;
  const deadline = Date.now() + budgetMs;
  const seen = new Set();
  const queue = [];
  const enqueue = (spec, from) => {
    if (!spec || /^(data:|blob:|https?:\/\/(?!127\.0\.0\.1))/.test(spec)) return;
    let target;
    try { target = new URL(spec, from); } catch { return; }
    if (target.origin !== origin || seen.has(target.href) || seen.size >= maxModules) return;
    seen.add(target.href);
    queue.push(target.href);
  };
  const html = await (await fetch(url)).text();
  for (const [, src] of html.matchAll(/<script[^>]+src="([^"]+)"/g)) enqueue(src, url);
  for (const [, body] of html.matchAll(/<script type="module"[^>]*>([\s\S]*?)<\/script>/g)) for (const [, spec] of body.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) enqueue(spec, url);
  while (queue.length && Date.now() < deadline) {
    const batch = queue.splice(0, 8);
    await Promise.all(batch.map(async (href) => {
      try {
        const response = await fetch(href);
        if (!/javascript|typescript/.test(response.headers.get("content-type") || "")) return;
        const code = await response.text();
        for (const [, spec] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g)) enqueue(spec, href);
      } catch { /* aquecimento é só ajuda: erro aqui não importa */ }
    }));
  }
}

/** Sobe o Vite (servidor de desenvolvimento) numa porta livre e aquece a compilação. Devolve { url, stop }. */
export async function startViteApp({ readyTimeoutMs = 120_000 } = {}) {
  const port = await freePort();
  const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore" });
  const url = `http://127.0.0.1:${port}/`;
  const stop = () => stopProcess(server);
  const deadline = Date.now() + readyTimeoutMs;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw Error("Vite exited before ready");
    let ready = false;
    try { ready = (await fetch(url)).ok; } catch { /* ainda subindo */ }
    if (ready) { await warmUpVite(url); return { url, stop }; }
    await delay(100);
  }
  await stop();
  throw Error("Vite did not start");
}

/**
 * Opções de desenho do Chrome:
 *   - fora do CI (laptop): como sempre, --disable-gpu (no Windows o WebGL vem do desenho por software do próprio
 *     Windows, "Microsoft Basic Render Driver");
 *   - com CI ligada (GitHub Actions, que liga CI=true): no Linux, com --disable-gpu, o Chrome sem tela não tem WebGL
 *     e o dado do Planeta Terrinha cairia no 2D. --enable-unsafe-swiftshader libera o WebGL por software (SwiftShader;
 *     conferido aqui: o renderizador passa a ser "SwiftShader Device"). O --disable-gpu fica: com
 *     --use-gl=angle --use-angle=swiftshader o Chrome passava a compor a tela e o canvas 2D do mapa pelo SwiftShader e
 *     caía de ~47 para ~13 quadros por segundo (os testes do mapa estouravam o tempo); assim fica em ~51;
 *   - TERRA_CHROME_SEM_WEBGL=1: Chrome SEM WebGL (reproduz aqui o Chrome sem tela do GitHub Actions); só para ensaio.
 */
export function opcoesDeDesenho(env = process.env) {
  const ci = Boolean(env.CI) && env.CI !== "false" && env.CI !== "0";
  const opcoes = ci ? ["--disable-gpu", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : ["--disable-gpu"];
  if (env.TERRA_CHROME_SEM_WEBGL === "1") opcoes.push("--disable-3d-apis", "--disable-webgl");
  return opcoes;
}

/** Abre o Chrome headless com um perfil temporário e conecta pelo DevTools. */
export async function connectBrowser(perfilPrefix = "terra-browser-") {
  const perfilDir = await mkdtemp(join(tmpdir(), perfilPrefix));
  const browser = spawn(chromePath, ["--headless=new", ...opcoesDeDesenho(), "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${perfilDir}`, "about:blank"], { stdio: "ignore" });
  let socket;
  const close = async () => {
    try { if (socket?.readyState === WebSocket.OPEN) await Promise.race([send("Browser.close"), delay(1000)]); } catch { /* já fechado */ }
    try { socket?.close(); } catch { /* já fechado */ }
    await stopProcess(browser);
    await removeTempDir(perfilDir);
  };
  let serial = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++serial; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  try {
    let port;
    for (let attempt = 0; attempt < 200; attempt += 1) {
      try { port = Number((await readFile(join(perfilDir, "DevToolsActivePort"), "utf8")).split("\n")[0]); if (port) break; } catch { await delay(100); }
    }
    if (!port) throw Error("Chrome DevTools did not start");
    const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    socket = new WebSocket(targets.find((item) => item.type === "page").webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (!message.id) return;
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(Error(message.error.message)); else entry.resolve(message.result);
    });
    const evaluate = async (expression) => { const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw Error(result.exceptionDetails.text); return result.result.value; };
    const waitFor = async (expression, timeout = 15000) => { const start = Date.now(); while (Date.now() - start < timeout) { if (await evaluate(expression)) return; await delay(100); } throw Error(`Timed out waiting for ${expression}`); };
    const navigate = async (url) => { await send("Page.navigate", { url }); await waitFor("document.readyState==='complete'", 30000); };
    await send("Page.enable");
    await send("Runtime.enable");
    if (SCRIPT_DATA_SIMULADA) await send("Page.addScriptToEvaluateOnNewDocument", { source: SCRIPT_DATA_SIMULADA });
    return { browser, profileDir: perfilDir, socket, send, evaluate, waitFor, navigate, close };
  } catch (error) {
    await close(); // falhou ao conectar: não deixa o Chrome aberto nem a pasta para trás
    throw error;
  }
}

/**
 * Espera abrir uma aba nova (por exemplo, por window.open) cujo endereço satisfaça `match` e conecta a ela
 * pelo DevTools. Devolve { url, send, evaluate, waitFor, close } da aba filha; `close` só desconecta (o Chrome
 * é fechado pelo `close` de connectBrowser). Usado pelo teste da consulta do calendário do Mestre (aba filha
 * que recebe a permissão por postMessage do opener).
 */
export async function connectChildPage(browser, match, { timeout = 30_000 } = {}) {
  const port = Number((await readFile(join(browser.profileDir, "DevToolsActivePort"), "utf8")).split("\n")[0]);
  const deadline = Date.now() + timeout;
  let target;
  while (!target && Date.now() < deadline) {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    target = list.find((item) => item.type === "page" && match(item.url));
    if (!target) await delay(100);
  }
  if (!target) throw Error("child page did not open");
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let serial = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const entry = message.id && pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.error) entry.reject(Error(message.error.message)); else entry.resolve(message.result);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++serial; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw Error(result.exceptionDetails.text); return result.result.value; };
  const waitFor = async (expression, ms = 15000) => { const start = Date.now(); while (Date.now() - start < ms) { if (await evaluate(expression)) return; await delay(100); } throw Error(`Timed out waiting for ${expression}`); };
  const close = async () => { try { socket.close(); } catch { /* já fechado */ } };
  return { url: target.url, send, evaluate, waitFor, close };
}
