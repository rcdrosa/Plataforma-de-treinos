// Planeta Terrinha, administração: os relatos de 23/12/2026 no navegador de verdade, com o Supabase FALSO por HTTP
// (nada sai para a rede; as tabelas kids_* ficam na memória do teste: tests/helpers/kids-postgrest-falso.mjs).
//   5. Resumo de <nome> (02:53): os cinco números acima do histórico, das mesmas linhas; sem sessão, zeros e "Ainda não
//      jogou.";
//   6. Excluir treino (02:27): uma confirmação não exclui; Não e Esc cancelam; duas confirmações excluem (arquivam); o
//      treino que está numa fila continua recusado depois delas.
//   7. Exercícios aposentados (02:29): seção própria; excluir de vez com duas confirmações; recusado em treino ativo;
//   8. Criança (02:23): arquivar (some de Quem joga, avisos e lista); Arquivadas com resumo; excluir de vez com o nome
//      digitado (apaga histórico, fila e partida); voltar a ativas; 8b. sem o 007: faixa e botões desligados.
// Com TERRA_CAPTURAS=<pasta> grava as capturas.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://teste-terra.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { connectBrowser, startViteApp } = await import("./helpers/browser.mjs");
const { ligarSupabaseFalso, semearSessao } = await import("./helpers/supabase-falso-http.mjs");
const { criarKidsFalso } = await import("./helpers/kids-postgrest-falso.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => {
  const app = await startViteApp(); appUrl = app.url; stopApp = app.stop;
  b = await connectBrowser("terra-kids-admin-ajustes-");
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
});
after(async () => { await b?.close(); await stopApp(); });

const js = (v) => JSON.stringify(v);
const existe = (sel) => `document.querySelector(${js(sel)})!==null`;
const clicar = async (sel) => assert.ok(await b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});if(!el||el.disabled)return false;el.click();return true})()`), `clicar ${sel}`);
const ligado = (sel) => b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});return Boolean(el&&!el.disabled)})()`);
const digitar = (sel, valor) => b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');d.set.call(el,${js(valor)});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
const textoDe = (sel) => b.evaluate(`(document.querySelector(${js(sel)})||{}).innerText||''`);
const esc = () => b.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");

async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  const esconder = "[...document.body.querySelectorAll('*')].filter(el=>!el.closest('.kj-tela,.kj-ad-modal')&&getComputedStyle(el).position==='fixed')";
  await b.evaluate(`${esconder}.forEach(el=>{el.dataset.capturaEscondido=el.style.visibility||'-';el.style.visibility='hidden'})`);
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await b.evaluate("document.querySelectorAll('[data-captura-escondido]').forEach(el=>{el.style.visibility=el.dataset.capturaEscondido==='-'?'':el.dataset.capturaEscondido;delete el.dataset.capturaEscondido})");
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

