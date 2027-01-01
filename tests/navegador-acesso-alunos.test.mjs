// Acesso, PIN e permissões no navegador de verdade (Chrome sem janela + servidor local).
// Substitui testes que só procuravam trechos no código: aqui cada regra é EXECUTADA.
//   F1 — Hall e praticante sozinho (PIN, o que ele vê, carga gravada uma vez só)
//   F2 — Modo Mestre assistido no perfil do praticante (PIN do Mestre, exclusão em 2 etapas, troca de perfil, saída)
//   F3 — Conselheiro: só o que é dele (abas, praticantes, sem sessão no acesso assistido)
//   F4 — Mestre: gestão de praticantes e professores, Acompanhamento somente leitura, exportação, demonstração
//   F5 — Consulta do calendário do Mestre (URL copiada negada, mensagem forjada negada, aba filha somente leitura)
// Cada fluxo usa IDs e nomes únicos da rodada (o histórico local do Worker guarda registros entre rodadas).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { connectBrowser, connectChildPage, delay, startViteApp } from "./helpers/browser.mjs";
import { iniciarNuvemFalsa } from "./helpers/nuvem-falsa-servidor.mjs";
import { historicoRow } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";

let appUrl = process.env.TERRA_E2E_URL;
let stopApp = async () => {};
before(async () => { if (!appUrl) { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; } });
after(async () => { await stopApp(); });

const RUN = `${process.pid.toString(36)}${Date.now().toString(36)}`;
const ids = (tag) => ({ ana: `pa-${tag}-${RUN}`, bia: `pb-${tag}-${RUN}`, cons: `counselor-${tag}-${RUN}`, anaNome: `Ana ${tag}${RUN}`, biaNome: `Bia ${tag}${RUN}`, consNome: `Conselheira ${tag}${RUN}` });

// Semeia o navegador uma única vez por aba (a marca fica no sessionStorage, que sobrevive ao recarregar).
// h2 (hoje, 10h) é sempre o registro mais recente da Ana; no dia 1 do mês, h1 (dia 1, 08h) é do MESMO dia e a hora decide.
function semente(p, { session = null } = {}) {
  return `(()=>{if(sessionStorage.getItem('__semeado'))return;sessionStorage.setItem('__semeado','1');localStorage.clear();
const pad=n=>String(n).padStart(2,'0');const now=new Date();const ym=now.getFullYear()+'-'+pad(now.getMonth()+1);const d1=ym+'-01',dt=ym+'-'+pad(now.getDate());
const base={role:'practitioner',className:'Forjador',classId:'forjador',level:1,xpBalance:0,xpTotal:0,color:'ember',pin:'0000',birthDate:'1990-01-01',active:true,quarantined:false,avatarGender:'female',isTestData:false};
const ana={...base,id:${JSON.stringify(p.ana)},name:${JSON.stringify(p.anaNome)},initials:'AT'},bia={...base,id:${JSON.stringify(p.bia)},name:${JSON.stringify(p.biaNome)},initials:'BT'};
const workout={id:'workout-e2e',name:'Treino E2E',tier:'escudeiro',blocks:[{id:'block-e2e',name:'Bloco E2E',rounds:1,exercises:[{id:'ex-e2e',name:'Agachamento E2E',repetitions:'8',prescriptionMode:'exact'}]}]};
const rec=(id,p,date,h)=>({id,studentId:p.id,studentName:p.name,date,completedAt:date+'T'+h+':00:00.000Z',workoutId:workout.id,workoutName:workout.name,workoutTier:'escudeiro',letter:'A',sequence:'A',cycleNumber:1,prescriptionAssignedAt:d1,blocks:[{id:'block-e2e',name:'Bloco E2E',rounds:1,exercises:[]}],xpGranted:900});
const hist={[ana.name]:[rec('h1-'+ana.id,ana,d1,'08'),rec('h2-'+ana.id,ana,dt,'10')],[bia.name]:[rec('h3-'+bia.id,bia,d1,'09')]};
const plan=(entries,total)=>({totalCycles:total,workoutIds:[workout.id],completed:entries.map(e=>({workout:'A',workoutId:workout.id,workoutName:workout.name,date:e.date})),assignedAt:d1,updatedAt:d1});
localStorage.setItem('terra-alunos',JSON.stringify([ana,bia]));
const extra=n=>({...workout,id:'workout-e2e-'+n,name:'Treino E2E '+n,blocks:[{...workout.blocks[0],id:'block-e2e-'+n}]});
localStorage.setItem('terra-biblioteca-treinos',JSON.stringify([workout,extra(2),extra(3)]));
localStorage.setItem('terra-historico-treinos',JSON.stringify(hist));
localStorage.setItem('terra-planos-ciclo',JSON.stringify({[ana.name]:plan(hist[ana.name],12),[bia.name]:plan(hist[bia.name],1)}));
localStorage.setItem('terra-treinadores-v1',JSON.stringify([{id:${JSON.stringify(p.cons)},name:${JSON.stringify(p.consNome)},role:'counselor',presentation:'Conselheira',pin:'0000',active:true,quarantined:false,practitionerIds:[ana.id]}]));
for(const key of ['terra-demo-atividades-v44','terra-pin-padrao-v1','terra-demo-ciclos-v44','terra-demo-alunos-v44'])localStorage.setItem(key,'1');
${session ? `sessionStorage.setItem('terra-sessao-acesso-v1',${JSON.stringify(JSON.stringify(session))});` : ""}})()`;
}

