// E4 (M-20270101-01): com a página rolada até o fim, o botão fixo «Registrar erro» não cobre o «⋯» do último treino
// (Treinos > Biblioteca) nem o «Salvar» de Exercícios. Cliques com o MOUSE de verdade (DevTools), na posição do alvo:
// se algo cobre, quem recebe o clique é o que está por cima. Modo local, dados de demonstração. Espera CONDIÇÕES.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { test } from "node:test";
import { connectBrowser, startViteApp } from "./helpers/browser.mjs";

const CAPTURAS = process.env.TERRA_CAPTURAS, FASE = process.env.TERRA_CAPTURA_FASE || "depois";
const treino = (n) => ({ id: `workout-e4-${n}`, name: `Treino E4 ${String(n).padStart(2, "0")}`, tier: "escudeiro", blocks: [{ id: `b-${n}`, name: "Bloco 1", rounds: 3, exercises: [{ id: "ex-e4-1", name: "Exercício E4 01", repetitions: "8", prescriptionMode: "exact" }] }] });
const exercicio = (n) => ({ id: `ex-e4-${n}`, name: `Exercício E4 ${String(n).padStart(2, "0")}`, measureType: "repetitions", laterality: "bilateral" });
const SEMENTE = `(()=>{if(localStorage.getItem('e4'))return;localStorage.setItem('terra-alunos',JSON.stringify([{id:'practitioner-e4',name:'Ana Demonstração',role:'practitioner',className:'Forjador',classId:'forjador',level:1,xpBalance:0,xpTotal:0,initials:'AD',color:'ember',pin:'0000',active:true,quarantined:false,avatarVariant:'a'}]));localStorage.setItem('terra-perfil-administrador-v1',JSON.stringify({version:1,avatarId:'master-rr',pin:'4826'}));localStorage.setItem('terra-biblioteca-treinos',${JSON.stringify(JSON.stringify([1, 2, 3, 4, 5, 6].map(treino)))});localStorage.setItem('terra-exercicios-catalogo',${JSON.stringify(JSON.stringify([1, 2, 3].map(exercicio)))});sessionStorage.setItem('terra-sessao-acesso-v1',JSON.stringify({role:'guild-master',profileId:'guild-master'}));})()`;

