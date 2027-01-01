// Item 1 (M-20261231-01, decisão D1), verificação de risco alto: os 3 cenários Chrome × Firefox PELA TELA, em modo nuvem,
// com dois navegadores (perfis separados = localStorage separado) contra a MESMA nuvem falsa COM ESTADO (servidor local;
// dados de demonstração, nada toca o Supabase real). Em cada cenário, as duas conclusões ficam: registro de treinos,
// frequência, ciclos do plano e XP, na nuvem e nos dois navegadores, depois de recarregar os dois (painéis coerentes).
//   1: Firefox aberto e velho; Chrome conclui e envia; Firefox conclui SEM recarregar.
//   2: Chrome conclui e envia; Firefox recarrega (F5) e conclui.
//   3: Chrome conclui SEM conseguir enviar (rede desligada pelo DevTools); Firefox recarrega e conclui; a rede do Chrome volta.
// Passos de tela copiados de tests/navegador-treino-some.test.mjs. Espera CONDIÇÕES, nunca pausa fixa.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { XP_RECOMPENSAS } from "../src/funcionalidades/gamificacao/progressao-xp.mjs";
const { iniciarNuvemFalsa } = await import("./helpers/nuvem-falsa-servidor.mjs");
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");

let appUrl, pararApp = async () => {};
const navegadores = [];
before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => { for (const n of navegadores) await n.fechar().catch(() => {}); await pararApp(); await nuvem.parar(); });