// Espião: registra (no sessionStorage, para sobreviver a um recarregar) aberturas de aba, gravações no
// localStorage, arquivos gerados e chamadas de rede. Com trocarAbertura, window.open/close/confirm não fazem nada.
function espiao({ trocarAbertura = true } = {}) {
  return `(()=>{const si=Storage.prototype.setItem;const L=(...a)=>{const l=JSON.parse(sessionStorage.getItem('__log')||'[]');l.push(a.map(String));si.call(sessionStorage,'__log',JSON.stringify(l))};
window.__log=()=>JSON.parse(sessionStorage.getItem('__log')||'[]');window.__zerar=()=>sessionStorage.removeItem('__log');
window.__type=(el,v)=>{Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};
${trocarAbertura ? "window.open=u=>{L('open',u);return null};window.close=()=>L('close');" : ""}window.confirm=m=>{L('confirm',m);return true};
Storage.prototype.setItem=function(k,v){if(this===localStorage)L('set',k);return si.call(this,k,v)};
const co=URL.createObjectURL;URL.createObjectURL=function(b){L('blob');return co.call(URL,b)};
const f=window.fetch;window.fetch=function(i,o){L('fetch',typeof i==='string'?i:i.url,(o&&o.method)||'GET');return f.apply(this,arguments)};
const xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){L('xhr',m,u);return xo.apply(this,arguments)};})()`;
}

async function novoNavegador(p, opcoes = {}) {
  const b = await connectBrowser("terra-acesso-");
  // com a nuvem falsa, os dados vêm dela (a sessão da equipe é semeada); sem ela, do próprio navegador
  await b.send("Page.addScriptToEvaluateOnNewDocument", { source: opcoes.scriptSessao ?? semente(p, opcoes) });
  await b.send("Page.addScriptToEvaluateOnNewDocument", { source: espiao(opcoes) });
  return b;
}

