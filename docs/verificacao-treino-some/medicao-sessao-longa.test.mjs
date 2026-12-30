// M-20261230-01, itens 3 e 3B: sessão longa medida (evidência, fora da suíte; roda por
//   node scripts/local.mjs test:arquivo docs/verificacao-treino-some/medicao-sessao-longa.test.mjs
// com TERRA_MINUTOS (padrão 16) e TERRA_SAIDA_MEDICAO=<arquivo .json dentro de docs/>).
// Modo nuvem com a nuvem falsa COM ESTADO (servidor local), dados de demonstração.
// Fase 1: só a aba do administrador, parada em Treinos › Prescrever, com a atualização de 30 s ligada.
// Depois: o aluno conclui um treino em aba nova e o administrador abre outra aba (3 abas).
// Fase 2: 3 abas, alternando a aba da frente (foco/visibilidade) a cada 20 s.
// A cada minuto, em cada aba: tarefas longas (>50 ms), heap, ouvintes de evento e nós (CDP Performance.getMetrics),
// gravações no localStorage, tamanho de terra-nuvem-fila-v1 e terra-nuvem-base-v1. E na aba do administrador,
// clique REAL de mouse (CDP Input.dispatchMouseEvent) nas listas <select> «Aluno» e «Nível»: tempo até a página
// receber o mousedown, se alguém cancelou o evento (preventDefault), se a lista ganhou o foco e se o nó do <select>
// continua o mesmo 1,5 s depois (se a tela trocar o nó, a lista nativa aberta fecha sozinha).
// Medição, não espera de condição: as pausas aqui SÃO a sessão de uso (o teste não espera nada acontecer por tempo).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { writeFile } from "node:fs/promises";
import { appendFileSync } from "node:fs";

const MINUTOS = Number(process.env.TERRA_MINUTOS || 16);
const SAIDA = process.env.TERRA_SAIDA_MEDICAO;
const PROGRESSO = process.env.TERRA_PROGRESSO;
const marca = (texto) => { if (PROGRESSO) appendFileSync(PROGRESSO, `${new Date().toISOString()} ${texto}\n`); };
const { iniciarNuvemFalsa } = await import("../../tests/helpers/nuvem-falsa-servidor.mjs");
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("../../tests/helpers/browser.mjs");
const { abrirNavegador } = await import("../../tests/helpers/navegador-nuvem-abas.mjs");