const url = (caminho) => new URL(caminho.replace(/^\//, ""), appUrl).href;
const PIN_ADMIN = "4826", PIN_ALUNO = "2468";
const NOME = "Joy Demonstração";

/** Na nuvem o endereço raiz mostra os 3 módulos; endereços internos abrem direto (depois do portão da nuvem). */
async function entrarAdministrador(a, { primeiraVez }) {
  await a.ir(url("entrar/administrador"));
  await a.pin("0000".length && primeiraVez ? "0000" : PIN_ADMIN);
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
  return (await a.lido("terra-biblioteca-treinos")).find((x) => x.name === nome).id;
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

async function prescrever(a, alunoId, treinoNome, ciclos) {
  await a.ir(url("treinador/treinos?perfil=administrador"));
  await a.esperar("document.querySelector('.gr-subtabs')!==null", 60000);
  await a.clicarBotao("Prescrever", "document.querySelector('.gr-subtabs')");
  await a.esperar("document.querySelector('.sequence-prescription')!==null");
  await a.preencher(".prescription-fields select", alunoId);
  await a.clicar(`[...document.querySelectorAll('.workout-picker-grid button[aria-pressed=false]')].find(x=>x.textContent.includes(${JSON.stringify(treinoNome)}))`, "escolher treino");
  await a.preencher(".prescription-fields input[type=number]", ciclos);
  await a.clicar("document.querySelector('.prescription-actions button[type=submit]')", "Prescrever");
  await a.esperar("document.querySelector('.prescription-confirmation-modal')!==null");
  await a.clicar("document.querySelector('.prescription-confirmation-actions button.primary')", "confirmar prescrição");
  await a.esperar("document.querySelector('.prescription-confirmation-modal')===null");
  await a.esperar(`(JSON.parse(localStorage.getItem('terra-planos-ciclo')||'{}'))[${JSON.stringify(alunoId)}]?.workoutIds?.length>0`);
}


/** Aluno em aba própria: PIN, treino de hoje, todos os blocos, Finalizar, confirmar (sem recarregar a aba antes). */
async function concluirNaAba(s, alunoId) {
  if (!(await s.ev("document.querySelector('.profile-tabs')!==null"))) {
    await s.ir(url(`aluno/${alunoId}`));
    await s.pin(PIN_ALUNO);
    await s.esperar("document.querySelector('.profile-tabs')!==null", 60000);
  }
  const antes = ((await s.lido("terra-historico-treinos"))?.[alunoId] || []).length;
  await s.clicar("document.querySelector('.profile-tabs button[data-tab=training]')", "aba Treino");
  await s.esperar("document.querySelector('.block-complete-button')!==null", 60000);
  await s.ev("[...document.querySelectorAll('.block-complete-button[aria-pressed=false]')].forEach(b=>b.click());true");
  await s.clicarBotao("Finalizar treino");
  await s.esperar("document.querySelector('.workout-completion-confirmation')!==null", 30000);
  await s.clicar("document.querySelector('.workout-completion-confirmation button.primary')", "Concluir treino");
  await s.esperar(`((JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}'))[${JSON.stringify(alunoId)}]||[]).length===${antes + 1}`, 30000);
}
const todasAsAbas = [];
/** Na falha: as últimas linhas [nuvem] de cada aba, a fila, a frequência daqui e da nuvem e a base desta aba. */
async function diagnostico(a) {
  const ler = (expr) => a.ev(expr).catch(() => "?");
  return todasAsAbas.map((x) => `-- ${x.rotulo}\n` + x.consoleLinhas.filter((l) => l.includes("[nuvem]")).slice(-14).join("\n")).join("\n")
    + `\nfila aqui: ${await ler("localStorage.getItem('terra-nuvem-fila-v1')")}`
    + `\nfrequência aqui: ${await ler("localStorage.getItem('terra-registro-frequencia')")}\nna nuvem: ${JSON.stringify(nuvem.documento("terra-registro-frequencia"))}`
    + `\nbase aqui: ${await ler("JSON.stringify(JSON.parse(localStorage.getItem('terra-nuvem-base-v1')||'{}').docs?.['terra-registro-frequencia'])")}`;
}
async function esperarFilaVazia(a, ms = 30000) {
  try {
    await a.esperar("(()=>{const f=JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}');return !(f.pending||[]).length})()", ms);
  } catch (erro) {
    throw new Error(`a fila não esvaziou\n${await diagnostico(a)}\n${erro.message}`);
  }
}
const ativas = (id) => nuvem.linhas().filter((r) => !r.deleted_at && r.practitioner_id === id).length;
async function contagens(a, alunoId) {
  return {
    historico: ((await a.lido("terra-historico-treinos"))?.[alunoId] || []).length,
    frequencia: ((await a.lido("terra-registro-frequencia"))?.[alunoId] || []).length,
    ciclos: ((await a.lido("terra-planos-ciclo"))?.[alunoId]?.completed || []).length,
    xp: (await a.lido("terra-alunos"))?.find((x) => x.id === alunoId)?.xpTotal ?? null,
  };
}
function naNuvem(alunoId) {
  const doc = (k) => nuvem.documento(k)?.value;
  return {
    historico: ativas(alunoId),
    frequencia: (doc("terra-registro-frequencia")?.[alunoId] || []).length,
    ciclos: (doc("terra-planos-ciclo")?.[alunoId]?.completed || []).length,
    xp: (doc("terra-alunos") || []).find((x) => x.id === alunoId)?.xpTotal ?? null,
  };
}
async function recarregarAluno(s, alunoId) {
  await s.ir(url(`aluno/${alunoId}`));
  await s.pin(PIN_ALUNO);
  await s.esperar("document.querySelector('.profile-tabs')!==null", 60000);
  await esperarFilaVazia(s);
}

test("Item 1 (D1): 3 cenários Chrome × Firefox pela tela: nenhuma conclusão some e os painéis ficam coerentes", { timeout: 1_800_000 }, async () => {
  const A = await abrirNavegador({ rotulo: "chrome", scriptSessao: nuvem.scriptSessao, gravacoes: false });
  navegadores.push(A);
  const adm = A.abaInicial;
  todasAsAbas.push(adm);
  await entrarAdministrador(adm, { primeiraVez: true });
  await cadastrarExercicio(adm, "Agachamento demonstração");
  await criarTreino(adm, "Treino para testar", "Agachamento demonstração");
  const alunoId = await cadastrarAluno(adm, NOME);
  await prescrever(adm, alunoId, "Treino para testar", 20);
  await esperarFilaVazia(adm);
  const B = await abrirNavegador({ rotulo: "firefox", scriptSessao: nuvem.scriptSessao, gravacoes: false });
  navegadores.push(B);
  const chrome = await A.novaAba(); const firefox = B.abaInicial;
  todasAsAbas.push(chrome, firefox);
  await recarregarAluno(chrome, alunoId); await recarregarAluno(firefox, alunoId);
  let total = 0;
  const xpPor = XP_RECOMPENSAS.workout; // cada conclusão de treino vale isto (conquistas podem somar a mais)
  const conferir = async (cenario) => {
    // a frequência de um documento criado nos dois lados (sem base) é conferida pelo histórico na carga seguinte de
    // quem juntou; então recarrega os dois até tudo bater (no máximo 4 voltas), em vez de confiar numa só ordem
    let r, c, f;
    for (let volta = 0; volta < 4; volta += 1) {
      await recarregarAluno(chrome, alunoId); await recarregarAluno(firefox, alunoId);
      r = naNuvem(alunoId); c = await contagens(chrome, alunoId); f = await contagens(firefox, alunoId);
      if (["historico", "frequencia", "ciclos", "xp"].every((k) => c[k] === r[k] && f[k] === r[k]) && r.frequencia === total) break;
    }
    const linha = JSON.stringify({ cenario, nuvem: r, chrome: c, firefox: f });
    console.info(linha);
    if (["historico", "frequencia", "ciclos"].some((k) => r[k] !== total || c[k] !== total || f[k] !== total)) console.info(`DIAGNÓSTICO Chrome:\n${await diagnostico(chrome)}\nDIAGNÓSTICO Firefox:\n${await diagnostico(firefox)}`);
    for (const campo of ["historico", "frequencia", "ciclos"]) {
      assert.equal(r[campo], total, `${cenario}: ${campo} na nuvem (${linha})`);
      assert.equal(c[campo], total, `${cenario}: ${campo} no Chrome (${linha})`);
      assert.equal(f[campo], total, `${cenario}: ${campo} no Firefox (${linha})`);
    }
    assert.equal(c.xp, r.xp, `${cenario}: XP igual no Chrome e na nuvem`); assert.equal(f.xp, r.xp, `${cenario}: XP igual no Firefox e na nuvem`);
    // o XP não pode perder nenhuma conclusão (pode ter a mais: recompensa automática de conquista)
    assert.ok(r.xp >= xpPor * total, `${cenario}: o XP conta todas as conclusões (${linha})`);
    const guardadas = "(JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}').conflicts||[]).length";
    const quais = "JSON.stringify((JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}').conflicts||[]).map(c=>({key:c.key,id:c.id,local:c.localValue,base:c.baseUnidade})))";
    assert.equal(await chrome.ev(guardadas), 0, `${cenario}: nada ficou em «Alterações guardadas» no Chrome: ${await chrome.ev(quais)}`);
    assert.equal(await firefox.ev(guardadas), 0, `${cenario}: nada ficou em «Alterações guardadas» no Firefox: ${await firefox.ev(quais)}`);
  };

  // cenário 1: Firefox aberto e velho; Chrome conclui e envia; Firefox conclui SEM recarregar
  await concluirNaAba(chrome, alunoId); await esperarFilaVazia(chrome); total += 1;
  await concluirNaAba(firefox, alunoId); await esperarFilaVazia(firefox); total += 1;
  await conferir("cenário 1");

  // cenário 2: Chrome conclui e envia; Firefox recarrega e conclui
  await concluirNaAba(chrome, alunoId); await esperarFilaVazia(chrome); total += 1;
  await recarregarAluno(firefox, alunoId);
  await concluirNaAba(firefox, alunoId); await esperarFilaVazia(firefox); total += 1;
  await conferir("cenário 2");

  // cenário 3: Chrome conclui sem rede (fica na fila); Firefox recarrega e conclui e envia; a rede do Chrome volta
  await chrome.send("Network.enable");
  await chrome.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await concluirNaAba(chrome, alunoId); total += 1;
  await recarregarAluno(firefox, alunoId);
  await concluirNaAba(firefox, alunoId); await esperarFilaVazia(firefox); total += 1;
  await chrome.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await chrome.ev("window.dispatchEvent(new Event('online'))");
  await esperarFilaVazia(chrome, 90000);
  await conferir("cenário 3");
});