// O servidor local às vezes devolve 500 ("Network connection lost" do Worker local): tenta de novo antes de desistir.
async function abrir(b, caminho, pronto, ms = 60000) {
  const url = new URL(caminho.replace(/^\//, ""), appUrl).href;
  let erro;
  for (let tentativa = 0; tentativa < 3; tentativa += 1) {
    try {
      await b.navigate(url);
      await b.waitFor(`(${pronto}) || /Network connection lost|Internal Server Error/i.test(document.body?.innerText||'')`, ms);
      if (await b.evaluate(pronto)) return;
      erro = new Error("servidor local respondeu erro");
    } catch (error) { erro = error; }
  }
  throw new Error(`${erro.message}\nem ${await b.evaluate("location.href")}: ${await b.evaluate("document.body?.innerText.slice(0,300)")}`);
}
const js = (valor) => JSON.stringify(valor);
async function clicar(b, seletor, texto, { exato = false } = {}) {
  const ok = await b.evaluate(`(()=>{const t=${js(texto)};const x=[...document.querySelectorAll(${js(seletor)})].find(e=>${exato ? "e.textContent.trim()===t" : "e.textContent.includes(t)"});if(!x)return false;x.click();return true})()`);
  assert.equal(ok, true, `não achei ${seletor} com "${texto}"`);
}
async function teclado(b, pin) { for (const digito of pin) { await clicar(b, ".keypad button", digito, { exato: true }); await delay(80); } }
async function digitarCampos(b, grupo, pin) { for (let i = 0; i < 4; i += 1) { await b.evaluate(`window.__type(document.querySelectorAll(${js(grupo + " input")})[${i}],${js(pin[i])})`); await delay(60); } }
const ls = (b, chave) => b.evaluate(`JSON.parse(localStorage.getItem(${js(chave)})||'null')`);
const temSeletor = (b, seletor) => b.evaluate(`document.querySelector(${js(seletor)})!==null`);
const abas = (b) => b.evaluate("[...document.querySelectorAll('.admin-tabs button')].map(x=>x.textContent.trim().replace(/\\s*\\d+$/,''))");

test("F1 — Hall abre o praticante pelo ID; sozinho ele não edita prescrição nem apaga histórico; carga grava uma vez", { timeout: 240000 }, async () => {
  const p = ids("f1");
  const b = await novoNavegador(p);
  try {
    await abrir(b, "/", "document.querySelector('.select-screen .student-card')!==null", 120000);
    const cartao = await b.evaluate(`(()=>{const c=[...document.querySelectorAll('.student-card')].find(x=>x.textContent.includes('Ana'));return c&&{tag:c.tagName,aninhados:c.querySelectorAll('button,a').length,alvo:c.target,rel:c.rel,caminho:new URL(c.href).pathname}})()`);
    assert.deepEqual(cartao, { tag: "A", aninhados: 0, alvo: "_blank", rel: "noopener", caminho: `/aluno/${p.ana}` }, "E1: cartão do Hall é um link inteiro para ABA NOVA, pelo ID, sem botão dentro");
    // Escolha de perfil: novo título e sem o ranking "Dias treinados em [mês]" (a lista de perfis continua).
    assert.equal(await b.evaluate("document.querySelector('.select-screen h1').textContent.trim()"), "Quem vai treinar hoje?", "título da escolha de perfil");
    assert.equal(await b.evaluate("document.querySelector('.loot-ranking')!==null||document.querySelector('.ranking-list')!==null||document.body.innerText.includes('Dias treinados')||document.body.innerText.includes('zera todo dia 1')"), false, "o ranking do mês não aparece na escolha de perfil");
    // E1: o clique (gesto do usuário) abre o perfil numa aba nova; o portal fica onde estava, sem window.open.
    // O cartão mostra só o primeiro nome (ou o apelido): acha pelo endereço, como acima.
    const clique = await b.send("Runtime.evaluate", { expression: `document.querySelector('.student-card[href="/aluno/${p.ana}"]').click()`, userGesture: true });
    assert.equal(clique.exceptionDetails, undefined, "achou e clicou o cartão da Ana");
    const filha = await connectChildPage(b, (url) => new URL(url).pathname === `/aluno/${p.ana}`);
    try {
      await filha.waitFor("document.querySelector('.pin-screen .keypad')!==null", 60000);
      assert.equal(await filha.evaluate("sessionStorage.getItem('terra-sessao-acesso-v1')"), null, "a aba nova não herda a sessão do portal (noopener)");
      assert.equal(await filha.evaluate("window.opener"), null, "a aba nova não controla o portal");
      // sair na aba nova não derruba o portal
      await filha.evaluate("[...document.querySelectorAll('.topbar .admin-link')].find(x=>x.textContent.includes('Encerrar sessão'))?.click()");
      await delay(300);
    } finally { await filha.send("Page.close").catch(() => {}); await filha.close(); }
    assert.equal(await b.evaluate("location.pathname"), "/", "o portal continua na escolha de perfil");
    assert.equal(await temSeletor(b, ".select-screen .student-card"), true);
    assert.deepEqual((await b.evaluate("window.__log()")).filter((x) => x[0] === "open"), [], "sem window.open: é um link comum");

    await abrir(b, `/aluno/${p.ana}`, "document.querySelector('.pin-screen .keypad')!==null");
    assert.deepEqual(await b.evaluate("[...document.querySelectorAll('.pin-fields')].map(g=>g.getAttribute('aria-label')+':'+[...g.querySelectorAll('input')].map(i=>i.type).join(','))"),
      ["PIN do perfil:password,password,password,password", "PIN do administrador:password,password,password,password"], "PIN mascarado nos dois campos");
    await teclado(b, "1111");
    await b.waitFor("document.querySelector('.pin-error')!==null");
    assert.match(await b.evaluate("document.querySelector('.pin-error').textContent"), /PIN incorreto/);
    assert.equal(await temSeletor(b, ".profile-tabs"), false, "PIN errado não abre o perfil");
    await teclado(b, "0000");
    await b.waitFor("document.querySelector('.profile-tabs')!==null");
    assert.equal(await temSeletor(b, ".assisted-master-banner"), false);
    assert.equal(await b.evaluate("document.body.innerText.includes('`n')"), false, "sem resíduo literal na tela");

    await b.evaluate("document.querySelector('.profile-tabs button[data-tab=history]').click()");
    await b.waitFor("document.querySelectorAll('.history-session-card').length===2 && document.body.innerText.includes('Este registro é somente leitura.')");
    assert.equal(await b.evaluate("document.querySelectorAll('.history-delete-button').length"), 0, "praticante sozinho não exclui registro");

    await b.evaluate("document.querySelector('.profile-tabs button[data-tab=training]').click()");
    await b.waitFor("document.querySelector('.block-exercise-row')!==null");
    assert.equal(await b.evaluate("document.querySelectorAll('.exercise-edit-button').length"), 0, "praticante sozinho não vê 'Editar exercício'");

    await clicar(b, ".block-exercise-row button", "Registrar carga");
    await b.waitFor("document.querySelector('.load-input input')!==null");
    await b.evaluate("window.__type(document.querySelector('.load-input input'),'-1')");
    await delay(150);
    assert.equal(await b.evaluate("document.querySelector('.load-input button[type=submit]').disabled"), true, "carga inválida não envia");
    await b.evaluate("window.__type(document.querySelector('.load-input input'),'80')");
    await delay(150);
    assert.equal(await b.evaluate("document.querySelector('.load-input button[type=submit]').disabled"), false);
    await b.evaluate("window.__zerar()");
    await b.evaluate("(()=>{const f=document.querySelector('.load-input');f.requestSubmit();f.requestSubmit();})()");
    await delay(600);
    const cargas = Object.values((await ls(b, "terra-exercicios-cargas"))?.[p.ana] || {}).flat();
    assert.deepEqual(cargas.map((item) => item.load), ["80 kg"], "envio duplo grava uma carga só");
    const gravacoesCarga = (await b.evaluate("window.__log()")).filter(([tipo, chave]) => tipo === "set" && chave === "terra-exercicios-cargas");
    assert.equal(gravacoesCarga.length, 1, "o segundo envio no mesmo instante é barrado (uma gravação, não duas)");
  } finally { await b.close(); }
});

// F2 roda com a NUVEM ligada (falsa, local), como no site publicado (M-20261231-02, item 2): a exclusão de registro não passa pela rota
// antiga /api/workout-history (Worker/D1), que o GitHub Pages não tem. O servidor é trocado por outro com as variáveis da nuvem
// (dois ao mesmo tempo, na mesma pasta, não sobem) e volta ao de sempre no fim.
async function comNuvemFalsa(p, fn) {
  const guardado = new Map(), fingido = (m) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), clear: () => m.clear() });
  new Function("localStorage", "sessionStorage", semente(p))(fingido(guardado), fingido(new Map()));
  const docs = Object.fromEntries([...guardado].filter(([k]) => k !== "terra-historico-treinos").map(([k, v]) => [k, JSON.parse(v)]));
  const history = Object.entries(JSON.parse(guardado.get("terra-historico-treinos"))).flatMap(([nome, lista]) => lista.map((entry) => historicoRow(nome, entry, docs["terra-alunos"])));
  const nuvem = await iniciarNuvemFalsa({ docs, history });
  await stopApp();
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
    let app; try { app = await startViteApp(); } finally { delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; }
    appUrl = app.url; stopApp = app.stop;
    await fn(nuvem);
  } finally { await stopApp(); await nuvem.parar(); const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; }
}

