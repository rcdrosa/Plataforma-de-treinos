// Item 1 (M-20261230-01): «treino concluído que some». Reprodução PELA TELA, em modo nuvem, com a nuvem falsa COM
// ESTADO como servidor local (tests/helpers/nuvem-falsa-servidor.mjs): várias abas do mesmo navegador e dois
// navegadores (perfis separados = localStorage separado, como o Chrome e o Firefox do Ricardo) contra a MESMA nuvem.
// Dados de teste são de demonstração (nomes inventados); nada toca o Supabase real.
// Em cada passo confere, na TELA/armazenamento local e na NUVEM FALSA: registro de treinos, frequência, ciclos do
// plano (completed), XP, conquistas e cargas; e se algum registro do histórico ganhou deleted_at sem exclusão.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { writeFile, mkdir } from "node:fs/promises";
import { appendFileSync } from "node:fs";
const PROGRESSO = process.env.TERRA_PROGRESSO;
const marca = (texto) => { if (PROGRESSO) appendFileSync(PROGRESSO, `${new Date().toISOString()} ${texto}\n`); };
const { iniciarNuvemFalsa } = await import("./helpers/nuvem-falsa-servidor.mjs");
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } }); // nuvem não vazia (como a real): sem envio inicial
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");

let appUrl, pararApp = async () => {};
const navegadores = [];
const tabela = [];
const SAIDA = process.env.TERRA_SAIDA_TREINO_SOME;
// TERRA_REPRODUZIR_PERDA=1: roda o cenário no código ANTIGO só para registrar o que acontece (sem as afirmações do eco)
const REPRODUZIR = process.env.TERRA_REPRODUZIR_PERDA === "1"; // pasta (dentro de docs/) para a tabela passo × painel

before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => {
  for (const n of navegadores) await n.fechar().catch(() => {});
  await pararApp(); await nuvem.parar();
  if (SAIDA) { await mkdir(SAIDA, { recursive: true }); await writeFile(`${SAIDA}/tabela-passos.json`, JSON.stringify({ tabela, medicoes, eventos: nuvem.estado.eventos }, null, 2)); }
});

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

/** Aluno em aba própria: PIN, treino de hoje, todos os blocos, Finalizar, confirmar. */
async function concluirTreino(s, alunoId, { cafe = false } = {}) {
  await s.ir(url(`aluno/${alunoId}`));
  await s.pin(PIN_ALUNO);
  await s.esperar("document.querySelector('.profile-tabs')!==null", 60000);
  const eco = await medirGravacoes(`perfil do aluno aberto (${s.rotulo})`, [s, ...abasAbertas.filter((x) => x !== s)]);
  // em repouso (só o perfil aberto), nenhuma aba regrava sem parar: mais de 20 gravações de uma chave em 4 s é eco entre abas
  if (!REPRODUZIR) for (const linha of eco.abas) for (const [chave, n] of Object.entries(linha.gravacoes)) assert.ok(n <= 20, `eco entre abas: ${linha.aba} gravou ${chave} ${n} vezes em 4 s, em repouso`);
  const antes = ((await s.lido("terra-historico-treinos"))?.[alunoId] || []).length;
  await s.clicar("document.querySelector('.profile-tabs button[data-tab=training]')", "aba Treino");
  await s.esperar("document.querySelector('.block-complete-button')!==null", 60000);
  await s.ev("[...document.querySelectorAll('.block-complete-button[aria-pressed=false]')].forEach(b=>b.click());true");
  await s.clicarBotao("Finalizar treino");
  await s.esperar("document.querySelector('.workout-completion-confirmation')!==null", 30000);
  if (cafe) {
    const caixa = "[...document.querySelectorAll('.workout-beverage-option')].find(l=>l.textContent.includes('Tomei caf'))?.querySelector('input')";
    await s.clicar(caixa, "Tomei café");
    await s.esperar(`${caixa}?.checked===true`, 10000);
  }
  await s.clicar("document.querySelector('.workout-completion-confirmation button.primary')", "Concluir treino");
  await s.esperar(`((JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}'))[${JSON.stringify(alunoId)}]||[]).length===${antes + 1}`, 30000);
  // 1.4: o diagnóstico permanente aparece no console da aba (e vai para o relato de erro)
  const inicio = Date.now();
  while (!s.consoleLinhas.some((l) => l.includes("[diagnóstico] conclusão")) && Date.now() - inicio < 10000) await new Promise((r) => setTimeout(r, 100));
  const linha = s.consoleLinhas.find((l) => l.includes("[diagnóstico] conclusão"));
  marca(`diagnóstico: ${linha}`);
  assert.match(linha || "", /histórico sim, plano sim, frequência sim, xp sim/, "diagnóstico da conclusão no console");
}