async function abrirAdmin() {
  await b.navigate(appUrl);
  await b.waitFor(`document.querySelectorAll('.al-card').length===3||${existe("[data-kids=pin-ricardo] input")}`, 90000);
  if (!(await b.evaluate(existe("[data-kids=pin-ricardo] input")))) {
    await clicar("[data-modulo=kids] button");
    await b.waitFor(existe("[data-kids=pin-ricardo] input"), 90000);
  }
  for (let i = 0; i < 4; i += 1) {
    await b.evaluate(`(()=>{const el=document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}];const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,'0');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    if (i < 3) await b.waitFor(`document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}].value==='0'`);
  }
  await b.waitFor(`${existe("[data-kids=admin]")}&&document.querySelector('[data-kids=admin]').dataset.com006!==''`, 60000);
}
const aba = async (id) => { await clicar(`[data-aba-admin=${id}]`); await b.waitFor(existe(`[data-kids=aba-${id}]`)); };
const abrirCrianca = async (nome) => { await clicar(`[data-kids=item-crianca][data-crianca=${js(nome)}]`); await b.waitFor(existe(`[data-kids=fila][data-crianca=${js(nome)}]`), 30000); };

// ---- dados de demonstração
const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ANA = ID(101), BETO = ID(102);
const EX_AGACHA = ID(201), EX_PULO = ID(202);
const T_SOLTO = ID(301), T_FILA = ID(302);
const item = (id, nome, quantidade = 10) => ({ exercicio_id: id, nome, medida: "repeticoes", quantidade });
const sessao = (n, crianca, resultado, tempo, monstros, baus, figurinha, dia) => ({
  id: ID(400 + n), praticante_id: crianca, treino_id: T_SOLTO, temporada: 1, resultado, fila_item_id: null,
  inicio: `2026-12-${dia}T10:00:00.000Z`, fim: `2026-12-${dia}T10:30:00.000Z`, tempo_ativo_s: tempo,
  monstros_derrotados: monstros, baus_abertos: baus, figurinha, missao: { treino: { nome: "Treino solto" } },
});
function dadosDemo() {
  return {
    kids_praticantes: [
      { id: ANA, nome: "Ana", personagem: "unicornio", temporada: 1 },
      { id: BETO, nome: "Beto", personagem: "unicornio-azul", temporada: 1 },
    ],
    kids_exercicios: [
      { id: EX_AGACHA, nome: "Agachamento", medida: "repeticoes", aposentado: false },
      { id: EX_PULO, nome: "Pulo", medida: "repeticoes", aposentado: false },
    ],
    kids_treinos: [
      { id: T_SOLTO, nome: "Treino solto", nevoa: 15, arquivado: false, itens: [item(EX_AGACHA, "Agachamento")] },
      { id: T_FILA, nome: "Treino da fila", nevoa: 15, arquivado: false, itens: [item(EX_AGACHA, "Agachamento"), item(EX_PULO, "Pulo")] },
    ],
    kids_filas: [{ crianca_id: ANA, itens: [{ id: ID(501), treino_id: T_FILA }], versao: 1 }],
    kids_sessoes: [
      sessao(1, ANA, "concluida", 1800, 2, 3, true, "20"),
      sessao(2, ANA, "abandonada", 900, 1, 1, false, "21"),
      sessao(3, ANA, "concluida", 5400, 1, 2, false, "22"),
    ],
    kids_partidas_salvas: [],
  };
}

test("5. Resumo de <nome>: cinco números acima do histórico, das mesmas linhas; sem sessão, zeros e 'Ainda não jogou.'", async () => {
  const kids = criarKidsFalso({ linhas: dadosDemo() });
  await ligarSupabaseFalso(b, { kids });
  await semearSessao(b);
  await abrirAdmin();
  await aba("criancas");
  await abrirCrianca("Ana");
  await b.waitFor(existe("[data-kids=resumo]"), 30000);
  assert.match(await textoDe("[data-kids=resumo] h3"), /Resumo de Ana/);
  const numeros = await b.evaluate("['treinos','tempo','monstros','baus','figurinhas'].map(k=>document.querySelector('[data-kids=resumo-'+k+']').innerText)");
  // 2 concluídas (a abandonada só conta no tempo): 1800+900+5400 s = 2 h 15 min; monstros 2+1; baús 3+2; 1 figurinha
  assert.deepEqual(numeros, ["2", "2 h 15 min", "3", "5", "1"]);
  assert.equal(await b.evaluate("document.querySelectorAll('[data-kids=linha-historico]').length"), 3, "o histórico tem as mesmas 3 linhas");
  assert.equal(await b.evaluate("Boolean(document.querySelector('[data-kids=resumo]').compareDocumentPosition(document.querySelector('[data-kids=historico]'))&Node.DOCUMENT_POSITION_FOLLOWING)"), true, "o resumo vem acima do histórico");
  assert.equal(await b.evaluate(existe("[data-kids=resumo-vazio]")), false);
  await capturar("resumo-ana.png");

  await abrirCrianca("Beto");
  await b.waitFor(`document.querySelector('[data-kids=resumo] h3')?.innerText.includes('Beto')`, 30000);
  const zeros = await b.evaluate("['treinos','tempo','monstros','baus','figurinhas'].map(k=>document.querySelector('[data-kids=resumo-'+k+']').innerText)");
  assert.deepEqual(zeros, ["0", "0 min", "0", "0", "0"]);
  assert.match(await textoDe("[data-kids=resumo-vazio]"), /Ainda não jogou\./);
});

test("6. Excluir treino: uma confirmação não exclui; Não e Esc cancelam; duas excluem; o da fila continua recusado", async () => {
  const kids = criarKidsFalso({ linhas: dadosDemo() });
  await ligarSupabaseFalso(b, { kids });
  await semearSessao(b);
  await abrirAdmin();
  await aba("treinos");
  const patches = () => kids.pedidos.filter((p) => p.startsWith("PATCH kids_treinos")).length;
  await clicar("[data-kids=cartao-treino][data-treino='Treino solto']");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value==='Treino solto'");

  // 1ª confirmação e "Não": nada muda
  await clicar("[data-kids=excluir-treino]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='1']"));
  assert.match(await textoDe("[data-kids=confirmar-texto]"), /Excluir o treino Treino solto\?/);
  assert.equal(await b.evaluate("document.activeElement?.dataset.kids"), "confirmar-nao", "o foco começa no Não (nenhuma tecla confirma)");
  await clicar("[data-kids=confirmar-nao]");
  await b.waitFor(`!(${existe("[data-kids=confirmar-duas]")})`);
  // 1ª confirmação aceita, a 2ª cancelada com Esc: nada muda
  await clicar("[data-kids=excluir-treino]");
  await clicar("[data-kids=confirmar-sim]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='2']"));
  assert.match(await textoDe("[data-kids=confirmar-texto]"), /Tem certeza\? O treino sai da lista e das escolhas; o histórico das crianças fica guardado/);
  await capturar("excluir-treino-passo-2.png");
  await esc();
  await b.waitFor(`!(${existe("[data-kids=confirmar-duas]")})`);
  assert.equal(patches(), 0, "uma confirmação só não grava nada");
  assert.equal(kids.tabelas.kids_treinos.find((t) => t.id === T_SOLTO).arquivado, false);

  // as duas: exclui (arquiva); duplo clique no último Sim grava uma vez
  await clicar("[data-kids=excluir-treino]");
  await clicar("[data-kids=confirmar-sim]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='2']"));
  await b.evaluate("(()=>{const el=document.querySelector('[data-kids=confirmar-sim-final]');el.click();el.click();})()");
  await b.waitFor("document.querySelector('[data-kids=gravacao-excluir-treino]')?.dataset.estado==='salvo'", 30000);
  assert.equal(kids.tabelas.kids_treinos.find((t) => t.id === T_SOLTO).arquivado, true);
  assert.equal(patches(), 1, "duplo clique: uma gravação");
  await b.waitFor(`!(${existe("[data-kids=cartao-treino][data-treino='Treino solto']")})`, 30000);

  // o da fila: depois das duas confirmações, a recusa de antes
  await clicar("[data-kids=cartao-treino][data-treino='Treino da fila']");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value==='Treino da fila'");
  await clicar("[data-kids=excluir-treino]");
  await clicar("[data-kids=confirmar-sim]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='2']"));
  await clicar("[data-kids=confirmar-sim-final]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-excluir-treino]')?.dataset.estado==='erro'", 30000);
  assert.match(await textoDe("[data-kids=gravacao-excluir-treino]"), /Não dá para excluir: está na fila de Ana/);
  assert.equal(kids.tabelas.kids_treinos.find((t) => t.id === T_FILA).arquivado, false);
});

// ---- itens 7 e 8 (com o 007 na nuvem falsa, salvo o teste "sem o 007")
const rpcs = (kids, nome) => kids.pedidos.filter((p) => p === `RPC ${nome}`).length;
const textos = (sel) => b.evaluate(`[...document.querySelectorAll(${js(sel)})].map(x=>x.dataset.crianca||x.dataset.exercicio||x.innerText.trim())`);

test("7. Exercícios: a lista mostra só os ativos; 'Aposentados (N)'; excluir de vez pede duas confirmações; em treino ativo é recusado (diz qual)", async () => {
  const d = dadosDemo();
  d.kids_exercicios.find((e) => e.id === EX_PULO).aposentado = true; // está no "Treino da fila" (não arquivado)
  d.kids_exercicios.push({ id: ID(203), nome: "Polichinelo", medida: "repeticoes", aposentado: true }); // em nenhum treino
  const kids = criarKidsFalso({ linhas: d });
  await ligarSupabaseFalso(b, { kids });
  await semearSessao(b);
  await abrirAdmin();
  await aba("exercicios");
  await b.waitFor(existe("[data-kids=aposentados]"), 30000);
  assert.deepEqual(await textos("[data-kids=aba-exercicios] > .kj-ad-card:not([data-kids=aposentados]) [data-kids=linha-exercicio]"), ["Agachamento"], "a lista principal: só os ativos");
  assert.match(await textoDe("[data-kids=aposentados] h3"), /Aposentados \(2\)/);
  assert.deepEqual(await textos("[data-kids=aposentados] [data-kids=linha-exercicio]"), ["Polichinelo", "Pulo"]);

  // em treino não arquivado: recusado na hora, dizendo qual; nem abre a confirmação, nem chama o banco
  await clicar("[data-kids=aposentados] [data-exercicio=Pulo] [data-kids=excluir-exercicio]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-excluir-exercicio]')?.dataset.estado==='erro'");
  assert.match(await textoDe("[data-kids=gravacao-excluir-exercicio]"), /Não dá para excluir de vez: Pulo está no treino Treino da fila/);
  assert.equal(await b.evaluate(existe("[data-kids=confirmar-duas]")), false);

  // Polichinelo: 1ª confirmação, "Não" na 2ª: nada
  await clicar("[data-kids=aposentados] [data-exercicio=Polichinelo] [data-kids=excluir-exercicio]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='1']"));
  assert.match(await textoDe("[data-kids=confirmar-texto]"), /Excluir de vez o exercício Polichinelo\? Não dá para desfazer/);
  await clicar("[data-kids=confirmar-sim]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='2']"));
  assert.match(await textoDe("[data-kids=confirmar-texto]"), /Tem certeza\? Os treinos antigos e o histórico guardam o nome e a medida/);
  await clicar("[data-kids=confirmar-nao]");
  await b.waitFor(`!(${existe("[data-kids=confirmar-duas]")})`);
  assert.equal(rpcs(kids, "kids_excluir_exercicio"), 0, "uma confirmação só não apaga");
  // as duas: apaga (uma chamada, mesmo com duplo clique)
  await clicar("[data-kids=aposentados] [data-exercicio=Polichinelo] [data-kids=excluir-exercicio]");
  await clicar("[data-kids=confirmar-sim]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='2']"));
  await capturar("excluir-exercicio-passo-2.png");
  await b.evaluate("(()=>{const el=document.querySelector('[data-kids=confirmar-sim-final]');el.click();el.click();})()");
  await b.waitFor("document.querySelector('[data-kids=gravacao-excluir-exercicio]')?.dataset.estado==='salvo'", 30000);
  assert.equal(rpcs(kids, "kids_excluir_exercicio"), 1);
  assert.equal(kids.tabelas.kids_exercicios.some((e) => e.nome === "Polichinelo"), false);
  await b.waitFor(`document.querySelector('[data-kids=aposentados] h3')?.innerText.includes('(1)')`, 30000);
  // "Voltar a usar": volta para a lista principal
  await clicar("[data-kids=aposentados] [data-exercicio=Pulo] [data-kids=reativar]");
  await b.waitFor(`!(${existe("[data-kids=aposentados]")})`, 30000);
  assert.deepEqual(await textos("[data-kids=linha-exercicio]"), ["Agachamento", "Pulo"]);
});

test("8. Crianças: arquivar (sai de Quem joga, dos avisos e da lista; fica em 'Arquivadas'); excluir de vez só com o nome digitado; voltar a ativas", async () => {
  const d = dadosDemo();
  d.kids_partidas_salvas.push({ crianca_id: ANA, estado: { versao: 1, sessao: { id: ID(999) } }, fila_item_id: ID(501), versao: 1, atualizado_em: "2026-12-23T10:00:00.000Z" });
  const kids = criarKidsFalso({ linhas: d });
  await ligarSupabaseFalso(b, { kids });
  await semearSessao(b);
  await abrirAdmin();
  // antes: a Ana tem aviso no Início (falta 1)
  assert.ok((await textos("[data-kids=aviso] [data-kids=texto-aviso]")).some((t) => /Ana/.test(t)), "antes de arquivar, a Ana aparece nos avisos");
  await aba("criancas");
  await abrirCrianca("Ana");
  // D4 (M-20261231-01): com uma partida salva (outro aparelho pode estar no meio dela), não arquiva: avisa e não grava
  await clicar("[data-kids=arquivar-crianca]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='1']"));
  await clicar("[data-kids=confirmar-sim-final]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-arquivar]')?.dataset.estado==='erro'", 30000);
  assert.equal(await textoDe("[data-kids=gravacao-arquivar]"), "Há uma partida salva de Ana. Termine ou encerre essa partida antes de arquivar.");
  assert.equal(kids.pedidos.filter((p) => p.startsWith("PATCH kids_praticantes")).length, 0, "recusado: nada gravado");
  assert.notEqual(kids.tabelas.kids_praticantes.find((p) => p.id === ANA).arquivado, true);
  await b.evaluate("document.querySelector('[data-kids=gravacao-arquivar]').scrollIntoView({block:'center'});true");
  await capturar("arquivar-recusado-partida-salva.png");
  // a partida é encerrada (estado vazio, como «Descartar» no jogo): agora arquiva
  const partidaDaAna = kids.tabelas.kids_partidas_salvas.find((p) => p.crianca_id === ANA);
  const estadoDaPartida = partidaDaAna.estado;
  partidaDaAna.estado = null;
  await clicar("[data-kids=arquivar-crianca]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='1']"));
  assert.match(await textoDe("[data-kids=confirmar-texto]"), /Arquivar Ana\? Ela sai das escolhas; histórico e fila ficam guardados/);
  assert.equal(await b.evaluate(existe("[data-kids=confirmar-passo]")), false, "arquivar: uma confirmação só");
  await b.evaluate("(()=>{const el=document.querySelector('[data-kids=confirmar-sim-final]');el.click();el.click();})()");
  await b.waitFor(existe("[data-kids=arquivadas] [data-kids=item-arquivada][data-crianca=Ana]"), 30000);
  assert.equal(kids.tabelas.kids_praticantes.find((p) => p.id === ANA).arquivado, true);
  assert.equal(kids.pedidos.filter((p) => p.startsWith("PATCH kids_praticantes")).length, 1, "duplo clique: uma gravação");
  assert.deepEqual(await textos("[data-kids=item-crianca]"), ["Beto"], "sai da lista principal");
  assert.match(await textoDe("[data-kids=arquivadas] h3"), /Arquivadas \(1\)/);
  assert.match(await textoDe("[data-kids=item-arquivada][data-crianca=Ana] [data-kids=resumo-arquivada]"), /2 treinos concluídos · 2 h 15 min de aventura · 3 monstros · 5 baús · 1 figurinha/);
  assert.equal(kids.tabelas.kids_sessoes.filter((s) => s.praticante_id === ANA).length, 3, "histórico fica");
  assert.equal(kids.tabelas.kids_filas.filter((f) => f.crianca_id === ANA).length, 1, "fila fica");
  await capturar("arquivadas.png");
  // não está nos avisos nem no "Quem vai jogar agora?"
  await aba("inicio");
  assert.ok(!(await textos("[data-kids=aviso] [data-kids=texto-aviso]")).some((t) => /Ana/.test(t)), "a Ana saiu dos avisos");
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca]"), 30000);
  assert.deepEqual(await textos("[data-kids=escolha-crianca]"), ["Beto"], "Quem joga: só as ativas");
  await clicar("[data-kids=cancelar-quem-joga]");
  await b.waitFor(`!(${existe("[data-kids=quem-joga]")})`);

  // excluir de vez: mostra o que some; a 2ª só liga com o nome certo. A partida volta a ter estado (dado antigo: criança
  // arquivada antes da regra D4), para o «excluir de vez» mostrar e apagar a partida salva também
  partidaDaAna.estado = estadoDaPartida;
  await aba("criancas");
  await clicar("[data-kids=item-arquivada][data-crianca=Ana] [data-kids=excluir-crianca]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='1']"), 30000);
  assert.match(await textoDe("[data-kids=confirmar-texto]"), /Excluir de vez Ana\? Tudo dela some e não dá para desfazer/);
  assert.deepEqual(await b.evaluate("[...document.querySelectorAll('[data-kids=o-que-some] li')].map(x=>x.innerText)"), ["3 sessões do histórico", "1 treino na fila", "a partida salva (Continuar mais tarde)"]);
  await clicar("[data-kids=confirmar-sim]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='2'] [data-kids=digitar-nome]"));
  // agente cego: "sai" não dizia que é apagado; o 2º passo diz o que é apagado e que não volta
  assert.match(await textoDe("[data-kids=confirmar-texto]"), /Tem certeza\? Tudo de Ana será apagado em todos os aparelhos: histórico, fila e partida salva\. Não dá para desfazer/);
  assert.equal(await ligado("[data-kids=confirmar-sim-final]"), false, "sem nome: desligado");
  await digitar("[data-kids=digitar-nome]", "Beto");
  assert.equal(await ligado("[data-kids=confirmar-sim-final]"), false, "nome errado: desligado");
  await digitar("[data-kids=digitar-nome]", "An");
  assert.equal(await ligado("[data-kids=confirmar-sim-final]"), false, "nome pela metade: desligado");
  await capturar("excluir-crianca-passo-2.png");
  await esc();
  await b.waitFor(`!(${existe("[data-kids=confirmar-duas]")})`);
  assert.equal(rpcs(kids, "kids_excluir_crianca"), 0, "Esc cancela; nada apagado");
  await clicar("[data-kids=item-arquivada][data-crianca=Ana] [data-kids=excluir-crianca]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='1']"), 30000);
  await clicar("[data-kids=confirmar-sim]");
  await b.waitFor(existe("[data-kids=digitar-nome]"));
  await digitar("[data-kids=digitar-nome]", " ana ");
  await b.waitFor("document.querySelector('[data-kids=confirmar-sim-final]')?.disabled===false");
  await clicar("[data-kids=confirmar-sim-final]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-excluir-crianca]')?.dataset.estado==='salvo'||!document.querySelector('[data-kids=arquivadas]')", 30000);
  assert.equal(rpcs(kids, "kids_excluir_crianca"), 1);
  assert.equal(kids.tabelas.kids_praticantes.some((p) => p.id === ANA), false);
  assert.equal(kids.tabelas.kids_sessoes.some((s) => s.praticante_id === ANA), false);
  assert.equal(kids.tabelas.kids_filas.some((f) => f.crianca_id === ANA), false);
  assert.equal(kids.tabelas.kids_partidas_salvas.some((p) => p.crianca_id === ANA), false);
  assert.equal(kids.tabelas.kids_praticantes.some((p) => p.id === BETO), true, "o Beto fica");
  await b.waitFor(`!(${existe("[data-kids=arquivadas]")})`, 30000);

  // voltar a ativas
  await abrirCrianca("Beto");
  await clicar("[data-kids=arquivar-crianca]");
  await b.waitFor(existe("[data-kids=confirmar-sim-final]"));
  await clicar("[data-kids=confirmar-sim-final]");
  await b.waitFor(existe("[data-kids=item-arquivada][data-crianca=Beto]"), 30000);
  await clicar("[data-kids=item-arquivada][data-crianca=Beto] [data-kids=desarquivar]");
  await b.waitFor(existe("[data-kids=item-crianca][data-crianca=Beto]"), 30000);
  assert.equal(kids.tabelas.kids_praticantes.find((p) => p.id === BETO).arquivado, false);
});

test("8b. a nuvem SEM o 007: a faixa avisa; arquivar e excluir de vez ficam desligados; o resto funciona", async () => {
  const d = dadosDemo();
  d.kids_exercicios.find((e) => e.id === EX_PULO).aposentado = true;
  const kids = criarKidsFalso({ com007: false, linhas: d });
  await ligarSupabaseFalso(b, { kids });
  await semearSessao(b);
  await abrirAdmin();
  await b.waitFor(existe("[data-kids=faixa-007]"), 30000);
  assert.match(await textoDe("[data-kids=faixa-007]"), /Falta aplicar a atualização 007 do banco/);
  assert.equal(await b.evaluate(existe("[data-kids=faixa-006]")), false);
  await aba("criancas");
  await abrirCrianca("Ana");
  assert.equal(await ligado("[data-kids=arquivar-crianca]"), false);
  assert.match(await textoDe("[data-kids=resumo] h3"), /Resumo de Ana/, "o resto funciona");
  await aba("exercicios");
  await b.waitFor(existe("[data-kids=aposentados]"));
  assert.equal(await ligado("[data-kids=aposentados] [data-kids=excluir-exercicio]"), false);
  assert.equal(await ligado("[data-kids=aposentados] [data-kids=reativar]"), true, "voltar a usar continua (é do 006)");
  await capturar("sem-007.png");
  assert.equal(kids.pedidos.filter((p) => p.startsWith("RPC") || p.startsWith("PATCH kids_praticantes")).length, 0);
});