test("F2 — modo Mestre assistido: PIN do Mestre, prescrição protegida, exclusão em duas etapas, troca de perfil e saída", { timeout: 360000 }, async () => {
  const p = ids("f2");
  await comNuvemFalsa(p, async (nuvem) => {
  const b = await novoNavegador(p, { scriptSessao: nuvem.scriptSessao });
  try {
    await abrir(b, `/aluno/${p.ana}`, "document.querySelector('.assisted-master-entry input')!==null", 120000);
    assert.equal(await b.evaluate("document.querySelector('.assisted-master-entry .keypad')"), null);
    await digitarCampos(b, ".assisted-master-entry", "1234");
    await b.waitFor("document.querySelector('.assisted-master-banner')!==null||document.querySelector('.assisted-master-entry')?.innerText.includes('Não foi possível autorizar o acesso.')");
    assert.equal(await temSeletor(b, ".assisted-master-banner"), false, "PIN errado do Mestre não autoriza o modo assistido");
    assert.doesNotMatch(await b.evaluate("document.body.innerText"), /parte do PIN|dígito correto/i, "erro genérico");
    assert.equal(await temSeletor(b, ".profile-tabs"), false);
    const sessao = await b.evaluate("Object.fromEntries(Object.entries(sessionStorage).filter(([k])=>!k.startsWith('__')))");
    // C3: a contagem de erros fica no localStorage (vale em todas as abas), na chave técnica terra-tentativas-pin-v1
    assert.deepEqual(Object.keys(sessao), [], "nada da tentativa fica na sessão da aba");
    const tentativas = await b.evaluate("localStorage.getItem('terra-tentativas-pin-v1')");
    assert.deepEqual(JSON.parse(tentativas), { administrador: { erros: 1, bloqueadoAte: 0 } });
    assert.doesNotMatch(tentativas, /1234/, "PIN tentado não é guardado");

    await digitarCampos(b, ".assisted-master-entry", "0000"); // o 4º número envia sozinho
    await b.waitFor("document.querySelector('.assisted-master-banner')!==null");
    assert.match(await b.evaluate("document.querySelector('.assisted-master-banner').innerText"), new RegExp(`Modo administrador no perfil de ${p.anaNome}`));
    assert.equal(await temSeletor(b, ".admin-tabs"), false, "praticante assistido não ganha painel administrativo");

    // Editar exercício: só no modo Mestre, e pede o PIN do Mestre; PIN errado e cancelar não mudam nada.
    await b.evaluate("document.querySelector('.profile-tabs button[data-tab=training]').click()");
    await b.waitFor("document.querySelector('.exercise-edit-button')!==null");
    const prescricao = "JSON.stringify(['terra-planos-ciclo','terra-exercicios-substituicoes','terra-biblioteca-treinos'].map(k=>localStorage.getItem(k)))";
    const antes = await b.evaluate(prescricao);
    await b.evaluate("document.querySelector('.exercise-edit-button').click()");
    await b.waitFor("document.querySelector('[role=dialog]')?.innerText.includes('ALTERAÇÃO DE PRESCRIÇÃO')");
    await clicar(b, "[role=dialog] button", "Continuar com o administrador");
    await b.waitFor("document.querySelector('[role=dialog]')?.innerText.includes('Digite o PIN do administrador')");
    await b.evaluate("window.__type(document.querySelector('[role=dialog] input'),'1111')");
    await clicar(b, "[role=dialog] button", "Autorizar edição");
    await delay(500);
    assert.equal(await b.evaluate("document.querySelector('[role=dialog]')?.innerText.includes('Digite o PIN do administrador')"), true, "PIN errado não libera a edição");
    await clicar(b, "[role=dialog] button", "Voltar");
    await delay(200);
    await b.evaluate("(()=>{const d=document.querySelector('[role=dialog]');const x=d&&[...d.querySelectorAll('button')].find(e=>/Cancelar|×|Fechar/.test(e.textContent+(e.getAttribute('aria-label')||'')));x?.click()})()");
    await delay(300);
    assert.equal(await b.evaluate(prescricao), antes, "prescrição intacta");

    // Exclusão de registro: duas etapas e a palavra "excluir".
    await b.evaluate("document.querySelector('.profile-tabs button[data-tab=history]').click()");
    await b.waitFor("document.querySelector('.history-delete-button')!==null"); // só o cartão aberto mostra o rodapé
    const historico = async () => ((await ls(b, "terra-historico-treinos"))?.[p.ana] || []).map((item) => item.id).sort();
    assert.deepEqual(await historico(), [`h1-${p.ana}`, `h2-${p.ana}`]);
    await b.evaluate("document.querySelectorAll('.history-delete-button')[0].click()"); // o mais recente: h2
    await clicar(b, "button", "Continuar", { exato: true });
    await b.waitFor("document.querySelector('.confirmation-word input')!==null");
    await b.evaluate("window.__type(document.querySelector('.confirmation-word input'),'errado')");
    await delay(150);
    assert.equal(await b.evaluate("document.querySelector('.history-delete-confirm').disabled"), true);
    await b.evaluate("document.querySelector('.history-delete-confirm').click()");
    await delay(500);
    assert.deepEqual(await historico(), [`h1-${p.ana}`, `h2-${p.ana}`], "'errado' não apaga");
    await b.evaluate("window.__type(document.querySelector('.confirmation-word input'),'excluir')");
    await delay(150);
    await b.evaluate("(()=>{const x=document.querySelector('.history-delete-confirm');x.click();x.click();})()"); // duplo clique rápido
    await b.waitFor("document.querySelector('.history-notice')?.textContent.includes('Registro excluído')", 20000);
    assert.deepEqual(await historico(), [`h1-${p.ana}`], "só o registro escolhido sai");
    assert.equal(await b.evaluate("document.querySelectorAll('.history-session-card').length"), 1);
    await b.waitFor("!(JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}').pending||[]).length&&!(JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}').exclusoesHistorico||[]).length", 30000);
    assert.deepEqual(nuvem.apagadas().map((x) => x.id), [`h2-${p.ana}`], "a nuvem marcou como apagado só o registro escolhido");
    assert.equal(nuvem.estado.eventos.filter((e) => e.tipo === "apagar-historico" && e.ids.includes(`h2-${p.ana}`)).length, 1, "duplo clique apaga o registro na nuvem uma vez");
    assert.deepEqual((await b.evaluate("window.__log()")).filter((x) => x[0] === "fetch" && x[1].includes("/api/workout-history")), [], "com a nuvem ligada, a rota antiga não é chamada");

    // Troca de perfil com o modo ativo: volta ao PIN do outro perfil.
    await b.evaluate(`history.pushState({},'',${js(`/?perfil=${p.bia}`)});dispatchEvent(new PopStateEvent('popstate'))`);
    await b.waitFor("document.querySelector('.pin-screen')!==null");
    assert.equal(await b.evaluate("document.querySelector('.pin-screen h1').textContent"), p.biaNome);
    assert.equal(await temSeletor(b, ".profile-tabs"), false, "troca de perfil não leva o modo Mestre junto");
    assert.equal(await temSeletor(b, ".assisted-master-banner"), false);

    // Recarregar: nada da autorização sobrevive.
    await abrir(b, `/aluno/${p.ana}`, "document.querySelector('.pin-screen')!==null");
    assert.equal(await temSeletor(b, ".profile-tabs"), false, "URL recarregada volta ao PIN");

    // Treino concluído no modo Mestre não ganha autoria.
    await digitarCampos(b, ".assisted-master-entry", "0000");
    await b.waitFor("document.querySelector('.assisted-master-banner')!==null");
    await b.evaluate("document.querySelector('.profile-tabs button[data-tab=training]').click()");
    await b.waitFor("document.querySelector('.block-complete-button')!==null");
    await b.evaluate("document.querySelector('.block-complete-button').click()");
    await clicar(b, "button", "Finalizar treino");
    await b.waitFor("document.querySelector('.workout-completion-confirmation')!==null");
    await b.evaluate("document.querySelector('.workout-completion-confirmation button.primary').click()");
    await b.waitFor("document.querySelector('.complete-screen')!==null", 30000);
    const registros = (await ls(b, "terra-historico-treinos"))[p.ana];
    assert.equal(registros.length, 2);
    for (const registro of registros) for (const chave of ["performedBy", "completedBy", "authorId", "masterId"]) assert.equal(Object.hasOwn(registro, chave), false, chave);
    assert.doesNotMatch(await b.evaluate("document.body.innerText"), /Realizado pelo (Mestre|administrador)/i);

    // Sair do modo Mestre.
    await clicar(b, ".assisted-master-banner button", "Sair do modo administrador");
    await delay(300);
    assert.equal(await temSeletor(b, ".assisted-master-banner"), false, "sair limpa o modo");
    await delay(500);
    assert.equal(await b.evaluate("location.pathname"), "/", "sair volta à escolha de perfil na mesma aba");

    // O perfil é desativado no meio do modo Mestre (ex.: a mudança chega de outro computador): a autorização
    // deixa de valer e a tela volta ao PIN, sem mostrar o perfil.
    await abrir(b, `/aluno/${p.ana}`, "document.querySelector('.assisted-master-entry input')!==null");
    await digitarCampos(b, ".assisted-master-entry", "0000");
    await b.waitFor("document.querySelector('.assisted-master-banner')!==null");
    await b.evaluate(`(()=>{const k='terra-alunos';const l=JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(l.map(x=>x.id===${js(p.ana)}?{...x,active:false}:x)));document.querySelector('.profile-tabs button[data-tab=training]').click()})()`);
    await b.waitFor("document.querySelector('.profile-tabs')===null||document.querySelector('.pin-screen')!==null", 5000).catch(() => {});
    assert.equal(await temSeletor(b, ".profile-tabs"), false, "perfil desativado não continua aberto no modo Mestre");
    assert.equal(await temSeletor(b, ".assisted-master-banner"), false);
  } finally { await b.close(); }
  });
});