const abasAbertas = [];
const compartilhado = {};
const medicoes = [];
/** Mede gravações no localStorage por chave em cada aba numa janela de 4 s (medição, não espera de condição). */
async function medirGravacoes(rotulo, abas, janelaMs = 4000) {
  const ler = async () => Promise.all(abas.map((a) => a.ev("({g:{...(window.__gravacoes||{})},heap:performance.memory?performance.memory.usedJSHeapSize:null})").catch(() => null)));
  const antes = await ler();
  await new Promise((r) => setTimeout(r, janelaMs));
  const depois = await ler();
  const linha = { rotulo, janelaMs, abas: abas.map((a, i) => {
    const d = {};
    for (const [k, v] of Object.entries(depois[i]?.g || {})) { const n = v - (antes[i]?.g?.[k] || 0); if (n) d[k] = n; }
    return { aba: a.rotulo, gravacoes: d, heapMB: depois[i]?.heap ? Math.round(depois[i].heap / 1e6) : null };
  }) };
  medicoes.push(linha);
  marca(`medição ${rotulo}: ${JSON.stringify(linha.abas)}`);
  return linha;
}
/** Espera o motor desta aba terminar de enviar (fila vazia) — condição, não pausa. */
async function esperarFilaVazia(a, ms = 20000) {
  await a.esperar("(()=>{const f=JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}');return !(f.pending||[]).length})()", ms);
}
/** Espera N atualizações periódicas (30 s) ou de foco chegarem à nuvem falsa (leituras de versões). */
async function esperarAtualizacoes(n, ms = 120000) {
  const conta = () => nuvem.estado.eventos.filter((e) => e.tipo === "abertura-ou-leitura" && /select=key%2Cversion|select=key,version/.test(e.caminho || "")).length;
  const alvo = conta() + n, inicio = Date.now();
  while (conta() < alvo) { if (Date.now() - inicio > ms) throw Error(`esperei ${n} atualizações da nuvem`); await new Promise((r) => setTimeout(r, 200)); }
}

/** Painéis que a conclusão alimenta: no armazenamento desta aba (o que a tela lê) e na nuvem falsa. */
async function painel(passo, a, alunoId) {
  const local = {
    historico: ((await a.lido("terra-historico-treinos"))?.[alunoId] || []).map((x) => x.id),
    frequencia: ((await a.lido("terra-registro-frequencia"))?.[alunoId] || []).length,
    ciclos: ((await a.lido("terra-planos-ciclo"))?.[alunoId]?.completed || []).length,
    xp: (await a.lido("terra-alunos"))?.find((x) => x.id === alunoId)?.xpTotal ?? null,
    conquistas: ((await a.lido("terra-conquistas-inventario-v1"))?.inventories || (await a.lido("terra-conquistas-inventario-v1"))?.items || []).length ?? 0,
    cargas: Object.keys((await a.lido("terra-exercicios-cargas"))?.[alunoId] || {}).length,
  };
  const docNuvem = (k) => nuvem.documento(k)?.value;
  const ativas = nuvem.linhas().filter((r) => !r.deleted_at && r.practitioner_id === alunoId).map((r) => r.id);
  const apagadas = nuvem.apagadas().map((r) => r.id);
  const remoto = {
    historico: ativas,
    apagadas,
    frequencia: (docNuvem("terra-registro-frequencia")?.[alunoId] || []).length,
    ciclos: (docNuvem("terra-planos-ciclo")?.[alunoId]?.completed || []).length,
    xp: (docNuvem("terra-alunos") || []).find((x) => x.id === alunoId)?.xpTotal ?? null,
    cargas: Object.keys(docNuvem("terra-exercicios-cargas")?.[alunoId] || {}).length,
  };
  // a tela do aluno: registro de treinos e frequência (quando a aba está no perfil do aluno)
  const tela = await a.ev("(()=>{const t=document.body.innerText;return {registros:(t.match(/Registro de treinos/g)||[]).length}})()").catch(() => null);
  tabela.push({ passo, aba: a.rotulo, local, nuvem: remoto, tela });
  return { local, remoto };
}