let appUrl, pararApp, navegador;
before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => { await navegador?.fechar().catch(() => {}); await pararApp?.(); await nuvem.parar(); });
const url = (caminho) => new URL(caminho.replace(/^\//, ""), appUrl).href;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const PIN_ADMIN = "4826", PIN_ALUNO = "2468";

// tarefas longas da página (PerformanceObserver), instalado antes de cada carga
const OBSERVADOR = "(()=>{if(window.__longas)return;window.__longas={n:0,ms:0,max:0};try{new PerformanceObserver(l=>{for(const e of l.getEntries()){window.__longas.n++;window.__longas.ms+=e.duration;window.__longas.max=Math.max(window.__longas.max,e.duration);}}).observe({type:'longtask',buffered:true});}catch{}})()";
async function preparar(a) { await a.send("Page.addScriptToEvaluateOnNewDocument", { source: OBSERVADOR }); await a.send("Performance.enable"); return a; }

async function entrarAdministrador(a, { primeiraVez }) {
  await a.ir(url("entrar/administrador"));
  await a.pin(primeiraVez ? "0000" : PIN_ADMIN);
  if (primeiraVez) {
    await a.esperar("document.querySelector('#troca-pin-admin-novo')!==null", 60000);
    await a.preencher("#troca-pin-admin-novo", PIN_ADMIN);
    await a.preencher("#troca-pin-admin-confirmacao", PIN_ADMIN);
    await a.clicarBotao("Salvar PIN");
  }
  await a.esperar("document.querySelector('.admin-tabs')!==null", 120000);
}
async function cadastrarExercicio(a, nome) {
  await a.ir(url("treinador/exercicios?perfil=administrador"));
  await a.esperar("document.querySelector('input[placeholder=\"Ex.: Goblet squat\"]')!==null", 60000);
  await a.preencher("input[placeholder=\"Ex.: Goblet squat\"]", nome);
  await a.clicar("document.querySelector('form.admin-form button[type=submit]')", "Salvar exercício");
  await a.esperar(`(JSON.parse(localStorage.getItem('terra-exercicios-catalogo')||'[]')).some(x=>x.name===${JSON.stringify(nome)})`);
}
async function criarTreino(a, nome, exercicio) {
  await a.ir(url("treinador/treinos/novo?perfil=administrador"));
  await a.esperar("document.querySelector('input[placeholder=\"Ex.: Força de Base\"]')!==null", 60000);
  await a.preencher("input[placeholder=\"Ex.: Força de Base\"]", nome);
  if (await a.ev("document.querySelector('.builder-exercise-row')===null")) await a.clicarBotao("+ Adicionar exercício ao bloco");
  await a.preencher("document.querySelector('.builder-exercise-row input[aria-label=\"Exercício\"]')", exercicio);
  await a.esperar("[...document.querySelectorAll('[aria-label=\"Exercícios encontrados\"] button,[aria-label=\"Exercícios encontrados\"] [role=option]')].length>0", 10000).catch(() => {});
  await a.ev(`(()=>{const o=[...document.querySelectorAll('[aria-label="Exercícios encontrados"] button,[aria-label="Exercícios encontrados"] [role=option]')].find(x=>x.textContent.includes(${JSON.stringify(exercicio)}));if(o){o.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));o.click();}return true})()`);
  const quantidade = "[...document.querySelectorAll('.builder-exercise-row label')].find(l=>l.textContent.trim().startsWith('Quantidade'))?.querySelector('input')";
  if (await a.ev(`Boolean(${quantidade})`)) await a.preencher(quantidade, "8");
  await a.clicarBotao("Adicionar à biblioteca");
  await a.esperar(`(JSON.parse(localStorage.getItem('terra-biblioteca-treinos')||'[]')).some(x=>x.name===${JSON.stringify(nome)})`, 30000);
}
async function cadastrarAluno(a, nome) {
  await a.ir(url("treinador/alunos?perfil=administrador"));
  await a.clicarBotao("+ Novo aluno");
  await a.esperar("document.querySelector('#practitioner-form-title')!==null");
  await a.preencher("document.querySelector('.practitioner-form label input')", nome);
  await a.preencher("[...document.querySelectorAll('.practitioner-form label')].find(l=>l.textContent.trim().startsWith('PIN'))?.querySelector('input')", PIN_ALUNO);
  await a.clicarBotao("Salvar aluno");
  await a.esperar(`(JSON.parse(localStorage.getItem('terra-alunos')||'[]')).some(x=>x.name===${JSON.stringify(nome)})`, 30000);
  return (await a.lido("terra-alunos")).find((x) => x.name === nome).id;
}
async function abrirPrescrever(a) {
  await a.ir(url("treinador/treinos?perfil=administrador"));
  await a.esperar("document.querySelector('.gr-subtabs')!==null", 60000);
  await a.clicarBotao("Prescrever", "document.querySelector('.gr-subtabs')");
  await a.esperar("document.querySelector('.prescription-fields select')!==null", 60000);
}
async function prescrever(a, alunoId, treinoNome, ciclos) {
  await abrirPrescrever(a);
  await a.preencher(".prescription-fields select", alunoId);
  await a.clicar(`[...document.querySelectorAll('.workout-picker-grid button[aria-pressed=false]')].find(x=>x.textContent.includes(${JSON.stringify(treinoNome)}))`, "escolher treino");
  await a.preencher(".prescription-fields input[type=number]", ciclos);
  await a.clicar("document.querySelector('.prescription-actions button[type=submit]')", "Prescrever");
  await a.esperar("document.querySelector('.prescription-confirmation-modal')!==null");
  await a.clicar("document.querySelector('.prescription-confirmation-actions button.primary')", "confirmar prescrição");
  await a.esperar("document.querySelector('.prescription-confirmation-modal')===null");
}
async function concluirTreino(s, alunoId) {
  await s.ir(url(`aluno/${alunoId}`));
  await s.pin(PIN_ALUNO);
  await s.esperar("document.querySelector('.profile-tabs')!==null", 60000);
  const antes = ((await s.lido("terra-historico-treinos"))?.[alunoId] || []).length;
  await s.clicar("document.querySelector('.profile-tabs button[data-tab=training]')", "aba Treino");
  await s.esperar("document.querySelector('.block-complete-button')!==null", 60000);
  await s.ev("[...document.querySelectorAll('.block-complete-button[aria-pressed=false]')].forEach(b=>b.click());true");
  await s.clicarBotao("Finalizar treino");
  await s.esperar("document.querySelector('.workout-completion-confirmation')!==null", 30000);
  await s.clicar("document.querySelector('.workout-completion-confirmation button.primary')", "Concluir treino");
  await s.esperar(`((JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}'))[${JSON.stringify(alunoId)}]||[]).length===${antes + 1}`, 30000);
}

/** Uma amostra de uma aba: CDP Performance.getMetrics + contadores da página. */
async function amostra(a) {
  const m = Object.fromEntries((await a.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const p = await a.ev("({longas:{...(window.__longas||{n:0,ms:0,max:0})},gravacoes:Object.values(window.__gravacoes||{}).reduce((s,n)=>s+n,0),porChave:{...(window.__gravacoes||{})},fila:(localStorage.getItem('terra-nuvem-fila-v1')||'').length,base:(localStorage.getItem('terra-nuvem-base-v1')||'').length,pendentes:(JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}').pending||[]).length})");
  return { heapMB: +(m.JSHeapUsedSize / 1e6).toFixed(1), ouvintes: m.JSEventListeners, nos: m.Nodes, tarefaS: +m.TaskDuration.toFixed(2), scriptS: +m.ScriptDuration.toFixed(2), layouts: m.LayoutCount, ...p };
}

/** Clique real de mouse num <select> (o mesmo caminho do clique do Ricardo), e Esc para fechar a lista. */
async function sondaSelect(a, rotulo, seletor) {
  const sel = JSON.stringify(seletor);
  const pos = await a.ev(`(()=>{const s=document.querySelector(${sel});if(!s)return null;s.scrollIntoView({block:'center'});s.__sonda=s.__sonda||String(Math.random());window.__sondaNo=s.__sonda;window.__md=null;s.addEventListener('mousedown',e=>{window.__md={em:performance.now(),cancelado:e.defaultPrevented};setTimeout(()=>{if(window.__md)window.__md.canceladoDepois=e.defaultPrevented;},0);},{once:true});const r=s.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,agora:performance.now(),desabilitado:s.disabled}})()`);
  if (!pos) return { rotulo, existe: false };
  const t0 = Date.now();
  await a.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pos.x, y: pos.y });
  await a.send("Input.dispatchMouseEvent", { type: "mousePressed", x: pos.x, y: pos.y, button: "left", clickCount: 1 });
  const idaMs = Date.now() - t0;
  await a.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pos.x, y: pos.y, button: "left", clickCount: 1 });
  const ateRespostaMs = Date.now() - t0;
  await espera(1500);
  const r = await a.ev(`(()=>{const s=document.querySelector(${sel});return {mousedown:Boolean(window.__md),atrasoPaginaMs:window.__md?Math.round(window.__md.em-${pos.agora}):null,cancelado:Boolean(window.__md&&(window.__md.cancelado||window.__md.canceladoDepois)),focado:document.activeElement===s,mesmoNo:Boolean(s)&&s.__sonda===window.__sondaNo}})()`);
  await a.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await a.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  return { rotulo, existe: true, desabilitado: pos.desabilitado, idaMs, ateRespostaMs, ...r };
}
const CAPTURAS = process.env.TERRA_CAPTURAS; // pasta (dentro de docs/) para guardar capturas de tela
async function capturar(a, nome) { if (!CAPTURAS) return; const { data } = await a.send("Page.captureScreenshot", { format: "png" }); const { writeFile, mkdir } = await import("node:fs/promises"); await mkdir(CAPTURAS, { recursive: true }); await writeFile(`${CAPTURAS}/${nome}.png`, Buffer.from(data, "base64")); }
const SELECTS = [["Aluno", ".prescription-fields select"], ["Nível", ".prescription-picker-controls select"]];

