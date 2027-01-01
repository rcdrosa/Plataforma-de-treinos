// M-20261231-02, item 2 (F2 + G38): existe UM caminho do site publicado que ainda chama a rota antiga /api/workout-history (que o GitHub
// Pages não tem): a nuvem demora, a pessoa usa «Abrir com os dados deste computador» e, antes de a sincronização ligar (até ~15 s),
// exclui um registro. Aqui esse caminho é andado de verdade: o registro NÃO se perde (a tela diz que não excluiu) e, assim que a
// sincronização liga, a mesma exclusão funciona e chega à nuvem. Por isso as chamadas continuam no código (ver o relatório).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { iniciarNuvemFalsa } from "./helpers/nuvem-falsa-servidor.mjs";

const ID = "pa-lenta", js = JSON.stringify, hoje = new Date().toISOString().slice(0, 10);
const aluna = { id: ID, name: "Ana Demonstração", initials: "AD", role: "practitioner", className: "Aprendiz", classId: "aprendiz", level: 1, xpBalance: 0, xpTotal: 0, color: "ember", pin: "2468", active: true, quarantined: false, isTestData: false };
const treino = { id: "workout-lenta", name: "Treino Demo", tier: "escudeiro", blocks: [{ id: "b1", name: "Bloco", rounds: 1, exercises: [] }] };
const registro = { id: "h1-lenta", studentId: ID, studentName: aluna.name, date: hoje, completedAt: `${hoje}T10:00:00.000Z`, workoutId: treino.id, workoutName: treino.name, workoutTier: "escudeiro", letter: "A", sequence: "A", cycleNumber: 1, prescriptionAssignedAt: hoje, blocks: treino.blocks, xpGranted: 900 };
const DOCS = { "terra-alunos": [aluna], "terra-biblioteca-treinos": [treino], "terra-registro-frequencia": { [ID]: [hoje] }, "terra-planos-ciclo": { [ID]: { totalCycles: 4, workoutIds: [treino.id], completed: [{ workout: "A", workoutId: treino.id, workoutName: treino.name, date: hoje }], assignedAt: hoje, updatedAt: hoje } } };
let nuvem, app, navegador;
before(async () => {
  nuvem = await iniciarNuvemFalsa({ docs: DOCS });
  process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
  const { startViteApp } = await import("./helpers/browser.mjs"), { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");
  app = await startViteApp(); navegador = await abrirNavegador({ rotulo: "nuvem-lenta" });
}, { timeout: 180000 });
after(async () => { await navegador?.fechar().catch(() => {}); await app?.stop(); await nuvem?.parar(); });

test("nuvem lenta, «Abrir com os dados deste computador» e excluir: nada se perde; com a sincronização ligada, a exclusão chega à nuvem", { timeout: 240000 }, async () => {
  const a = navegador.abaInicial;
  // a nuvem fica sem responder até o teste soltar; a rota antiga responde 404, como no GitHub Pages
  await a.send("Page.addScriptToEvaluateOnNewDocument", { source: `${nuvem.scriptSessao};(()=>{if(!sessionStorage.getItem('__dados')){sessionStorage.setItem('__dados','1');for(const [k,v] of Object.entries(${js({ ...DOCS, "terra-historico-treinos": { [ID]: [registro] } })}))localStorage.setItem(k,JSON.stringify(v));}
window.__antigas=[];const f=window.fetch;const solto=new Promise(r=>{window.__soltar=r});window.fetch=async function(i,o){const u=String(typeof i==='string'?i:i.url||i);if(u.includes('/api/workout-history')){window.__antigas.push((o?.method||'GET'));return new Response('{}',{status:404})}if(u.includes('/rest/v1/'))await solto;return f.apply(this,arguments)};})()` });
  await a.ir(`${app.url}aluno/${ID}`);
  await a.esperar("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Abrir com os dados deste computador')", 60000);
  await a.clicarBotao("Abrir com os dados deste computador");
  await a.esperar("document.querySelector('.assisted-master-entry input')!==null", 30000);
  await a.ev("document.querySelector('.assisted-master-entry input').focus();true");
  const entrarComoAdministrador = async () => { for (let i = 0; i < 4; i += 1) await a.preencher(`document.querySelectorAll('.assisted-master-entry input')[${i}]`, "0000"[i]); await a.esperar("document.querySelector('.assisted-master-banner')!==null", 30000); };
  await entrarComoAdministrador();
  const abrirRegistros = async () => { await a.esperar("document.querySelector('.profile-tabs button[data-tab=history]')!==null", 30000); await a.ev("document.querySelector('.profile-tabs button[data-tab=history]').click();true"); await a.esperar("document.querySelector('.history-delete-button')!==null"); };
  await abrirRegistros();
  const excluir = async () => { await a.esperar("document.querySelector('.history-delete-button')!==null"); await a.ev("document.querySelector('.history-delete-button').click();true"); await a.clicarBotao("Continuar"); await a.esperar("document.querySelector('.confirmation-word input')!==null"); await a.preencher("document.querySelector('.confirmation-word input')", "excluir"); await a.esperar("!document.querySelector('.history-delete-confirm').disabled"); await a.ev("document.querySelector('.history-delete-confirm').click();true"); };
  await excluir();
  await a.esperar("document.querySelector('.history-notice')?.textContent.trim().length>0");
  const aviso = await a.ev("document.querySelector('.history-notice').textContent"), antigas = await a.ev("window.__antigas");
  assert.match(aviso, /Não foi possível excluir agora\. O registro continua preservado\./);
  assert.ok(antigas.includes("DELETE"), `o caminho existe: a rota antiga foi chamada (${antigas})`);
  assert.equal((await a.lido("terra-historico-treinos"))[ID].length, 1, "o registro continua aqui");
  assert.equal(nuvem.apagadas().length, 0);

  await a.ev("window.__soltar();true"); // a nuvem volta
  await a.esperar(`JSON.parse(localStorage.getItem('terra-nuvem-base-v1')||'{}').history?.[${js(registro.id)}]!==undefined`, 60000);
  // a carga da nuvem devolve a tela à escolha de perfil (primeiro contato deste navegador): entra de novo, já com a nuvem
  await a.send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__soltar?.()" });
  await a.ir(`${app.url}aluno/${ID}`); await a.esperar("document.querySelector('.assisted-master-entry input')!==null", 60000); await entrarComoAdministrador();
  await abrirRegistros(); await a.ev("window.__antigas=[];true"); await excluir();
  await a.esperar("document.querySelector('.history-notice')?.textContent.includes('Registro excluído')", 30000);
  for (let i = 0; i < 300 && !nuvem.apagadas().length; i += 1) await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(nuvem.apagadas().map((x) => x.id), [registro.id], "a nuvem recebeu a exclusão explícita");
  assert.deepEqual(await a.ev("window.__antigas"), [], "com a sincronização ligada, a rota antiga não é chamada");
});