test("com a página no fim, «Registrar erro» não cobre o «⋯» do último treino nem o «Salvar» de Exercícios; no celular não há rolagem lateral", { timeout: 300_000 }, async () => {
  const app = await startViteApp(), b = await connectBrowser("terra-e4-");
  const falhas = [];
  try {
    await b.send("Page.addScriptToEvaluateOnNewDocument", { source: SEMENTE });
    const tamanho = (width, height) => b.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    const abrir = async (caminho, pronto) => { await b.navigate(new URL(caminho, app.url).href); await b.waitFor(pronto, 120000); };
    const noFim = () => b.evaluate("(async()=>{await document.fonts.ready;window.scrollTo(0,document.documentElement.scrollHeight);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return true})()");
    const capturar = async (nome) => { if (!CAPTURAS) return; const { data } = await b.send("Page.captureScreenshot", { format: "png" }); await mkdir(CAPTURAS, { recursive: true }); await writeFile(`${CAPTURAS}/e4-${FASE}-${nome}.png`, Buffer.from(data, "base64")); };
    const centro = (alvo) => b.evaluate(`(()=>{const r=${alvo}.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
    const mouse = async ({ x, y }) => { for (const type of ["mousePressed", "mouseReleased"]) await b.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); };
    // pontos do alvo (cantos e meio, 2 px para dentro) que pertencem a ele e estão dentro da janela
    const inteiro = (alvo) => b.evaluate(`(()=>{const e=${alvo},r=e.getBoundingClientRect(),m=r.height/2;return [[r.left+m,r.top+2],[r.right-m,r.top+2],[r.left+m,r.bottom-2],[r.right-m,r.bottom-2],[r.left+2,r.top+m],[r.right-2,r.top+m],[r.left+r.width/2,r.top+m]].every(([x,y])=>e.contains(document.elementFromPoint(x,y)))})()`);
    const lateral = () => b.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth");

    const ULTIMO = "[...document.querySelectorAll('.workout-library-grid article')].at(-1)";
    const SALVAR = "document.querySelector('form.admin-form button[type=submit]')";
    const biblioteca = async () => { await abrir("treinador/treinos?perfil=administrador", "document.querySelector('.gr-subtabs')!==null"); await b.evaluate("[...document.querySelectorAll('.gr-subtabs button')].find(x=>x.textContent.trim().startsWith('Biblioteca')).click()"); await b.waitFor("document.querySelectorAll('.workout-library-grid article').length===6"); };
    for (const [nome, w, h] of [["1366x768", 1366, 768], ["390x844", 390, 844]]) {
      await tamanho(w, h);
      await biblioteca(); await noFim(); await capturar(`treinos-${nome}`);
      if (!(await inteiro(`${ULTIMO}.querySelector('summary')`))) falhas.push(`${nome}: «⋯» do último treino coberto`);
      await mouse(await centro(`${ULTIMO}.querySelector('summary')`));
      const abriu = await b.waitFor(`${ULTIMO}.querySelector('details').open`, 3000).then(() => true, () => false);
      if (!abriu) falhas.push(`${nome}: o mouse não abre o «⋯» do último treino`);
      if (await lateral() > 0) falhas.push(`${nome}: Treinos com rolagem lateral de ${await lateral()} px`);
      await abrir("treinador/exercicios?perfil=administrador", `${SALVAR}!==null`); await noFim(); await capturar(`exercicios-${nome}`);
      // no celular o cadastro pode não estar no fim da página: a pessoa rola até ele
      if (w < 821) await b.evaluate(`${SALVAR}.scrollIntoView({block:'center'});true`);
      if (!(await inteiro(SALVAR))) falhas.push(`${nome}: «Salvar» de Exercícios coberto`);
      if (await lateral() > 0) falhas.push(`${nome}: Exercícios com rolagem lateral de ${await lateral()} px`);
    }
    // tela curta do aluno (sem prescrição): o espaço do fim não cria rolagem onde não havia
    await tamanho(1366, 768); await abrir("aluno/practitioner-e4", "document.querySelector('.keypad')!==null");
    for (let i = 0; i < 4; i += 1) await b.evaluate("[...document.querySelectorAll('.keypad button')].find(x=>x.textContent.trim()==='0').click()");
    await b.waitFor("document.querySelector('.profile-tabs')!==null", 60000); await b.evaluate("document.querySelector('.profile-tabs button[data-tab=training]').click()");
    const sobra = await b.evaluate("document.documentElement.scrollHeight-innerHeight"); if (sobra > 0) falhas.push(`tela curta do aluno com ${sobra} px de rolagem vertical`);
    // telas que já reservavam o próprio espaço (aluno no celular) ou já enchiam a janela (criador de treino): a altura é a mesma sem o espaço novo
    const aMais = () => b.evaluate("(()=>{const s=document.querySelector('.app-shell'),h=()=>document.documentElement.scrollHeight,c=h();s.style.setProperty('--fim-da-pagina','0px');const d=c-h();s.style.removeProperty('--fim-da-pagina');return d})()");
    await tamanho(390, 844); const noAluno = await aMais(); if (noAluno) falhas.push(`aluno no celular com ${noAluno} px a mais`);
    await tamanho(1366, 2400); await abrir("treinador/treinos/novo?perfil=administrador", "document.querySelector('.workout-creator-page .grimoire-form')!==null");
    const noCriador = await aMais(); if (noCriador) falhas.push(`criador de treino com ${noCriador} px a mais`);
    assert.deepEqual(falhas, []);
  } finally { await b.close(); await app.stop(); }
});