test(`sessão longa (${MINUTOS} min): 1 aba, depois 3 abas`, { timeout: (MINUTOS + 20) * 60_000 }, async () => {
  navegador = await abrirNavegador({ rotulo: "medicao", scriptSessao: nuvem.scriptSessao, limparMedidas: true });
  const adm = await preparar(navegador.abaInicial);
  const abas = [adm];
  const linhas = [];
  const inicio = Date.now();
  async function minuto(fase) {
    const linha = { min: +((Date.now() - inicio) / 60000).toFixed(1), fase, abas: [], selects: [] };
    for (const a of abas) linha.abas.push({ aba: a.rotulo, ...(await amostra(a).catch((e) => ({ erro: String(e.message || e) }))) });
    await adm.send("Page.bringToFront");
    for (const [rot, s] of SELECTS) linha.selects.push(await sondaSelect(adm, rot, s).catch((e) => ({ rotulo: rot, erro: String(e.message || e) })));
    linhas.push(linha);
    marca(JSON.stringify(linha));
  }

  marca("preparo: admin, exercício, treino, 2 alunos, prescrição");
  await entrarAdministrador(adm, { primeiraVez: true });
  await cadastrarExercicio(adm, "Agachamento demonstração");
  await criarTreino(adm, "Treino para testar", "Agachamento demonstração");
  const joy = await cadastrarAluno(adm, "Joy Demonstração");
  await cadastrarAluno(adm, "Bia Demonstração");
  await prescrever(adm, joy, "Treino para testar", 6);
  await abrirPrescrever(adm);
  if (CAPTURAS) await adm.ev("document.querySelector('.prescription-fields select').scrollIntoView({block:'start'})");
  await capturar(adm, "item3-prescrever-listas");

  const meio = Math.ceil(MINUTOS / 2);
  const fim1 = Date.now() + meio * 60_000;
  await minuto("1 aba");
  while (Date.now() < fim1) { await espera(60_000); await minuto("1 aba"); }

  marca("aluno conclui em aba nova; admin abre outra aba");
  const aluno = await preparar(await navegador.novaAba());
  abas.push(aluno);
  await concluirTreino(aluno, joy);
  const adm2 = await preparar(await navegador.novaAba());
  abas.push(adm2);
  await entrarAdministrador(adm2, { primeiraVez: false });
  await cadastrarAluno(adm2, "Caio Demonstração");
  await abrirPrescrever(adm);

  const fim2 = Date.now() + (MINUTOS - meio) * 60_000;
  let vez = 0, proximoMinuto = Date.now() + 60_000;
  await minuto("3 abas");
  while (Date.now() < fim2) {
    await espera(20_000);
    const frente = abas[vez++ % abas.length];
    await frente.focar();
    if (Date.now() >= proximoMinuto) { proximoMinuto += 60_000; await minuto("3 abas"); }
  }
  await minuto("3 abas (fim)");

  const resumo = { minutos: MINUTOS, eventosNuvem: nuvem.estado.eventos.length, pedidosNuvem: nuvem.estado.pedidos, apagadas: nuvem.apagadas().length, linhas };
  if (SAIDA) await writeFile(SAIDA, JSON.stringify(resumo, null, 2));
  assert.ok(linhas.length >= MINUTOS, "uma amostra por minuto");
});