test("reprodução pela tela: admin cadastra, aluno conclui em aba nova, admin abre de novo em outra aba, 2ª conclusão", { timeout: 1_200_000 }, async () => {
  const A = await abrirNavegador({ rotulo: "chrome", scriptSessao: nuvem.scriptSessao, limparMedidas: REPRODUZIR });
  navegadores.push(A);
  const adm = A.abaInicial;
  abasAbertas.push(adm);
  marca("entrar admin");
  await entrarAdministrador(adm, { primeiraVez: true });
  marca("exercicio");
  await cadastrarExercicio(adm, "Agachamento demonstração");
  marca("treino");
  await criarTreino(adm, "Treino para testar", "Agachamento demonstração");
  marca("aluno");
  const alunoId = await cadastrarAluno(adm, NOME);
  marca("prescrever");
  await prescrever(adm, alunoId, "Treino para testar", 6);
  compartilhado.alunoId = alunoId; compartilhado.A = A;
  marca("fila admin");
  await esperarFilaVazia(adm);
  await painel("1. prescrito (admin)", adm, alunoId);

  marca("aba s1");
  await medirGravacoes("admin sozinho, em repouso", [adm]);
  const s1 = await A.novaAba();
  abasAbertas.push(s1);
  marca("concluir 1");
  await concluirTreino(s1, alunoId);
  await esperarFilaVazia(s1);
  const p2 = await painel("2. 1ª conclusão (aba do aluno)", s1, alunoId);
  assert.equal(p2.local.historico.length, 1, "1 registro no navegador");
  assert.equal(p2.remoto.historico.length, 1, "1 registro na nuvem (envio agendado, sem recarregar)");
  // A2 (iv): aluna NOVA cadastrada pela tela (não demo, não isTestData): a 1ª conclusão cria a ativação ancorada nela
  const perfilNovo = (await s1.lido("terra-alunos")).find((x) => x.id === alunoId);
  assert.notEqual(perfilNovo.isTestData, true, "aluna comum, não perfil de teste");
  const conquistasDe = async (aba) => {
    const ativacao = ((await aba.lido("terra-conquistas-ativacoes-v1"))?.activations || []).find((x) => x.practitionerId === alunoId) || null;
    const inventario = ((await aba.lido("terra-conquistas-inventario-v1"))?.inventories || []).find((x) => x.practitionerId === alunoId) || null;
    return { ativacao, temInventario: Boolean(inventario), itens: (inventario?.items || []).map((x) => x.definitionId).sort() };
  };
  const primeira = ((await s1.lido("terra-historico-treinos"))[alunoId] || [])[0];
  await s1.esperar(`((JSON.parse(localStorage.getItem('terra-conquistas-inventario-v1')||'{}').inventories||[]).some(x=>x.practitionerId===${JSON.stringify(alunoId)})`, 30000).catch(() => {});
  const c1 = await conquistasDe(s1);
  marca(`A2 (iv) 1ª conclusão: ativação ${JSON.stringify(c1.ativacao)} itens ${JSON.stringify(c1.itens)}`);
  console.log("A2 (iv) depois da 1ª conclusão:", JSON.stringify(c1));
  assert.equal(c1.ativacao?.activationWorkoutEntryId, primeira.id, "a ativação aponta para a 1ª conclusão");
  assert.equal(c1.ativacao?.activationCivilDate, primeira.date);
  // (o que a 1ª conclusão rende fica na saída: sem café, pode ser nenhuma; o inventário é avaliado a partir da âncora)

  marca("foco admin");
  await adm.focar();
  await esperarAtualizacoes(1);
  await painel("3. volta à aba do admin (foco + atualização)", adm, alunoId);

  marca("aba s2");
  const s2 = await A.novaAba();
  abasAbertas.push(s2);
  marca("concluir 2");
  await concluirTreino(s2, alunoId, { cafe: true });
  await esperarFilaVazia(s2);
  const p4 = await painel("4. 2ª conclusão (outra aba nova)", s2, alunoId);
  // A2 (iv): a 2ª conclusão (com «Tomei café») amplia o inventário; a âncora continua na 1ª
  await s2.esperar(`(((JSON.parse(localStorage.getItem('terra-conquistas-inventario-v1')||'{}').inventories||[]).find(x=>x.practitionerId===${JSON.stringify(alunoId)})||{}).items||[]).length>${c1.itens.length}`, 30000).catch(() => {});
  const c2 = await conquistasDe(s2);
  marca(`A2 (iv) 2ª conclusão: ativação ${JSON.stringify(c2.ativacao)} itens ${JSON.stringify(c2.itens)}`);
  console.log("A2 (iv) depois da 2ª conclusão:", JSON.stringify(c2));
  assert.equal(c2.ativacao?.activationWorkoutEntryId, primeira.id, "a âncora não muda na 2ª conclusão");
  assert.ok(c2.itens.length > c1.itens.length, "a 2ª conclusão amplia o inventário");
  assert.ok(c2.itens.includes("achievement-coffee-workouts-v1"), "a conquista do café (contada desde a âncora) entrou");
  for (const item of c1.itens) assert.ok(c2.itens.includes(item), `conquista da 1ª conclusão continua: ${item}`);
  await adm.focar(); await adm.recarregar();
  await esperarFilaVazia(adm);
  const p5 = await painel("5. admin recarregado", adm, alunoId);

  for (const p of [p4, p5]) {
    assert.equal(p.local.historico.length, 2, "2 registros no navegador");
    assert.equal(p.remoto.historico.length, 2, "2 registros na nuvem");
    assert.equal(p.remoto.ciclos, 2, "plano com 2 sessões concluídas na nuvem");
    assert.equal(p.remoto.frequencia, 2, "frequência com 2 dias na nuvem");
  }
  assert.deepEqual(nuvem.apagadas(), [], "nenhum registro marcado como apagado sem exclusão do usuário");
});