// C4 (regra do Ricardo, 16/12/2026): o professor também tem a aba Acompanhamento, só com os alunos dele.
test("F3 — Conselheiro vê Acompanhamento e Treinos, só com os próprios praticantes; acesso assistido no Conselheiro não grava sessão", { timeout: 240000 }, async () => {
  const p = ids("f3");
  const b = await novoNavegador(p);
  try {
    await abrir(b, "/treinador/treinos?perfil=administrador", "document.querySelector('.pin-screen')!==null", 120000);
    assert.equal(await temSeletor(b, ".admin-tabs"), false, "painel não monta sem PIN");

    await abrir(b, `/entrar/treinador/${p.cons}`, "document.querySelector('.pin-screen .keypad')!==null");
    await teclado(b, "0000");
    await b.waitFor("document.querySelector('.admin-tabs')!==null", 60000);
    assert.deepEqual(await abas(b), ["Acompanhamento", "Treinos"]);
    assert.deepEqual(JSON.parse(await b.evaluate("sessionStorage.getItem('terra-sessao-acesso-v1')")), { role: "counselor", profileId: p.cons });
    assert.equal(await b.evaluate("document.body.innerText.includes('Novo aluno')"), false);
    await clicar(b, ".trainer-page button", "Prescrever");
    await delay(600);
    const opcoes = await b.evaluate("[...document.querySelectorAll('.trainer-page select option')].map(o=>o.textContent)");
    assert.ok(opcoes.includes(p.anaNome), "vê a praticante vinculada");
    assert.equal(await b.evaluate(`document.body.innerText.includes(${js(p.biaNome)})`), false, "não vê (nem no aviso de ciclos concluídos) quem não é dele");

    await abrir(b, `/treinador/acompanhamento?perfil=${p.cons}`, "document.querySelector('.admin-tabs')!==null");
    assert.match(await b.evaluate("document.querySelector('.admin-tabs [aria-current=page]')?.textContent"), /Acompanhamento/);
    await b.waitFor(`document.body.innerText.includes(${js(p.anaNome)})`, 30000);
    assert.equal(await b.evaluate(`document.body.innerText.includes(${js(p.biaNome)})`), false, "o Acompanhamento do professor mostra só os alunos dele");

    // Mestre entra pelo PIN do Conselheiro: mesmas abas do Conselheiro e nenhuma sessão gravada.
    await b.evaluate("sessionStorage.removeItem('terra-sessao-acesso-v1')");
    await abrir(b, `/entrar/treinador/${p.cons}`, "document.querySelector('.assisted-master-entry input')!==null");
    await digitarCampos(b, ".assisted-master-entry", "0000");
    await b.waitFor("document.querySelector('.admin-tabs')!==null", 60000);
    assert.deepEqual(await abas(b), ["Acompanhamento", "Treinos"]);
    assert.equal(await b.evaluate("sessionStorage.getItem('terra-sessao-acesso-v1')"), null, "acesso assistido não grava sessão");
  } finally { await b.close(); }
});

