// Treinos no navegador de verdade (Chrome sem janela, servidor local): o que antes era conferido lendo o
// código da tela agora é conferido clicando. Cada fluxo semeia o próprio localStorage, entra pelo PIN ou
// pela sessão do administrador e confere o que ficou GRAVADO.
//   F1 observação do aluno · F2 escolha do treino e carga confirmada · F3 conclusão parcial
//   F4 prescrição (Mestre e Conselheiro) · F5 Biblioteca (duplicar, editar, falha) · F6 remoção de aluno
// Falha de gravação: o script de semente embrulha Storage.prototype.setItem; com
// sessionStorage["__falhar"] = <chave>, gravar essa chave lança erro (o app grava pelo appStorage, que usa o
// localStorage de verdade). window.__sinais guarda cada aviso de sincronização gravado (um por prescrição feita).
import assert from "node:assert/strict";
import test from "node:test";
import { connectBrowser, delay, startViteApp } from "./helpers/browser.mjs";
import { prescricaoTreinoSignature } from "../src/funcionalidades/treinos/selecao-treino-livre.mjs";

let appUrl = process.env.TERRA_E2E_URL;

async function startApp() {
  if (appUrl) return () => {};
  const app = await startViteApp();
  appUrl = app.url;
  return app.stop;
}

// O servidor local descobre dependências da renderização no servidor na 1ª visita de cada tela e, nesse
// momento, reinicia o worker (uma página em branco ou "Network connection lost" por alguns segundos).
// Visitar as telas antes dos fluxos (até cada uma responder 200) tira esse tropeço do meio do teste.
async function aquecerTelas() {
  for (const caminho of ["", "aluno/aquecimento", "entrar/administrador", "treinador?perfil=administrador", "treinador/treinos?perfil=administrador", "treinador/treinos/novo?perfil=administrador", "treinador/alunos?perfil=administrador"]) {
    const limite = Date.now() + 90_000;
    for (;;) {
      let ok = false;
      try { ok = (await fetch(new URL(caminho, appUrl))).ok; } catch { /* reiniciando */ }
      if (ok) break;
      if (Date.now() > limite) throw new Error(`servidor local não respondeu a /${caminho}`);
      await delay(1000);
    }
  }
}