/** Nada na nuvem falsa foi marcado como apagado (ninguém excluiu registro pela tela neste teste). */
function semApagados(passo) {
  assert.deepEqual(nuvem.apagadas().map((r) => r.id), [], `${passo}: registro marcado como apagado na nuvem sem exclusão do usuário`);
  // e nenhum PEDIDO de apagar (mesmo que a linha não fosse achada)
  assert.deepEqual(nuvem.estado.eventos.filter((e) => e.tipo === "apagar-historico").map((e) => e.ids.join(",")), [], `${passo}: pedido de apagar registro sem exclusão do usuário`);
}
const ativasDoAluno = (id) => nuvem.linhas().filter((r) => !r.deleted_at && r.practitioner_id === id).length;

test("1.5b dois navegadores (localStorage separado) contra a mesma nuvem: conclusões, recargas em várias ordens, foco e atualização de 30 s não apagam registro", { timeout: 1_200_000 }, async () => {
  const { alunoId, A } = compartilhado;
  assert.ok(alunoId && A, "o teste anterior preparou aluno, treino e prescrição");
  const admA = abasAbertas[0];
  const B = await abrirNavegador({ rotulo: "firefox", scriptSessao: nuvem.scriptSessao });
  navegadores.push(B);
  const admB = B.abaInicial;
  abasAbertas.push(admB);
  marca("B: entrar admin");
  await entrarAdministrador(admB, { primeiraVez: false });
  let total = ativasDoAluno(alunoId);
  compartilhado.B = B; compartilhado.admB = admB;
  await painel("B1. 2º navegador abre o admin", admB, alunoId); semApagados("B1");

  // conclui no navegador A (aba nova), com o B parado com o estado de antes
  const s3 = await A.novaAba(); abasAbertas.push(s3);
  marca("A: concluir 3");
  await concluirTreino(s3, alunoId); await esperarFilaVazia(s3); total += 1;
  await painel("B2. 3ª conclusão no navegador A", s3, alunoId); semApagados("B2");
  assert.equal(ativasDoAluno(alunoId), total);

  // 01:19 a 01:23: logo depois da conclusão, uma abertura de página no MESMO navegador envia o que tem
  const p = await A.novaAba(url("entrar/administrador")); abasAbertas.push(p);
  await p.pin(PIN_ADMIN); await p.esperar("document.querySelector('.admin-tabs')!==null", 120000); await esperarFilaVazia(p);
  await painel("B3. abertura de página no navegador A logo depois (sequência 01:19–01:23)", p, alunoId); semApagados("B3");

  // volta ao B: foco e atualização de 30 s; depois recarrega B e então A (ordem 1)
  await admB.focar(); await esperarAtualizacoes(1);
  await painel("B4. foco no navegador B + atualização", admB, alunoId); semApagados("B4");
  await admB.recarregar(); await admB.esperar("document.querySelector('.admin-tabs')!==null||document.querySelector('.keypad')!==null", 120000); await esperarFilaVazia(admB);
  await admA.recarregar(); await admA.esperar("document.querySelector('.admin-tabs')!==null||document.querySelector('.keypad')!==null", 120000); await esperarFilaVazia(admA);
  await painel("B5. recarrega B, depois A", admB, alunoId); semApagados("B5");
  assert.equal(((await admB.lido("terra-historico-treinos"))?.[alunoId] || []).length, total, "o navegador B recebeu todas as conclusões");

  // conclui no navegador B; A parado; recarrega A e então B (ordem 2), com foco trocado
  const sB = await B.novaAba(); abasAbertas.push(sB);
  marca("B: concluir 4");
  await concluirTreino(sB, alunoId); await esperarFilaVazia(sB); total += 1;
  await painel("B6. 4ª conclusão no navegador B", sB, alunoId); semApagados("B6");
  await admA.focar(); await esperarAtualizacoes(2);
  await painel("B7. foco no navegador A + 2 atualizações", admA, alunoId); semApagados("B7");
  await admA.recarregar(); await esperarFilaVazia(admA);
  await admB.recarregar(); await esperarFilaVazia(admB);
  await s3.focar(); await s3.recarregar(); await esperarFilaVazia(s3);
  await painel("B8. recarrega A, depois B, depois a aba do aluno no A", s3, alunoId); semApagados("B8");
  assert.equal(ativasDoAluno(alunoId), total, "todas as conclusões continuam ativas na nuvem");
  for (const aba of [admA, admB, s3]) assert.equal(((await aba.lido("terra-historico-treinos"))?.[alunoId] || []).length, total, `${aba.rotulo} tem todas as conclusões`);
  const nuvemPlano = nuvem.documento("terra-planos-ciclo")?.value?.[alunoId]?.completed?.length;
  const nuvemFreq = nuvem.documento("terra-registro-frequencia")?.value?.[alunoId]?.length;
  assert.equal(nuvemPlano, total, "plano na nuvem conta todas as conclusões");
  assert.equal(nuvemFreq, total, "frequência na nuvem conta todas as conclusões");
});