test("F4 — Mestre: 8 abas, Acompanhamento e exportação sem gravar nem rede, PIN e cadastro protegidos, transferência de professor e backup antes da demonstração", { timeout: 300000 }, async () => {
  const p = ids("f4");
  const b = await novoNavegador(p, { session: { role: "guild-master", profileId: "guild-master" } });
  try {
    await abrir(b, "/treinador?perfil=administrador", "document.querySelector('.admin-tabs')!==null && document.body.innerText.includes('Precisam de atenção')", 120000);
    assert.deepEqual(await abas(b), ["Acompanhamento", "Treinos", "Exercícios", "Conquistas", "Avatares", "Alunos", "Treinadores", "Segurança dos dados"]);

    // Acompanhamento: buscar, abrir e exportar não gravam nada nem usam rede.
    await delay(1500);
    await b.evaluate("window.__zerar()");
    await b.evaluate(`window.__type(document.querySelector('.trainer-page input[type=search]'),${js(p.anaNome)})`);
    await delay(300);
    await clicar(b, ".trainer-page button", p.anaNome);
    await b.waitFor("[...document.querySelectorAll('.trainer-page button')].some(x=>x.textContent.includes('Baixar imagem'))");
    await clicar(b, ".trainer-page button", "Baixar imagem");
    await b.waitFor("document.querySelector('.annual-export-status')?.textContent.includes('Imagem PNG baixada')", 20000);
    const log = await b.evaluate("window.__log()");
    assert.deepEqual(log.filter((x) => x[0] !== "blob"), [], "Acompanhamento e exportação: nenhuma gravação nem chamada de rede");
    assert.ok(log.some((x) => x[0] === "blob"), "a imagem é gerada no próprio navegador");

    // Praticantes: PIN oculto; troca de PIN protegida.
    await abrir(b, "/treinador/alunos?perfil=administrador", "document.querySelector('.practitioner-detail-row')!==null");
    const linha = `[...document.querySelectorAll('.practitioner-detail-row')].find(r=>r.innerText.includes(${js(p.anaNome)}))`;
    assert.equal(await b.evaluate(`${linha}.querySelector('.pin-readout b')?.textContent ?? ${linha}.innerText.match(/PIN\\s*(\\S+)/)?.[1]`), "••••", "PIN aparece oculto");
    const pins = async () => Object.fromEntries((await ls(b, "terra-alunos")).filter((x) => [p.ana, p.bia].includes(x.id)).map((x) => [x.id, x.pin]));
    const abrirPin = async () => { await b.evaluate(`[...${linha}.querySelectorAll('button')].find(x=>x.textContent.trim()==='Editar PIN').click()`); await b.waitFor("document.querySelector('#pin-edit-new')!==null"); };
    const preencherPin = async (novo, confirmacao) => { await b.evaluate(`window.__type(document.querySelector('#pin-edit-new'),${js(novo)})`); await b.evaluate(`window.__type(document.querySelector('#pin-edit-confirmation'),${js(confirmacao)})`); await delay(100); };
    await abrirPin();
    await preencherPin("0042", "0043");
    await clicar(b, ".practitioner-pin-modal button", "Confirmar", { exato: true });
    await delay(300);
    assert.deepEqual(await pins(), { [p.ana]: "0000", [p.bia]: "0000" }, "confirmação diferente não grava");
    await clicar(b, ".practitioner-pin-modal button", "Cancelar", { exato: true });
    await delay(200);
    await abrirPin();
    await preencherPin("0042", "0042");
    await clicar(b, ".practitioner-pin-modal button", "Cancelar", { exato: true });
    await delay(300);
    assert.deepEqual(await pins(), { [p.ana]: "0000", [p.bia]: "0000" }, "cancelar não grava");
    await abrirPin();
    await preencherPin("0042", "0042");
    await clicar(b, ".practitioner-pin-modal button", "Confirmar", { exato: true });
    await delay(400);
    assert.deepEqual(await pins(), { [p.ana]: "0042", [p.bia]: "0000" }, "só o PIN escolhido muda");

    // Novo praticante: salvar duas vezes no mesmo instante cria um perfil só.
    const total = async () => (await ls(b, "terra-alunos")).length;
    const antes = await total();
    await clicar(b, "button", "Novo aluno");
    await b.waitFor("document.querySelector('.practitioner-form')!==null");
    const campo = (rotulo) => `[...document.querySelectorAll('.practitioner-form label')].find(l=>l.innerText.startsWith(${js(rotulo)})).querySelector('input,select')`;
    await b.evaluate(`window.__type(${campo("Nome completo")},${js(`Caio ${RUN}`)})`);
    await delay(200);
    await b.evaluate("(()=>{const f=document.querySelector('.practitioner-form');f.requestSubmit();f.requestSubmit();})()");
    await delay(800);
    assert.equal(await total(), antes + 1, "um perfil novo, não dois");
    assert.equal((await ls(b, "terra-alunos")).filter((x) => x.name === `Caio ${RUN}`).length, 1);

    // Professores: vincular quem já é de outro pede confirmação e transfere, sem duplicar.
    await abrir(b, "/treinador/treinadores?perfil=administrador", "[...document.querySelectorAll('button')].some(x=>x.textContent.includes('Novo treinador'))");
    await clicar(b, "button", "Novo treinador");
    await delay(300);
    await b.evaluate(`window.__type(document.querySelector('.trainer-page form input'),${js(`Prof ${RUN}`)})`);
    await clicar(b, ".trainer-page button[aria-pressed]", p.anaNome);
    await delay(200);
    await b.evaluate("window.__zerar()");
    await clicar(b, ".trainer-page form button[type=submit]", "Cadastrar treinador");
    await delay(600);
    assert.ok((await b.evaluate("window.__log()")).some((x) => x[0] === "confirm" && /transferencia exclusiva/i.test(x[1])), "pede confirmação da transferência");
    const professores = await ls(b, "terra-treinadores-v1");
    assert.deepEqual(professores.find((x) => x.id === p.cons).practitionerIds, [], "o professor antigo perde a praticante");
    assert.deepEqual(professores.find((x) => x.name === `Prof ${RUN}`).practitionerIds, [p.ana]);
    assert.equal(professores.filter((x) => x.practitionerIds.includes(p.ana)).length, 1, "um vínculo só");

    // Demonstração (só no servidor local): o backup é baixado ANTES de o aluno demonstrativo ser gravado.
    await abrir(b, "/treinador/seguranca-dados?perfil=administrador", "document.querySelector('.demo-practitioner-control')!==null", 90000);
    await b.evaluate("document.querySelector('.demo-practitioner-control').open=true");
    const senhas = await b.evaluate("[...document.querySelectorAll('.demo-practitioner-control input[type=password]')].length");
    assert.equal(senhas, 2);
    await b.evaluate("[...document.querySelectorAll('.demo-practitioner-control input[type=password]')].forEach(i=>window.__type(i,'senha-de-teste-123'))");
    await delay(200);
    await b.evaluate("window.__zerar()");
    await b.evaluate("[...document.querySelectorAll('.demo-practitioner-control button')].find(x=>/Instalar/i.test(x.textContent)).click()");
    await b.waitFor("window.__log().some(x=>x[0]==='set'&&x[1]==='terra-alunos')", 60000).catch(async (erro) => { throw new Error(`${erro.message}: ${await b.evaluate("document.querySelector('.demo-practitioner-control')?.innerText")}`); });
    const ordem = (await b.evaluate("window.__log()")).filter((x) => x[0] === "blob" || (x[0] === "set" && x[1] === "terra-alunos")).map((x) => x[0]);
    assert.equal(ordem[0], "blob", `backup antes de gravar: ${ordem.join(",")}`);
    await b.waitFor("document.readyState==='complete' && JSON.parse(localStorage.getItem('terra-alunos')||'[]').some(x=>x.id==='practitioner-demo-172d')", 60000);
    assert.ok((await ls(b, "terra-alunos")).some((x) => x.id === p.ana), "a demonstração não apaga praticante real");
  } finally { await b.close(); }
});