const t0 = Date.now();
const marca = rotulo => { if (process.env.TERRA_TEMPOS) console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${rotulo}`); };
const DEMO = ["terra-demo-atividades-v44", "terra-pin-padrao-v1", "terra-demo-ciclos-v44", "terra-demo-alunos-v44"];
const INSTRUMENTO = `(()=>{const set=Storage.prototype.setItem;window.__gravacoes={};Storage.prototype.setItem=function(k,v){if(this===window.localStorage){if(window.sessionStorage.getItem('__falhar')===k)throw new Error('falha simulada');window.__gravacoes[k]=(window.__gravacoes[k]||0)+1;if(k==='terra-sinal-sincronizacao-treino')(window.__sinais=window.__sinais||[]).push(String(v));}return set.call(this,k,v)};})()`;

// Nomes e IDs únicos por rodada: o servidor local guarda o histórico (D1) entre execuções.
const RODADA = Date.now().toString(36);
const aluno = (id, name, extra = {}) => ({ id: `${id}-${RODADA}`, name: `${name} ${RODADA}`, role: "practitioner", className: "Forjador", classId: "forjador", level: 1, xpBalance: 0, xpTotal: 0, initials: "TT", color: "ember", pin: "0000", birthDate: "", active: true, quarantined: false, avatarGender: "female", isTestData: false, ...extra });
const exercicio = (id, catalogExerciseId, name) => ({ id, catalogExerciseId, name, repetitions: "8 rep", laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "rep", exactValue: 8 });
const treino = letra => ({ id: `workout-${letra}`, name: `Treino ${letra.toUpperCase()}`, tier: "escudeiro", blocks: [
  { id: `b1-${letra}`, name: `Força ${letra}`, rounds: 1, exercises: [exercicio(`e1-${letra}`, "cat-agachamento", "Agachamento livre")] },
  { id: `b2-${letra}`, name: `Core ${letra}`, rounds: 1, exercises: [exercicio(`e2-${letra}`, "cat-remada", "Remada curvada")] },
] });
const catalogo = [
  { id: "cat-agachamento", name: "Agachamento livre", laterality: "bilateral", measureType: "repetitions" },
  { id: "cat-remada", name: "Remada curvada", laterality: "bilateral", measureType: "repetitions" },
];
const biblioteca = ["a", "b", "c"].map(treino);
const plano = (workoutIds, extra = {}) => ({ totalCycles: 4, workoutIds, completed: [], assignedAt: "2026-09-01", updatedAt: "2026-09-01", ...extra });
const SESSAO_ADMINISTRADOR = { role: "guild-master", profileId: "guild-master" };

// Um Chrome só para todos os fluxos (abrir um Chrome novo custa dezenas de segundos na primeira carga).
let browser;
let fluxo = 0;

/** Semeia o localStorage do fluxo (uma vez por fluxo: recarregar mantém o que o app gravou). */
async function abrir(dados, { sessao } = {}) {
  const token = `fluxo-${++fluxo}`;
  const scripts = [];
  const semente = `(()=>{${INSTRUMENTO};if(sessionStorage.getItem('__semeado')===${JSON.stringify(token)})return;sessionStorage.clear();sessionStorage.setItem('__semeado',${JSON.stringify(token)});localStorage.clear();const d=${JSON.stringify(dados)};for(const [k,v] of Object.entries(d))localStorage.setItem(k,JSON.stringify(v));for(const k of ${JSON.stringify(DEMO)})localStorage.setItem(k,'1');${sessao ? `sessionStorage.setItem('terra-sessao-acesso-v1',${JSON.stringify(JSON.stringify(sessao))});` : ""}})()`;
  scripts.push((await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: semente })).identifier);
  const injetar = async source => { scripts.push((await browser.send("Page.addScriptToEvaluateOnNewDocument", { source })).identifier); };
  const ev = expression => browser.evaluate(expression);
  const esperar = async (expression, ms = 30000) => {
    try { await browser.waitFor(expression, ms); }
    catch (error) { throw new Error(`${error.message}\nem ${await ev("location.href")}: ${await ev("document.body.innerText.slice(0,400)")}`); }
  };
  const ir = async caminho => {
    marca(`ir ${caminho}`);
    // Se o servidor tropeçar (página em branco), tenta de novo algumas vezes antes de desistir.
    for (let tentativa = 1; ; tentativa += 1) {
      await browser.navigate(new URL(caminho.replace(/^\//, ""), appUrl).href);
      try { await browser.waitFor("document.body&&document.body.innerText.trim().length>0&&!/Network connection lost|Internal server error/.test(document.body.innerText)", 20000); break; }
      catch (error) { if (tentativa >= 4) throw error; await delay(3000); }
    }
    marca("carregou");
  };
  const clicar = async (expression, vezes = 1) => {
    const ok = await ev(`(()=>{const t=${expression};if(!t)return false;for(let i=0;i<${vezes};i++)t.click();return true})()`);
    assert.equal(ok, true, `não achei para clicar: ${expression}`);
    await delay(200);
  };
  const botao = (texto, raiz = "document") => `[...${raiz}.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(texto)}))`;
  /** Troca o valor de um campo controlado pelo React (input, textarea ou select). */
  const preencher = async (seletor, valor) => {
    const ok = await ev(`(()=>{const el=document.querySelector(${JSON.stringify(seletor)});if(!el)return false;const proto=el instanceof HTMLSelectElement?HTMLSelectElement.prototype:el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(String(valor))});el.dispatchEvent(new Event(el instanceof HTMLSelectElement?'change':'input',{bubbles:true}));return true})()`);
    assert.equal(ok, true, `não achei o campo: ${seletor}`);
    await delay(150);
  };
  const enter = async () => {
    await browser.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
    await browser.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    await delay(300);
  };
  const escape = async () => {
    await browser.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await browser.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await delay(300);
  };
  const lido = chave => ev(`JSON.parse(localStorage.getItem(${JSON.stringify(chave)})||'null')`);
  const bruto = chave => ev(`localStorage.getItem(${JSON.stringify(chave)})`);
  const saidaProtegida = () => ev("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented})()");
  const falhar = chave => ev(`sessionStorage.${chave ? `setItem('__falhar',${JSON.stringify(chave)})` : "removeItem('__falhar')"}`);
  const pin = async () => {
    await esperar("document.querySelector('.keypad')!==null", 60000);
    for (let i = 0; i < 4; i += 1) { await clicar("[...document.querySelectorAll('.keypad button')].find(b=>b.textContent.trim()==='0')"); await delay(100); }
  };
  const fechar = async () => { for (const identifier of scripts) await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier }); await browser.navigate("about:blank"); };
  return { browser, injetar, ev, esperar, ir, clicar, botao, preencher, enter, escape, lido, bruto, saidaProtegida, falhar, pin, fechar };
}

async function entrarAluno(b, id) {
  marca("abrir aluno");
  await b.ir(`/aluno/${id}`);
  await b.pin();
  await b.esperar("document.querySelector('.profile-tabs')!==null");
  marca("aluno entrou");
}

async function abrirTreinoDeHoje(b) {
  await b.clicar("document.querySelector('.profile-tabs button[data-tab=training]')");
  await b.esperar("document.querySelector('.block-complete-button')!==null");
}

async function confirmarCarga(b, nome, valor, { comEnter = true } = {}) {
  await b.clicar(`document.querySelector('[aria-label="Editar carga de ${nome}"],[aria-label="Registrar carga de ${nome}"]')`);
  await b.preencher(`input[aria-label="Carga executada de ${nome}"]`, valor);
  if (comEnter) {
    await b.ev(`document.querySelector('input[aria-label="Carga executada de ${nome}"]').focus()`);
    await b.enter();
  } else await b.clicar("document.querySelector('.load-input button[type=submit]')");
  await b.esperar(`document.querySelector('input[aria-label="Carga executada de ${nome}"]')===null`);
}

const cartoesAnteriores = (b, nome) => b.ev(`[...document.querySelectorAll('[aria-label="Execuções anteriores de ${nome}"] .previous-load')].map(x=>x.querySelector('b').textContent)`);

async function f1Observacao() {
  const perfil = aluno("p-f1", "Aluna F1");
  const plan = plano(["workout-a"]);
  const b = await abrir({ "terra-exercicios-catalogo": catalogo, "terra-alunos": [perfil], "terra-biblioteca-treinos": [treino("a")], "terra-planos-ciclo": { [perfil.name]: plan }, "terra-registro-frequencia": { [perfil.name]: [] }, "terra-historico-treinos": { [perfil.name]: [] } });
  try {
    await entrarAluno(b, perfil.id);
    await abrirTreinoDeHoje(b);
    assert.equal(await b.saidaProtegida(), false, "sem texto pendente a saída não é bloqueada");
    await b.clicar("document.querySelector('[aria-label=\"Mais ações para Agachamento livre\"]')");
    await b.clicar("document.querySelector('.exercise-note-add')");
    await b.preencher("#exercise-note-b1-a-e1-a", "faixa azul");
    assert.equal(await b.saidaProtegida(), true, "texto de observação não salvo protege a saída");
    await b.clicar(b.botao("Salvar", "document.querySelector('.exercise-note')"));
    const chave = [perfil.id, prescricaoTreinoSignature(perfil.id, plan), "workout-a", "b1-a", "e1-a"].map(encodeURIComponent).join("|");
    assert.deepEqual(await b.lido("terra-exercicios-notas"), { [chave]: "faixa azul" }, "nota gravada só na chave aluno+prescrição+treino+bloco+espaço");
    assert.equal(await b.saidaProtegida(), false, "depois de salvar a saída é livre");
    await b.browser.send("Page.reload");
    await b.pin();
    await b.esperar("document.querySelector('.profile-tabs')!==null");
    await abrirTreinoDeHoje(b);
    assert.equal(await b.ev("document.querySelector('.exercise-note p')?.textContent"), "faixa azul");
    // O treinador não tem controle de observação em nenhuma aba do painel.
    await b.ev(`sessionStorage.setItem('terra-sessao-acesso-v1',${JSON.stringify(JSON.stringify(SESSAO_ADMINISTRADOR))})`);
    await b.ir("/treinador?perfil=administrador");
    await b.esperar("document.querySelector('.admin-tabs')!==null", 120000);
    const abas = await b.ev("document.querySelectorAll('.admin-tabs button').length");
    assert.equal(abas, 8, "as 8 abas do painel");
    for (let indice = 0; indice < abas; indice += 1) {
      await b.clicar(`document.querySelectorAll('.admin-tabs button')[${indice}]`);
      await delay(400);
      assert.equal(await b.ev("document.querySelectorAll('.exercise-note-add,.exercise-note').length"), 0, `aba ${await b.ev("document.querySelector('.admin-tabs [aria-current=page]')?.textContent")}`);
    }
  } finally { await b.fechar(); }
}

async function f2EscolhaECarga() {
  const perfil = aluno("p-f2", "Aluna F2");
  const b = await abrir({ "terra-exercicios-catalogo": catalogo, "terra-alunos": [perfil], "terra-biblioteca-treinos": biblioteca, "terra-planos-ciclo": { [perfil.name]: plano(biblioteca.map(item => item.id)) }, "terra-registro-frequencia": { [perfil.name]: [] }, "terra-historico-treinos": { [perfil.name]: [] }, "terra-exercicios-cargas": { [perfil.id]: { "cat-remada": [{ load: "20 kg", date: "2026-09-02", recordedAt: "2026-09-02T10:00:00.000Z" }] } } });
  try {
    await entrarAluno(b, perfil.id);
    await b.clicar("[...document.querySelectorAll('.cycle-future')].find(x=>x.textContent.trim()==='B')");
    assert.equal((await b.lido("terra-planos-ciclo"))[perfil.id].nextWorkoutSelection?.workoutId, "workout-b", "escolha gravada no plano");
    assert.equal(await b.ev("document.querySelectorAll('[role=dialog]').length"), 0, "escolher não pede confirmação");
    await b.esperar("document.querySelector('.block-complete-button')!==null");
    assert.match(await b.ev("document.querySelector('.workout-block-card h2').textContent"), /Força b/, "escolher leva ao Treino de hoje com o treino B");
    await b.clicar("document.querySelector('.profile-tabs button[data-tab=profile]')");
    assert.equal(await b.ev("document.querySelector('.cycle-future[aria-current=step]')?.textContent.trim()"), "B");
    await abrirTreinoDeHoje(b);
    assert.deepEqual(await cartoesAnteriores(b, "Remada curvada"), ["20 kg"]);
    await confirmarCarga(b, "Remada curvada", "25");
    let cargas = (await b.lido("terra-exercicios-cargas"))[perfil.id]["cat-remada"];
    assert.deepEqual(cargas.map(item => item.load), ["25 kg", "20 kg"], "Enter grava a carga na hora");
    assert.deepEqual(await cartoesAnteriores(b, "Remada curvada"), ["20 kg"], "a carga desta execução não vira cartão de execução anterior");
    await confirmarCarga(b, "Remada curvada", "27", { comEnter: false });
    cargas = (await b.lido("terra-exercicios-cargas"))[perfil.id]["cat-remada"];
    assert.deepEqual(cargas.map(item => item.load), ["27 kg", "25 kg", "20 kg"], "botão Salvar grava de novo");
    assert.deepEqual(await cartoesAnteriores(b, "Remada curvada"), ["20 kg"]);
  } finally { await b.fechar(); }
}

async function f3ConclusaoParcial() {
  const perfil = aluno("p-f3", "Aluna F3");
  const b = await abrir({ "terra-exercicios-catalogo": catalogo, "terra-alunos": [perfil], "terra-biblioteca-treinos": [treino("a")], "terra-planos-ciclo": { [perfil.name]: plano(["workout-a"]) }, "terra-registro-frequencia": { [perfil.name]: [] }, "terra-historico-treinos": { [perfil.name]: [] } });
  try {
    await entrarAluno(b, perfil.id);
    await abrirTreinoDeHoje(b);
    await confirmarCarga(b, "Agachamento livre", "40");
    await confirmarCarga(b, "Remada curvada", "30");
    await b.clicar("[...document.querySelectorAll('.workout-block-card')][1].querySelector('.block-complete-button')");
    await b.clicar("document.querySelector('.gr-finish')");
    await b.esperar("document.querySelector('.workout-completion-confirmation')!==null");
    assert.match(await b.ev("document.querySelector('.workout-completion-confirmation').textContent"), /Encerrar treino parcial\?/);
    await b.clicar(b.botao("Encerrar treino mesmo assim"));
    // C7: a carga de 40 kg foi digitada no bloco não concluído: o app pergunta; Descartar mantém o de antes.
    await b.esperar("document.querySelector('.workout-completion-confirmation')?.textContent.includes('Você digitou cargas em blocos não concluídos. Salvar?')");
    await b.clicar(b.botao("Descartar"));
    await b.esperar("document.querySelector('.complete-screen')!==null", 30000);
    const registros = (await b.lido("terra-historico-treinos"))[perfil.id];
    assert.equal(registros.length, 1);
    const [registro] = registros;
    assert.equal(registro.completionStatus, "partial");
    assert.deepEqual(registro.completedBlockIds, ["b2-a"]);
    assert.deepEqual(registro.incompleteBlockIds, ["b1-a"]);
    assert.deepEqual(registro.blocks.map(bloco => bloco.id), ["b2-a"]);
    assert.equal(registro.blocks[0].exercises[0].load, "30 kg", "a carga do bloco concluído vai para o registro");
    assert.doesNotMatch(JSON.stringify(registro), /40 kg/, "carga de bloco não concluído não entra no registro");
    assert.equal((await b.lido("terra-registro-frequencia"))[perfil.id].length, 1);
  } finally { await b.fechar(); }
}

async function f4Prescricao() {
  // Ana é do Conselheiro; Bia e Caio são do Mestre. (C4: o Mestre também pode prescrever para a Ana.)
  const ana = aluno("p-ana", "Ana Prescrita"), bia = aluno("p-bia", "Bia Prescrita"), caio = aluno("p-caio", "Caio Prescrito");
  const conselheiro = { id: "prof-1", name: "Prof Um", role: "counselor", presentation: "Prof Um", roleLabel: "Conselheiro", className: "Mentor", level: 1, initials: "PU", color: "moss", avatarGender: "male", pin: "0000", practitionerIds: [ana.id], active: true, quarantined: false, quarantinedAt: null };
  const concluido = plano(["workout-c"], { totalCycles: 1, completed: [{ workout: "A", workoutId: "workout-c", workoutName: "Treino C", date: "2026-09-02" }] });
  const dados = { "terra-exercicios-catalogo": catalogo, "terra-alunos": [ana, bia, caio], "terra-biblioteca-treinos": biblioteca, "terra-treinadores-v1": [conselheiro], "terra-planos-ciclo": { [bia.name]: concluido }, "terra-registro-frequencia": {}, "terra-historico-treinos": {} };
  const b = await abrir(dados);
  try {
    // Mestre entra pelo PIN: entrar não conta como edição.
    await b.ir("/entrar/administrador");
    await b.pin();
    // C3: na primeira entrada o professor administrador troca o PIN inicial 0000 antes de entrar.
    await b.esperar("document.querySelector('#troca-pin-admin-novo')!==null", 60000);
    await b.preencher("#troca-pin-admin-novo", "4826");
    await b.preencher("#troca-pin-admin-confirmacao", "4826");
    await b.clicar(b.botao("Salvar PIN"));
    await b.esperar("document.querySelector('.admin-tabs')!==null", 120000);
    assert.equal((await b.lido("terra-perfil-administrador-v1"))?.pin, "4826", "o PIN novo fica no documento do administrador");
    await b.ir("/treinador/treinos?perfil=administrador");
    await b.esperar("document.querySelector('.gr-subtabs')!==null", 60000);
    await b.clicar(b.botao("Prescrever", "document.querySelector('.gr-subtabs')"));
    await b.esperar("document.querySelector('.sequence-prescription')!==null");
    assert.equal(await b.saidaProtegida(), false, "entrar pelo PIN não protege a saída");
    await b.clicar(b.botao(`${bia.name} aguarda nova prescrição`));
    assert.equal(await b.ev("document.querySelector('.prescription-fields select').value"), bia.id);
    assert.equal(await b.saidaProtegida(), false, "escolher pelo alerta não suja o rascunho");
    // Só mudar os ciclos já é edição manual.
    await b.preencher(".prescription-fields input[type=number]", 3);
    assert.equal(await b.saidaProtegida(), true, "mudar só os ciclos protege a saída");
    // Monta A, B (edição manual), mantendo os 3 ciclos.
    // Com rascunho sujo, limpar pede confirmação (aceita aqui).
    await b.ev("window.__confirmacoes=[];window.confirm=m=>{window.__confirmacoes.push(m);return true;}");
    await b.clicar(b.botao("Limpar sequência"));
    assert.match((await b.ev("window.__confirmacoes")).join("|"), /Limpar a sequência em montagem/);
    await b.clicar("[...document.querySelectorAll('.workout-picker-grid button[aria-pressed=false]')].find(x=>x.textContent.includes('Treino A'))");
    await b.clicar("[...document.querySelectorAll('.workout-picker-grid button[aria-pressed=false]')].find(x=>x.textContent.includes('Treino B'))");
    assert.equal(await b.saidaProtegida(), true, "mudar treinos e ciclos protege a saída");
    // Trocar de aluno e voltar mantém o rascunho.
    await b.preencher(".prescription-fields select", caio.id);
    await b.preencher(".prescription-fields select", bia.id);
    assert.deepEqual(await b.ev("[...document.querySelectorAll('.sequence-order em')].map(x=>x.textContent)"), ["Treino A", "Treino B"]);
    assert.equal(await b.ev("document.querySelector('.prescription-fields input[type=number]').value"), "3");
    const antes = await b.bruto("terra-planos-ciclo");
    const prescricoesAvisadas = () => b.ev("(window.__sinais||[]).filter(v=>v.includes('\"prescription\"')).length");
    const abrirModal = async () => { await b.clicar("document.querySelector('.prescription-actions button[type=submit]')"); await b.esperar("document.querySelector('.prescription-confirmation-modal')!==null"); };
    const modalFechado = "document.querySelector('.prescription-confirmation-modal')===null";
    await abrirModal(); await b.escape(); await b.esperar(modalFechado);
    await abrirModal(); await b.clicar("document.querySelector('[aria-label=\"Fechar confirmação de prescrição\"]')"); await b.esperar(modalFechado);
    await abrirModal(); await b.clicar(b.botao("Cancelar", "document.querySelector('.prescription-confirmation-modal')")); await b.esperar(modalFechado);
    assert.equal(await b.bruto("terra-planos-ciclo"), antes, "Escape, X e Cancelar não gravam");
    assert.equal(await prescricoesAvisadas(), 0);
    // Falha na segunda gravação: o plano anterior volta e nada de sucesso.
    await abrirModal();
    await b.falhar("terra-exercicios-substituicoes");
    await b.clicar("document.querySelector('.prescription-confirmation-actions button.primary')");
    await b.esperar("/Não foi possível concluir a prescrição/.test(document.querySelector('.prescription-confirmation-modal')?.textContent||'')");
    assert.equal(await b.bruto("terra-planos-ciclo"), antes, "falha restaura o plano anterior");
    assert.equal(await b.ev("document.querySelector('.prescription-sync-confirmation')"), null);
    await b.falhar(null);
    const antesDoSucesso = await prescricoesAvisadas();
    await b.clicar("document.querySelector('.prescription-confirmation-actions button.primary')", 2);
    await b.esperar(modalFechado);
    assert.equal(await prescricoesAvisadas() - antesDoSucesso, 1, "duplo clique prescreve uma vez só");
    const salvo = (await b.lido("terra-planos-ciclo"))[bia.id];
    assert.deepEqual(salvo.workoutIds, ["workout-a", "workout-b"]);
    assert.equal(salvo.totalCycles, 3);
    assert.deepEqual(salvo.completed, []);
    assert.deepEqual(Object.keys(salvo.workoutSnapshots).sort(), ["workout-a", "workout-b"], "retrato dos treinos gravado com a prescrição");
    assert.equal(salvo.workoutSnapshots["workout-a"].name, "Treino A");
    assert.equal(await b.saidaProtegida(), false, "depois de prescrever a saída é livre");
    // Conselheiro: só vê o aluno vinculado e o vínculo é conferido de novo ao confirmar.
    await b.ev(`sessionStorage.setItem('terra-sessao-acesso-v1',${JSON.stringify(JSON.stringify({ role: "counselor", profileId: "prof-1" }))})`);
    await b.ir("/treinador/treinos?perfil=prof-1");
    await b.esperar("document.querySelector('.gr-subtabs')!==null", 60000);
    await b.clicar(b.botao("Prescrever", "document.querySelector('.gr-subtabs')"));
    await b.esperar("document.querySelector('.sequence-prescription')!==null");
    assert.deepEqual(await b.ev("[...document.querySelectorAll('.prescription-fields select option')].map(x=>x.value)"), [ana.id], "Conselheiro só vê quem é dele (o valor da opção é o id; o texto, o nome)");
    await b.clicar(b.botao("Limpar sequência"));
    await b.clicar("[...document.querySelectorAll('.workout-picker-grid button[aria-pressed=false]')].find(x=>x.textContent.includes('Treino C'))");
    // C5: aluno sem prescrição não tem mais o plano padrão de 6 ciclos; o número de ciclos é obrigatório (1 a 20).
    await b.preencher(".prescription-fields input[type=number]", 2);
    const planoDoConselheiro = await b.bruto("terra-planos-ciclo");
    await abrirModal();
    await b.ev(`(()=>{const v=JSON.stringify([${JSON.stringify({ ...conselheiro, practitionerIds: [] })}]);localStorage.setItem('terra-treinadores-v1',v);window.dispatchEvent(new StorageEvent('storage',{key:'terra-treinadores-v1',newValue:v}));})()`);
    await delay(300);
    await b.clicar("document.querySelector('.prescription-confirmation-actions button.primary')");
    await b.esperar("/responsabilidade por este praticante mudou/.test(document.querySelector('.prescription-confirmation-modal')?.textContent||'')");
    assert.equal(await b.bruto("terra-planos-ciclo"), planoDoConselheiro, "vínculo desfeito: nada gravado");
  } finally { await b.fechar(); }
}

async function f5Biblioteca() {
  const um = { ...treino("a"), id: "modelo-1", name: "Modelo Um" }, dois = { ...treino("b"), id: "modelo-2", name: "Modelo Dois" };
  const b = await abrir({ "terra-exercicios-catalogo": catalogo, "terra-alunos": [], "terra-biblioteca-treinos": [um, dois] }, { sessao: SESSAO_ADMINISTRADOR });
  try {
    await b.ir("/treinador/treinos?perfil=administrador");
    await b.esperar("document.querySelector('.workout-library-grid')!==null", 120000);
    const total = (await b.lido("terra-biblioteca-treinos")).length;
    await b.clicar("document.querySelector('[aria-label=\"Duplicar Modelo Um\"]')");
    let gravada = await b.lido("terra-biblioteca-treinos");
    assert.equal(gravada.length, total + 1, "a cópia é gravada");
    assert.deepEqual(gravada.find(item => item.id === "modelo-1").name, "Modelo Um");
    assert.equal(gravada.filter(item => /cópia/i.test(item.name)).length, 1);
    const cartao = "[...document.querySelectorAll('.workout-library-grid > *')].find(x=>x.textContent.includes('Modelo Um')&&!/cópia/i.test(x.textContent))";
    await b.clicar(`[...${cartao}.querySelectorAll('button')].find(x=>x.textContent.trim()==='Editar')`);
    await b.esperar("location.pathname.endsWith('/treinador/treinos/modelo-1/editar')", 30000);
    const campoNome = "document.querySelector('.workout-creator-page input')";
    await b.esperar(`${campoNome}?.value==='Modelo Um'`, 60000);
    await b.ev(`${campoNome}.setAttribute('data-nome','1')`);
    await b.preencher("input[data-nome]", "Modelo Um editado");
    await b.clicar(b.botao("Salvar alterações"));
    await b.esperar("location.pathname.endsWith('/treinador/treinos')", 30000);
    gravada = await b.lido("terra-biblioteca-treinos");
    assert.equal(gravada.length, total + 1, "editar não cria cópia");
    assert.equal(gravada.find(item => item.id === "modelo-1").name, "Modelo Um editado");
    // Falha ao salvar: continua no criador, com o texto digitado e a Biblioteca intacta.
    await b.ir("/treinador/treinos/modelo-1/editar?perfil=administrador");
    await b.esperar(`${campoNome}?.value==='Modelo Um editado'`, 60000);
    await b.ev(`${campoNome}.setAttribute('data-nome','1')`);
    await b.preencher("input[data-nome]", "Nome que não grava");
    const antes = await b.bruto("terra-biblioteca-treinos");
    await b.falhar("terra-biblioteca-treinos");
    await b.clicar(b.botao("Salvar alterações"));
    await b.esperar("/O formulário foi preservado/.test(document.body.innerText)");
    assert.match(await b.ev("location.pathname"), /\/treinador\/treinos\/modelo-1\/editar$/);
    assert.equal(await b.ev(`${campoNome}.value`), "Nome que não grava");
    assert.equal(await b.bruto("terra-biblioteca-treinos"), antes);
    await b.falhar(null);
  } finally { await b.fechar(); }
}

async function f6RemocaoAluno() {
  const ana = aluno("p-rem-ana", "Ana Remover", { active: false, quarantined: true }), bia = aluno("p-rem-bia", "Bia Fica"), caio = aluno("p-rem-caio", "Caio Fica");
  const registro = { id: "hist-rem-1", studentId: ana.id, studentName: ana.name, date: "2026-09-01", completedAt: "2026-09-01T12:00:00.000Z", workoutId: "workout-a", workoutName: "Treino A", workoutTier: "escudeiro", letter: "A", sequence: "A", blocks: [], xpGranted: 900 };
  const b = await abrir({ "terra-exercicios-catalogo": catalogo, "terra-alunos": [ana, bia, caio], "terra-biblioteca-treinos": biblioteca, "terra-historico-treinos": { [ana.name]: [registro] }, "terra-registro-frequencia": { [ana.name]: ["2026-09-01"] }, "terra-planos-ciclo": {} }, { sessao: SESSAO_ADMINISTRADOR });
  await b.injetar("(()=>{const f=window.fetch;window.__deletes=0;window.fetch=function(u,o){if(String(u).includes('/api/workout-history')&&o?.method==='DELETE'){window.__deletes++;return Promise.resolve(new Response('{}',{status:sessionStorage.getItem('__historicoRemoto')==='ok'?200:500}));}return f.apply(this,arguments)};})()");
  try {
    await b.ir("/treinador/alunos?perfil=administrador");
    await b.esperar("document.querySelector('.quarantine-view-button')!==null", 120000);
    await b.clicar("document.querySelector('.quarantine-view-button')");
    await b.clicar(`document.querySelector('[aria-label="Excluir de vez ${ana.name}"]')`);
    await b.esperar("document.querySelector('.removal-review-button')!==null");
    await b.clicar("document.querySelector('.removal-review-button')");
    await b.esperar("document.querySelector('.remove-practitioner-final')!==null");
    const final = "document.querySelector('.remove-practitioner-final')";
    const campo = "[...document.querySelectorAll('input')].find(x=>x.closest('[role=dialog],.modal-backdrop'))";
    await b.ev(`${campo}.setAttribute('data-excluir','1')`);
    await b.preencher("input[data-excluir]", "Excluir");
    assert.equal(await b.ev(`${final}.disabled`), true, "com 'Excluir' o botão fica desabilitado");
    const alunosAntes = await b.bruto("terra-alunos"), historicoAntes = await b.bruto("terra-historico-treinos");
    await b.ev(`(()=>{const x=${final};x.disabled=false;x.click();})()`);
    await delay(500);
    assert.equal(await b.bruto("terra-alunos"), alunosAntes, "clique forçado sem a palavra certa não remove");
    await b.preencher("input[data-excluir]", "excluir");
    assert.equal(await b.ev(`${final}.disabled`), false);
    await b.clicar(final);
    // C12/F4: a exclusão primeiro reserva o número de "Aluno removido NNN" (removedNumberReserved) e só depois apaga o
    // histórico do servidor antigo; se ele falha, nada é anonimizado e a reserva fica para a próxima tentativa.
    await b.esperar("/Não foi possível remover todos os registros relacionados/.test(document.body.innerText)");
    const semReserva = (lista) => lista.map((item) => Object.fromEntries(Object.entries(item).filter(([chave]) => chave !== "removedNumberReserved")));
    assert.deepEqual(semReserva(await b.lido("terra-alunos")), semReserva(JSON.parse(alunosAntes)), "falha no histórico remoto: alunos intactos (só a reserva do número)");
    assert.equal((await b.lido("terra-alunos")).find((item) => item.id === ana.id).name, ana.name, "o nome continua");
    assert.equal(await b.bruto("terra-historico-treinos"), historicoAntes, "falha no histórico remoto: histórico intacto");
    await b.ev("sessionStorage.setItem('__historicoRemoto','ok');window.__deletes=0");
    await b.ev(`(()=>{const x=${final};x.click();x.click();})()`); // duplo clique rápido: os dois cliques chegam antes de a tela redesenhar
    // C12: excluir de vez anonimiza ("Aluno removido 001") e mantém treinos e frequência pelo id
    await b.esperar(`(JSON.parse(localStorage.getItem('terra-alunos'))||[]).some(x=>x.id===${JSON.stringify(ana.id)}&&x.name==='Aluno removido 001')`);
    const restantes = await b.lido("terra-alunos");
    assert.equal(restantes.length, JSON.parse(alunosAntes).length, "o registro anônimo fica");
    assert.equal(JSON.stringify(restantes).includes(ana.name), false, "o nome sai");
    // os outros (Bia, Caio e os perfis de teste que o app cria sozinho) continuam com o mesmo nome
    const outrosAntes = JSON.parse(alunosAntes).filter(item => item.id !== ana.id).map(item => item.name).sort();
    assert.ok(outrosAntes.includes(bia.name) && outrosAntes.includes(caio.name));
    assert.deepEqual(restantes.filter(item => item.id !== ana.id).map(item => item.name).sort(), outrosAntes, "só a aluna escolhida muda");
    const historicoDepois = await b.lido("terra-historico-treinos");
    assert.deepEqual(historicoDepois[ana.id].map(item => [item.id, item.studentName]), [["hist-rem-1", "Aluno removido 001"]]);
    assert.deepEqual((await b.lido("terra-registro-frequencia"))[ana.id], ["2026-09-01"]);
    assert.equal(await b.ev("window.__deletes"), 1, "duplo clique apaga o histórico remoto (com o nome) uma vez");
  } finally { await b.fechar(); }
}

// TERRA_FLUXOS=F2,F4 roda só esses fluxos (útil para depurar um deles).
const quer = fluxo => !process.env.TERRA_FLUXOS || process.env.TERRA_FLUXOS.split(",").includes(fluxo);

test("navegador: observação, carga, conclusão parcial, prescrição, Biblioteca e remoção de aluno", { timeout: 600000 }, async t => {
  const stop = await startApp();
  try {
    await aquecerTelas();
    marca("telas aquecidas");
    browser = await connectBrowser("terra-treinos-");
    await t.test("F1 observação do aluno: chave, aviso de saída e nada no painel do treinador", { skip: !quer("F1") }, async () => { marca("início F1"); await f1Observacao(); marca("fim F1"); });
    await t.test("F2 escolha do próximo treino e carga confirmada (Enter e botão)", { skip: !quer("F2") }, async () => { marca("início F2"); await f2EscolhaECarga(); marca("fim F2"); });
    await t.test("F3 conclusão parcial grava só os blocos concluídos", { skip: !quer("F3") }, async () => { marca("início F3"); await f3ConclusaoParcial(); marca("fim F3"); });
    await t.test("F4 prescrição: Escape/X/Cancelar, falha, duplo clique, rascunho e Conselheiro", { skip: !quer("F4") }, async () => { marca("início F4"); await f4Prescricao(); marca("fim F4"); });
    await t.test("F5 Biblioteca: duplicar, editar pelo ID e falha ao salvar", { skip: !quer("F5") }, async () => { marca("início F5"); await f5Biblioteca(); marca("fim F5"); });
    await t.test("F6 remoção definitiva de aluno: palavra exata, falha remota e duplo clique", { skip: !quer("F6") }, async () => { marca("início F6"); await f6RemocaoAluno(); marca("fim F6"); });
  } finally { await browser?.close(); await stop(); }
});