// A1 (M-20261230-02): a nuvem só apaga por exclusão explícita. Aqui uma aba antiga do navegador A regrava o histórico
// SEM a última conclusão (como o eco entre abas fazia em 30/12) e uma página é aberta logo depois (01:23:03): nada
// pode ganhar deleted_at e a conclusão volta. Depois o Mestre, em acesso assistido no navegador B, exclui UM registro
// pela tela (2 etapas, «excluir» digitado): só ele é apagado na nuvem, e não volta em nenhum dos dois navegadores.
test("A1 dois navegadores: histórico regravado sem a conclusão não apaga na nuvem; exclusão pela tela apaga só o registro pedido", { timeout: 1_200_000 }, async () => {
  const { alunoId, A, B, admB } = compartilhado;
  assert.ok(alunoId && A && B && admB, "os testes anteriores prepararam os dois navegadores");
  const admA = abasAbertas[0];
  // só a aba do admin fica aberta no navegador A: as outras abas (com o histórico inteiro na memória) regravariam o
  // histórico completo ao receber o aviso de mudança, e a regravação velha não chegaria à abertura de página
  for (const aba of abasAbertas.filter((x) => x.rotulo.startsWith("chrome#") && x !== admA)) await aba.fechar();
  abasAbertas.splice(0, abasAbertas.length, ...abasAbertas.filter((x) => !x.rotulo.startsWith("chrome#") || x === admA));
  const total = ativasDoAluno(alunoId);
  const guardado = await admA.lido("terra-historico-treinos");
  // a conclusão que este navegador SABE estar na nuvem (está na base guardada dele), como a de 01:19:37 de 30/12
  const base = await admA.lido("terra-nuvem-base-v1");
  const ultima = [...guardado[alunoId]].reverse().find((x) => base?.history && Object.hasOwn(base.history, x.id))?.id;
  assert.ok(ultima, "há uma conclusão conhecida pela base deste navegador");
  // o histórico de antes da última conclusão é regravado direto no localStorage (sem passar pela fachada) no instante
  // em que uma página nova abre, antes de o site carregar (como a aba antiga de 30/12, logo antes da abertura de 01:23:03)
  const semUltima = { ...guardado, [alunoId]: guardado[alunoId].filter((x) => x.id !== ultima) };
  marca("A1: abertura de página com o histórico regravado sem a última conclusão");
  const p = await A.novaAba(); abasAbertas.push(p);
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `if(!sessionStorage.getItem('__a1')){sessionStorage.setItem('__a1','1');localStorage.setItem('terra-historico-treinos',${JSON.stringify(JSON.stringify(semUltima))});}` });
  await p.ir(url("entrar/administrador"));
  await p.pin(PIN_ADMIN); await p.esperar("document.querySelector('.admin-tabs')!==null", 120000); await esperarFilaVazia(p);
  await painel("A1-1. abertura de página depois de uma aba regravar o histórico sem a última conclusão", p, alunoId);
  semApagados("A1-1");
  await p.esperar(`((JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}'))[${JSON.stringify(alunoId)}]||[]).some(x=>x.id===${JSON.stringify(ultima)})`, 60000);
  // quem trouxe de volta (o motor, com «[nuvem] registro restaurado da nuvem», ou outra aba): fica na saída do teste
  console.log("A1-1 console [nuvem]:", p.consoleLinhas.filter((l) => l.includes("[nuvem]")).join(" | "));
  assert.equal(ativasDoAluno(alunoId), total);

  // exclusão explícita pela tela, no navegador B (Mestre em acesso assistido na tela de PIN do aluno)
  const sB = await B.novaAba(url(`aluno/${alunoId}`)); abasAbertas.push(sB);
  await sB.esperar("document.querySelector('.assisted-master-entry input')!==null", 60000);
  for (const [i, d] of [...PIN_ADMIN].entries()) { await sB.ev(`(()=>{const el=document.querySelectorAll('.assisted-master-entry input')[${i}];if(!el)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(d)});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`); await new Promise((r) => setTimeout(r, 100)); }
  await sB.esperar("document.querySelector('.profile-tabs')!==null", 60000);
  await sB.clicar("document.querySelector('.profile-tabs button[data-tab=history]')", "aba Registros");
  await sB.clicarBotao("Excluir registro");
  await sB.esperar("document.querySelector('.history-delete-modal')!==null");
  await sB.clicarBotao("Continuar", "document.querySelector('.history-delete-modal')");
  await sB.preencher(".history-delete-modal .confirmation-word input", "excluir");
  await sB.clicarBotao("Excluir definitivamente", "document.querySelector('.history-delete-modal')");
  await sB.esperar(`((JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}'))[${JSON.stringify(alunoId)}]||[]).length===${total - 1}`, 30000);
  await esperarFilaVazia(sB);
  const restantes = ((await sB.lido("terra-historico-treinos"))[alunoId] || []).map((x) => x.id);
  const excluido = guardado[alunoId].map((x) => x.id).find((id) => !restantes.includes(id));
  const inicio = Date.now();
  while (!nuvem.apagadas().length && Date.now() - inicio < 20000) await new Promise((r) => setTimeout(r, 100));
  await painel("A1-2. Mestre exclui um registro pela tela no navegador B", sB, alunoId);
  assert.deepEqual(nuvem.apagadas().map((r) => r.id), [excluido], "só o registro excluído pela tela ganha deleted_at");
  assert.deepEqual(await sB.ev("(JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}').exclusoesHistorico||[])"), [], "confirmada na nuvem, a exclusão sai da lista");

  // ninguém ressuscita o excluído: recarrega A (que ainda o tinha) e depois B
  await admA.focar(); await admA.recarregar(); await esperarFilaVazia(admA);
  await admA.esperar(`!((JSON.parse(localStorage.getItem('terra-historico-treinos')||'{}'))[${JSON.stringify(alunoId)}]||[]).some(x=>x.id===${JSON.stringify(excluido)})`, 60000);
  await admB.focar(); await admB.recarregar(); await esperarFilaVazia(admB);
  await painel("A1-3. recarrega A e depois B", admB, alunoId);
  assert.deepEqual(nuvem.apagadas().map((r) => r.id), [excluido]);
  assert.equal(ativasDoAluno(alunoId), total - 1);
  for (const aba of [admA, admB]) assert.equal(((await aba.lido("terra-historico-treinos"))?.[alunoId] || []).length, total - 1, `${aba.rotulo} sem o excluído e com todo o resto`);
});