test("F5 — consulta do calendário: abre na aba filha só com a permissão do opener, somente leitura; URL copiada e mensagem forjada são negadas", { timeout: 240000 }, async () => {
  const p = ids("f5");
  const sessao = { role: "guild-master", profileId: "guild-master" };
  const abrirCalendario = async (b) => {
    await abrir(b, "/treinador?perfil=administrador", "document.querySelector('.admin-tabs')!==null && [...document.querySelectorAll('.trainer-page button')].some(x=>x.textContent.trim()==='Calendário')", 120000);
    await clicar(b, ".trainer-page button", "Calendário", { exato: true });
    const hoje = await b.evaluate("(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})()");
    await b.waitFor(`document.querySelector('.master-days button[aria-label^=${js(hoje)}]')!==null`);
    await b.evaluate(`document.querySelector('.master-days button[aria-label^=${js(hoje)}]').click()`);
    await delay(300);
  };
  const linhaAna = `[...document.querySelectorAll('.master-calendar button')].filter(x=>x.closest('article')?.innerText.includes(${js(p.anaNome)}))`;

  // 1) Caminho negativo (window.open trocado pelo espião): a URL não leva PIN e, aberta direto, é negada.
  const b = await novoNavegador(p, { session: sessao });
  try {
    await abrirCalendario(b);
    await b.evaluate(`${linhaAna}.find(x=>x.textContent.trim()==='Perfil').click()`);
    await delay(300);
    const aberta = (await b.evaluate("window.__log()")).filter((x) => x[0] === "open").map((x) => x[1]);
    assert.equal(aberta.length, 1);
    const consulta = new URL(aberta[0], appUrl);
    assert.equal(consulta.pathname, `/treinador/alunos/${p.ana}/consulta`, "abre a CONSULTA, não a rota de PIN do aluno");
    assert.ok(consulta.searchParams.get("chave"));
    assert.doesNotMatch(aberta[0], /pin/i, "a URL não leva PIN");
    // D4: o espião devolve null, como um navegador que bloqueia pop-up: a tela avisa
    await b.waitFor("document.querySelector('.aviso-consulta-bloqueada')?.textContent.includes('Permita janelas pop-up para abrir a consulta')", 10000);

    await abrir(b, consulta.pathname + consulta.search, "document.body.innerText.includes('Abra novamente pelo Calendário de treinos concluídos')");
    for (const seletor of [".admin-tabs", ".profile-tabs", ".master-readonly-consultation"]) assert.equal(await temSeletor(b, seletor), false, seletor);
    await b.evaluate(`window.postMessage({type:'terra:consulta-administrador-permissao',nonce:${js(consulta.searchParams.get("chave"))},profileId:${js(p.ana)},recordId:null},location.origin)`);
    await delay(800);
    assert.equal(await temSeletor(b, ".master-readonly-consultation"), false, "mensagem da própria aba (sem opener) não concede");
    assert.ok(await b.evaluate("document.body.innerText.includes('Abra novamente pelo Calendário de treinos concluídos')"));
  } finally { await b.close(); }

  // 2) Caminho positivo: a aba filha de verdade recebe a permissão do opener e só mostra, sem ações.
  const c = await novoNavegador(p, { session: sessao, trocarAbertura: false });
  try {
    await abrirCalendario(c);
    for (const [botao, pronto] of [["Perfil", ".master-readonly-profile"], ["Registro", ".master-frozen-record"]]) {
      await c.send("Runtime.evaluate", { expression: `${linhaAna}.find(x=>x.textContent.trim()===${js(botao)}).click()`, userGesture: true }); // gesto do usuário: sem ele o Chrome bloqueia a aba nova
      const filha = await connectChildPage(c, (url) => url.includes("/consulta?chave=") && (botao === "Registro" ? url.includes("registro=") : !url.includes("registro=")));
      try {
        await filha.waitFor(`document.querySelector(${js(pronto)})!==null`, 60000);
        const tela = await filha.evaluate(`(()=>{const s=document.querySelector('.master-readonly-consultation');return{texto:s.innerText,botoes:[...document.querySelectorAll('button')].map(x=>x.textContent.trim()),campos:document.querySelectorAll('input,textarea,[contenteditable=true]').length,painel:!!document.querySelector('.admin-tabs'),perfil:!!document.querySelector('.profile-tabs'),sessao:sessionStorage.getItem('terra-sessao-acesso-v1')}})()`);
        assert.match(tela.texto, /SOMENTE LEITURA/);
        assert.deepEqual(tela.botoes.filter((x) => /Editar|Excluir|Iniciar treino|Concluir|Salvar|Prescrever|Remover/i.test(x)), [], `sem ações em ${botao}`);
        assert.equal(tela.campos, 0, `sem campos editáveis em ${botao}`);
        assert.equal(tela.painel, false);
        assert.equal(tela.perfil, false);
        assert.equal(JSON.parse(tela.sessao).role, "guild-master", "continua Mestre, sem sessão de praticante");
      } finally { await filha.send("Page.close").catch(() => {}); await filha.close(); }
    }
  } finally { await c.close(); }
});
