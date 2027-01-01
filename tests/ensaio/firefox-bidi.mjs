// Firefox SEM o Playwright, pelo WebDriver BiDi (o protocolo padrão que o próprio Firefox traz): usado só na prova das
// listas (<select>), porque o clique do Playwright não abre a lista no Firefox nem numa página vazia.
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
const js = (v) => JSON.stringify(v), espera = (ms) => new Promise((r) => setTimeout(r, ms));
export async function firefoxBidi({ headless = true } = {}) {
  const pw = await import("playwright-core"), exe = pw.firefox.executablePath();
  const porta = await new Promise((r) => { const s = createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
  const perfil = await mkdtemp(join(tmpdir(), "terra-bidi-"));
  await writeFile(join(perfil, "user.js"), 'user_pref("browser.shell.checkDefaultBrowser",false);user_pref("datareporting.policy.dataSubmissionEnabled",false);user_pref("browser.aboutwelcome.enabled",false);user_pref("app.update.enabled",false);user_pref("intl.accept_languages","pt-BR");');
  const proc = spawn(exe, ["-no-remote", "-profile", perfil, `--remote-debugging-port=${porta}`, "--width=1366", "--height=900", ...(headless ? ["-headless"] : []), "about:blank"], { stdio: "ignore" });
  let ws;
  for (let i = 0; i < 150 && !ws; i += 1) { await espera(200); const t = new WebSocket(`ws://127.0.0.1:${porta}/session`); ws = await new Promise((r) => { t.onopen = () => r(t); t.onerror = () => r(null); }); }
  if (!ws) throw Error("o Firefox não abriu o BiDi");
  let n = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data), p = pend.get(m.id); if (!p) return; pend.delete(m.id); if (m.type === "error") p[1](Error(`${m.error}: ${m.message}`)); else p[0](m.result); };
  const send = (method, params = {}) => new Promise((ok, falha) => { const id = ++n; pend.set(id, [ok, falha]); ws.send(js({ id, method, params })); });
  const sessao = await send("session.new", { capabilities: { alwaysMatch: { unhandledPromptBehavior: { default: "accept" } } } });
  const context = (await send("browsingContext.getTree")).contexts[0].context;
  const ev = async (expr) => { const r = await send("script.evaluate", { expression: `JSON.stringify((${expr})??null)`, target: { context }, awaitPromise: true, userActivation: true }); if (r.type === "exception") throw Error(r.exceptionDetails.text); return JSON.parse(r.result.value ?? "null"); };
  const esperar = async (expr, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(`!!(${expr})`)) return; } catch { /* navegando */ } await espera(80); } throw Error(`esperei ${expr}\nna tela: ${await ev("document.body.innerText.slice(0,400)").catch(() => "?")}`); };
  /** Clique do MOUSE no centro do elemento (mover, apertar, soltar), depois de conferir que nada o cobre. */
  const clicar = async (expr) => {
    await esperar(expr);
    const c = await ev(`(()=>{const e=${expr};e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2),t=document.elementFromPoint(x,y);return {x,y,livre:t===e||e.contains(t)||!!t?.closest('label')?.contains(e),cobre:t?.outerHTML.slice(0,120)}})()`);
    if (!c.livre) throw Error(`algo cobre ${expr}: ${c.cobre}`);
    await send("input.performActions", { context, actions: [{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions: [{ type: "pointerMove", x: c.x, y: c.y }, { type: "pointerDown", button: 0 }, { type: "pause", duration: 40 }, { type: "pointerUp", button: 0 }] }] });
    return c;
  };
  const tecla = (k) => send("input.performActions", { context, actions: [{ type: "key", id: "kb", actions: [{ type: "keyDown", value: k }, { type: "keyUp", value: k }] }] });
  const ir = async (url) => { await send("browsingContext.navigate", { context, url, wait: "complete" }); };
  const preencher = async (expr, v) => { await esperar(expr); await ev(`(()=>{const e=${expr};Object.getOwnPropertyDescriptor(e instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${js(v)});e.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); };
  const capturar = async (arq) => writeFile(arq, Buffer.from((await send("browsingContext.captureScreenshot", { context })).data, "base64"));
  return { versao: sessao.capabilities.browserVersion, send, ev, esperar, clicar, tecla, ir, preencher, capturar, async fechar() { await send("browser.close").catch(() => {}); await espera(800); proc.kill(); await rm(perfil, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 }).catch(() => {}); } };
}
export const SETA_BAIXO = "\uE015", SETA_CIMA = "\uE013", ENTER = "\uE007", ESC = "\uE00C";
