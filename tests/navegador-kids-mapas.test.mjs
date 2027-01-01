// Planeta Terrinha, «mapas por treino» e «lugares dos baús» (M-20261225-02), no navegador de verdade. Modo local (os
// dados ficam no appStorage do navegador, com as mesmas regras do Supabase com o 009); arquivos do jogo FALSOS; só
// lugares, charadas e senhas INVENTADOS.
//   1. o editor: as 4 caixas «Mapas deste treino», a dica, a regra de pelo menos 1 mapa, o limite de blocos por mapa
//      («+ Novo bloco» avisa e não põe; desmarcar o que não cabe é recusado) e o cartão «N blocos · dado 1 a N+2 · 2 mapas»;
//      item 4.2: o aviso vermelho da aba Exercícios some ao mexer no nome ou na medida e volta no próximo Adicionar errado;
//      o da aba Crianças some ao mexer no nome;
//   2. «Quem vai jogar agora?»: as caixas de mapas de cada criança marcada (os do treino; mudar vale só para a partida,
//      o treino salvo não muda); a Vila com a saída para um mapa fechado: «Hoje não vamos por aí!» por uns 2 s, uma vez,
//      sem trocar de cena; o minimapa com cadeado; o treino de 3 blocos em 2 mapas jogado até o Professor, sem parada
//      fora dos 2 mapas, e a posição dos baús andando só na conclusão; «Continuar partida» sem as caixas;
//   3. a aba Baús: a lista de demonstração (senha escondida, «Ver senhas»), colar da planilha com prévia e erros por
//      linha, «Trocar a lista» com a confirmação, e «Começar o jogo» desligado com a lista vazia.
// Com TERRA_CAPTURAS=<pasta> grava as capturas do relatório (docs/kids/RELATORIO-MAPAS.md).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { criarPastaKidsFalsa } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";
import { ajudasDoJogo } from "./helpers/kids-jogo-navegador.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
process.env.TERRA_KIDS_ARQUIVOS = pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => {
  const app = await startViteApp({ readyTimeoutMs: 150000 }); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-mapas-");
  // aquece a tela do Planeta Terrinha: com a máquina ocupada a primeira compilação do Vite passa de 2 minutos
  await b.navigate(`${appUrl}#kids`);
  await b.waitFor("document.querySelector('[data-kids=pin-ricardo] input')!==null", 300000);
}, { timeout: 900000 });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { js, existe, clicar } = planeta;
const texto = (sel) => b.evaluate(`document.querySelector(${js(sel)})?.innerText??''`);
const estadoGravacao = (onde) => b.evaluate(`document.querySelector('[data-kids=gravacao-${onde}]')?.dataset.estado??'nenhum'`);
const lerChave = (chave) => b.evaluate(`JSON.parse(localStorage.getItem(${js(chave)})||'null')`);

/** Com `sel`, fotografa o elemento inteiro (também a parte fora da tela); sem ele, só o que está na tela. */
async function capturar(nome, sel) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  const esconder = "[...document.body.querySelectorAll('*')].filter(el=>!el.closest('.kj-tela,.kj-admin,.kj-ad-modal,.kj-mapa')&&getComputedStyle(el).position==='fixed')";
  await b.evaluate(`${esconder}.forEach(el=>{el.dataset.capturaEscondido=el.style.visibility||'-';el.style.visibility='hidden'})`);
  let caixa = null;
  if (sel) {
    await b.evaluate("[...document.querySelectorAll('*')].filter(el=>getComputedStyle(el).position==='sticky').forEach(el=>{el.dataset.capturaSticky='1';el.style.position='static'})");
    const alto = await b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});el.scrollIntoView({block:'start'});const r=el.getBoundingClientRect();return Math.ceil(r.top+r.height+40)})()`);
    const largura = await b.evaluate("innerWidth");
    await b.send("Emulation.setDeviceMetricsOverride", { width: largura, height: Math.max(alto, 480), deviceScaleFactor: 1, mobile: false });
    await b.waitFor(`innerHeight>=${Math.max(alto, 480)}`);
    caixa = await b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});el.scrollIntoView({block:'start'});const r=el.getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height,scale:1}})()`);
  }
  const { data } = await b.send("Page.captureScreenshot", caixa ? { format: "png", clip: caixa } : { format: "png", captureBeyondViewport: false });
  if (sel) {
    await b.send("Emulation.clearDeviceMetricsOverride", {});
    await b.evaluate("document.querySelectorAll('[data-captura-sticky]').forEach(el=>{el.style.position='';delete el.dataset.capturaSticky})");
  }
  await b.evaluate("document.querySelectorAll('[data-captura-escondido]').forEach(el=>{el.style.visibility=el.dataset.capturaEscondido==='-'?'':el.dataset.capturaEscondido;delete el.dataset.capturaEscondido})");
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

const SO = process.env.TERRA_SO_TESTE; // ex.: "1" roda só o teste 1
const so = (n) => ({ skip: Boolean(SO) && !SO.split(",").includes(n) && "TERRA_SO_TESTE" });
const caixasDoEditor = () => b.evaluate("[...document.querySelectorAll('[data-kids=mapa]')].map(x=>[x.dataset.mapa,x.checked,x.parentElement.textContent.trim()])");
const caixasDaPartida = (nome) => b.evaluate(`[...document.querySelectorAll(${js(`[data-kids=escolha-crianca][data-crianca=${js(nome)}] [data-kids=mapa-partida]`)})].filter(x=>x.checked).map(x=>x.dataset.mapa)`);
const blocos = () => b.evaluate("document.querySelectorAll('[data-kids=bloco]').length");
/** Clica numa caixa de mapa (do editor ou da janela) e espera ela ficar como `marcada` (recusada: continua igual). */
async function caixa(sel, marcada) {
  await clicar(sel);
  await b.waitFor(`document.querySelector(${js(sel)}).checked===${marcada}`);
}

/** Navegador limpo, PIN e os 3 exercícios. */
async function comecar() {
  await b.navigate(`${appUrl}?limpo=${Date.now()}#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  await planeta.fecharQuemJoga();
  await planeta.exercicio("Agachamento", "repetições");
  await planeta.exercicio("Polichinelo", "repetições");
  await planeta.exercicio("Prancha", "segundos");
}

test("1. editor: as 4 caixas, pelo menos 1 mapa, o limite de blocos por mapa e o cartão; o aviso vermelho de Exercícios e Crianças some ao mexer", so("1"), async () => {
  await comecar();

  // item 4.2, aba Exercícios: nome repetido -> vermelho; mexer no nome ou na medida apaga; Adicionar confere de novo
  await planeta.aba("exercicios");
  await planeta.digitar("[data-kids=nome-exercicio]", "agachamento");
  await clicar("[data-kids=adicionar-exercicio]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-exercicio]')?.dataset.estado==='erro'", 30000);
  assert.match(await texto("[data-kids=gravacao-exercicio]"), /Já existe um exercício chamado "agachamento"/);
  await planeta.digitar("[data-kids=nome-exercicio]", "agachamento!");
  await b.waitFor("document.querySelector('[data-kids=gravacao-exercicio]')===null", 10000);
  await planeta.digitar("[data-kids=nome-exercicio]", "agachamento");
  await clicar("[data-kids=adicionar-exercicio]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-exercicio]')?.dataset.estado==='erro'", 30000);
  await planeta.selecionar("[data-kids=medida-exercicio]", "segundos");
  await b.waitFor("document.querySelector('[data-kids=gravacao-exercicio]')===null", 10000);
  await planeta.digitar("[data-kids=nome-exercicio]", "");

  // item 4.2, aba Crianças: nome vazio -> vermelho; escrever apaga; Adicionar confere de novo
  await planeta.aba("criancas");
  await clicar("[data-kids=adicionar-crianca]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-crianca]')?.dataset.estado==='erro'", 30000);
  assert.equal(await texto("[data-kids=gravacao-crianca]"), "Escreva o nome ou apelido.");
  await planeta.digitar("[data-kids=nome-crianca]", "D");
  await b.waitFor("document.querySelector('[data-kids=gravacao-crianca]')===null", 10000);
  await planeta.digitar("[data-kids=nome-crianca]", "  ");
  await clicar("[data-kids=adicionar-crianca]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-crianca]')?.dataset.estado==='erro'", 30000);
  await planeta.digitar("[data-kids=nome-crianca]", "");
  await b.waitFor("document.querySelector('[data-kids=gravacao-crianca]')===null", 10000);

  // o editor de um treino novo: as 4 caixas marcadas, na ordem, e a dica
  await planeta.aba("treinos");
  await clicar("[data-kids=novo-treino]");
  await b.waitFor(existe("[data-kids=mapas-treino]"));
  assert.deepEqual(await caixasDoEditor(), [["floresta", true, "Floresta"], ["gelo", true, "Gelo"], ["deserto", true, "Deserto"], ["pantano", true, "Pântano"]]);
  assert.match(await texto("[data-kids=mapas-treino]"), /^Mapas deste treino/);
  assert.match(await texto("[data-kids=mapas-treino]"), /Quanto menos mapas, mais curta a partida\./);
  await b.evaluate("document.querySelector('[data-kids=mapas-treino]').scrollIntoView({block:'center'})");
  await capturar("editor-4-caixas.png");

  // 1 mapa só: desmarcar o último é recusado
  await planeta.digitar("[data-kids=nome-treino]", "Seis blocos");
  for (const m of ["gelo", "deserto", "pantano"]) await caixa(`[data-kids=mapa][data-mapa=${m}]`, false);
  await clicar("[data-kids=mapa][data-mapa=floresta]");
  await b.waitFor(existe("[data-kids=aviso-mapas]"));
  assert.equal(await texto("[data-kids=aviso-mapas]"), "Deixe pelo menos 1 mapa marcado.");
  assert.equal(await b.evaluate("document.querySelector('[data-kids=mapa][data-mapa=floresta]').checked"), true, "o último mapa continua marcado");

  // com 1 mapa cabem 5 blocos: o 6º não entra e o aviso explica
  for (let i = 0; i < 5; i += 1) await planeta.porBloco({ exercicios: [["Agachamento", 5 + i]] });
  assert.equal(await blocos(), 5);
  await clicar("[data-kids=novo-bloco]");
  await b.waitFor(existe("[data-kids=aviso-capacidade]"));
  assert.equal(await texto("[data-kids=aviso-capacidade]"), "Com 1 mapa cabem até 5 blocos.");
  assert.equal(await blocos(), 5, "«+ Novo bloco» não pôs o 6º");
  await b.evaluate("document.querySelector('[data-kids=aviso-capacidade]').scrollIntoView({block:'center'})");
  await capturar("mensagem-capacidade.png");

  // marcar o Gelo (2 mapas, até 11): o 6º entra; desmarcar o Gelo agora é recusado
  await caixa("[data-kids=mapa][data-mapa=gelo]", true);
  assert.equal(await b.evaluate(existe("[data-kids=aviso-capacidade]")), false, "mexer no rascunho apaga o aviso");
  await planeta.porBloco({ exercicios: [["Polichinelo", 12]] });
  assert.equal(await blocos(), 6);
  await clicar("[data-kids=mapa][data-mapa=gelo]");
  await b.waitFor(existe("[data-kids=aviso-mapas]"));
  assert.equal(await texto("[data-kids=aviso-mapas]"), "Com 1 mapa cabem até 5 blocos.");
  assert.equal(await b.evaluate("document.querySelector('[data-kids=mapa][data-mapa=gelo]').checked"), true, "o Gelo continua marcado");

  // Salvar: o cartão mostra os mapas e o treino salvo guarda os 2
  await clicar("[data-kids=salvar-treino]");
  await planeta.gravou("treino");
  const cartao = "[data-kids=cartao-treino][data-treino=\"Seis blocos\"] [data-kids=resumo-treino]";
  await b.waitFor(existe(cartao), 30000);
  assert.equal(await texto(cartao), "6 blocos · dado 1 a 8 · 2 mapas");
  const salvo = (await lerChave("terra-kids-treinos-v1")).find((t) => t.nome === "Seis blocos");
  assert.deepEqual([...salvo.biomas].sort(), ["floresta", "gelo"]);
});

test("2. «Quem vai jogar agora?» com os mapas; saída fechada e cadeado; 3 blocos em 2 mapas até o Professor; a posição dos baús só anda na conclusão", so("2"), async () => {
  await comecar();
  // o treino de 3 blocos em 2 mapas (Gelo e Floresta), pelo editor
  await planeta.aba("treinos");
  await clicar("[data-kids=novo-treino]");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value===''&&document.querySelectorAll('[data-kids=bloco]').length===0");
  await planeta.digitar("[data-kids=nome-treino]", "Dois mapas");
  for (const ex of [["Agachamento", 10], ["Polichinelo", 15], ["Prancha", 20]]) await planeta.porBloco({ exercicios: [ex] });
  for (const m of ["deserto", "pantano"]) await caixa(`[data-kids=mapa][data-mapa=${m}]`, false);
  await clicar("[data-kids=salvar-treino]");
  await planeta.gravou("treino");
  await b.waitFor(existe("[data-kids=cartao-treino][data-treino=\"Dois mapas\"]"), 30000);
  assert.equal(await texto("[data-kids=cartao-treino][data-treino=\"Dois mapas\"] [data-kids=resumo-treino]"), "3 blocos · dado 1 a 5 · 2 mapas");
  for (const nome of ["Duda", "Eli"]) { await planeta.crianca(nome); await planeta.porNaFila("Dois mapas"); }

  // a janela: as caixas aparecem ao marcar a criança, com os mapas do treino
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Duda] [data-kids=marcar]"), 30000);
  assert.equal(await b.evaluate(existe("[data-kids=mapas-partida]")), false, "sem criança marcada, sem caixas");
  for (const nome of ["Duda", "Eli"]) {
    const marcar = `[data-kids=escolha-crianca][data-crianca=${js(nome)}] [data-kids=marcar]`;
    await clicar(marcar);
    await b.waitFor(`document.querySelector(${js(marcar)}).checked`);
    await b.waitFor(existe(`[data-kids=escolha-crianca][data-crianca=${js(nome)}] [data-kids=mapas-partida]`));
    assert.deepEqual((await caixasDaPartida(nome)).sort(), ["floresta", "gelo"], `${nome}: os mapas do treino`);
  }
  // a Eli joga hoje só no Deserto (só nesta partida)
  const daEli = (m) => `[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=mapa-partida][data-mapa=${m}]`;
  await caixa(daEli("deserto"), true);
  await caixa(daEli("gelo"), false);
  await caixa(daEli("floresta"), false);
  await clicar(daEli("deserto"));
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=aviso-mapas-partida]"));
  assert.equal(await texto("[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=aviso-mapas-partida]"), "Deixe pelo menos 1 mapa marcado.");
  assert.deepEqual(await caixasDaPartida("Eli"), ["deserto"]);
  assert.deepEqual((await caixasDaPartida("Duda")).sort(), ["floresta", "gelo"], "a escolha da Eli não mexe na da Duda");
  await capturar("quem-vai-jogar-mapas.png", "[data-kids=quem-joga] .kj-ad-caixa");

  await clicar("[data-kids=comecar]");
  for (const [nome, personagem] of [["Duda", "unicornio"], ["Eli", "unicornio-azul"]]) {
    await b.waitFor(existe(`[data-kids=tela-personagem][data-crianca=${js(nome)}]`), 120000);
    await clicar(`[data-personagem=${js(personagem)}]`);
    await b.waitFor(`document.querySelector('[data-personagem=${js(personagem)}]').getAttribute('aria-checked')==='true'`);
    await clicar("[data-kids=personagem-pronto]");
  }
  for (const nome of ["Duda", "Eli"]) {
    await clicar(`[data-aba=${js(nome)}]`);
    await b.waitFor(existe("[data-kids=tela-dado]"), 60000);
    await jogo.rolarDado();
  }
  const eli = await jogo.sessaoDe("Eli");
  const duda = await jogo.sessaoDe("Duda");
  assert.deepEqual(eli.treino.biomas, ["deserto"], "a partida da Eli leva só o Deserto");
  assert.ok(eli.missao.paradas.every((p) => p.bioma === "deserto"), "todas as paradas da Eli no Deserto");
  assert.deepEqual([...duda.treino.biomas].sort(), ["floresta", "gelo"]);
  const salvo = (await lerChave("terra-kids-treinos-v1")).find((t) => t.nome === "Dois mapas");
  assert.deepEqual([...salvo.biomas].sort(), ["floresta", "gelo"], "o treino salvo não mudou");

  // a Eli na Vila, andando para o norte (o Gelo está fechado para ela): o balão, uma vez, e a cena não muda
  await clicar("[data-aba=Eli]");
  await jogo.esperarMapa();
  await jogo.irPara("vila", 830, 110);
  await b.waitFor("window.__terraKids.cena==='vila'&&window.__terraKids.posicao.y===110");
  assert.equal(await b.evaluate("window.__terraKids.avisos"), 0);
  const CODIGO = { w: ["KeyW", 87], s: ["KeyS", 83] };
  const teclaReal = (tipo, k) => b.send("Input.dispatchKeyEvent", { type: tipo, key: k, code: CODIGO[k][0], windowsVirtualKeyCode: CODIGO[k][1], ...(tipo === "keyDown" ? { text: k } : {}) });
  await teclaReal("keyDown", "w");
  try {
    await b.waitFor("window.__terraKids.aviso==='Hoje não vamos por aí!'", 15000);
    assert.equal(await b.evaluate("window.__terraKids.cena"), "vila");
    assert.equal(await b.evaluate("window.__terraKids.iris"), 1, "sem íris");
    await capturar("hoje-nao-vamos-por-ai.png");
    // continua segurando o W, encostado na borda: o balão some sozinho e não volta
    await b.waitFor("window.__terraKids.aviso===null", 10000);
    assert.equal(await b.evaluate("window.__terraKids.avisos"), 1, "avisou uma vez só");
    assert.equal(await b.evaluate("window.__terraKids.cena"), "vila");
    assert.ok((await b.evaluate("window.__terraKids.posicao.y")) <= 27, "continua perto da saída");
  } finally { await teclaReal("keyUp", "w"); }
  assert.equal(await b.evaluate("window.__terraKids.avisos"), 1);
  // o minimapa: os 3 mapas fechados com cadeado, o Deserto aberto (escondido, ainda não visitado)
  assert.deepEqual(await b.evaluate("window.__terraKids.minimapa"), { vila: "visitado", gelo: "fechado", floresta: "fechado", deserto: "escondido", pantano: "fechado" });
  await capturar("minimapa-cadeado.png");
  // a saída para o Deserto (aberto) passa
  await jogo.irPara("vila", 831, 830);
  await b.waitFor("window.__terraKids.posicao.y===830");
  await teclaReal("keyDown", "s");
  try { await b.waitFor("window.__terraKids.cena==='deserto'&&window.__terraKids.iris===1", 15000); } finally { await teclaReal("keyUp", "s"); }
  assert.equal(await b.evaluate("window.__terraKids.avisos"), 1);

  // a Duda joga o treino inteiro, até o Professor: nenhuma parada fora do Gelo e da Floresta
  assert.ok(duda.missao.paradas.every((p) => p.bioma === "gelo" || p.bioma === "floresta"), "as paradas da Duda só no Gelo e na Floresta");
  assert.equal(await b.evaluate("(JSON.parse(localStorage.getItem('terra-kids-praticantes-v1'))||[]).find(p=>p.nome==='Duda').bau_pos??0"), 0, "a posição não anda no começo");
  await clicar("[data-aba=Duda]");
  await jogo.esperarMapa();
  await jogo.jogarAteOFim("Duda");
  assert.equal(await b.evaluate(existe("[data-kids=aviso-baus]")), false, "a posição dos baús foi guardada");
  const baus = duda.missao.paradas.filter((p) => p.tipo === "bau").length;
  const praticantes = await lerChave("terra-kids-praticantes-v1");
  assert.equal(praticantes.find((p) => p.nome === "Duda").bau_pos, duda.missao.posicaoBaus + baus, "concluiu: a posição andou o número de baús");
  assert.equal(praticantes.find((p) => p.nome === "Eli").bau_pos ?? 0, 0, "a Eli ainda não concluiu");
  const sessao = (await lerChave("terra-kids-sessoes-v1")).at(-1);
  assert.ok(!JSON.stringify(sessao).includes("\"senha\""), "o histórico não guarda senha");

  // a Eli sai para continuar depois: na janela, «Continuar partida» não mostra as caixas; «Começar nova» mostra
  await clicar("[data-aba=Eli]");
  await clicar("[data-kids=sair]");
  await b.waitFor(existe("[data-kids=janela-sair]"));
  await clicar("[data-kids=continuar-depois]");
  await planeta.pin();
  await planeta.fecharQuemJoga();
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=partida-salva]"), 30000);
  await clicar("[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=marcar]");
  await b.waitFor("document.querySelector('[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=marcar]').checked");
  assert.equal(await b.evaluate(existe("[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=mapas-partida]")), false, "Continuar partida: sem caixas");
  await clicar("[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=comecar-nova]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Eli] [data-kids=mapas-partida]"));
  assert.deepEqual((await caixasDaPartida("Eli")).sort(), ["floresta", "gelo"], "partida nova: de novo os mapas do treino");
  await clicar("[data-kids=cancelar-quem-joga]");
});

test("3. aba Baús: demonstração com senha escondida, colar da planilha com prévia e erros, trocar a lista; lista vazia desliga «Começar o jogo»", so("3"), async () => {
  await comecar();
  await planeta.crianca("Duda");
  await b.evaluate("(()=>{const k='terra-kids-praticantes-v1';const l=JSON.parse(localStorage.getItem(k));l.find(p=>p.nome==='Duda').bau_pos=5;localStorage.setItem(k,JSON.stringify(l))})()");
  await planeta.aba("baus");
  await b.waitFor(existe("[data-kids=lista-demonstracao]"), 30000);
  assert.equal(await texto("[data-kids=total-lugares]"), "8 lugares");
  assert.equal(await b.evaluate("document.querySelectorAll('[data-kids=linha-lugar]').length"), 8);
  // E9 (M-20270101-01): o limite da senha dito em poucas palavras
  await capturar("e9-senha-ate-12-algarismos.png", "[data-kids=importar-lugares]");
  const ajudaPlanilha = await texto("[data-kids=importar-lugares] .kj-ad-dica");
  assert.match(ajudaPlanilha, /A senha tem até 12 algarismos\.$/); assert.doesNotMatch(ajudaPlanilha, /só de números/);
  assert.ok((await b.evaluate("[...document.querySelectorAll('[data-kids=senha-lugar]')].map(x=>x.textContent)")).every((s) => /^•+$/.test(s)), "senhas escondidas");
  await clicar("[data-kids=ver-senhas]");
  await b.waitFor("[...document.querySelectorAll('[data-kids=senha-lugar]')].every(x=>/^[0-9]+$/.test(x.textContent))");
  await clicar("[data-kids=ver-senhas]");
  await b.waitFor("[...document.querySelectorAll('[data-kids=senha-lugar]')].every(x=>/^•+$/.test(x.textContent))");

  // colar da planilha (dados INVENTADOS): cabeçalho ignorado, erros por linha, senha repetida é aviso
  const comErros = "lugar;charada;senha\nLugar inventado A;Charada inventada A;101\nLugar inventado B;Charada inventada B;202\n;Charada sem lugar;303\nLugar inventado C;Charada inventada C;1234567890123\nLugar inventado D;Charada inventada D;202";
  await planeta.digitar("[data-kids=texto-planilha]", comErros);
  await b.waitFor(existe("[data-kids=previa-lugares]"));
  assert.equal(await b.evaluate("document.querySelector('[data-kids=previa-total]').dataset.total"), "3");
  assert.deepEqual(await b.evaluate("[...document.querySelectorAll('[data-kids=erro-linha]')].map(x=>x.textContent)"), ["Linha 4: falta o lugar.", "Linha 5: a senha tem mais de 12 caracteres."]);
  assert.deepEqual(await b.evaluate("[...document.querySelectorAll('[data-kids=aviso-linha]')].map(x=>x.textContent)"), ["As linhas 3 e 6 têm a mesma senha."]);
  assert.equal(await b.evaluate("document.querySelector('[data-kids=trocar-lista]').disabled"), true, "com erro não troca");
  await capturar("aba-baus-previa.png", "[data-kids=aba-baus]");

  // a planilha certa: «Trocar a lista» pede confirmação e a nova entra
  await planeta.digitar("[data-kids=texto-planilha]", "Lugar inventado A\tCharada inventada A\t101\nLugar inventado B\tCharada inventada B\t202\nLugar inventado D\tCharada inventada D\t404");
  await b.waitFor("document.querySelector('[data-kids=previa-total]')?.dataset.total==='3'&&document.querySelector('[data-kids=trocar-lista]').disabled===false");
  await clicar("[data-kids=trocar-lista]");
  await b.waitFor(existe("[data-kids=confirmar-troca]"));
  assert.equal(await texto("[data-kids=texto-confirmar-troca]"), "A lista atual (8 lugares) será aposentada e a nova (3) entra embaralhada. As crianças continuam na posição em que estão.");
  await clicar("[data-kids=sim-trocar]");
  await b.waitFor("document.querySelector('[data-kids=total-lugares]')?.textContent==='3 lugares'", 30000);
  assert.equal(await b.evaluate(existe("[data-kids=lista-demonstracao]")), false, "não é mais a demonstração");
  assert.deepEqual((await b.evaluate("[...document.querySelectorAll('[data-kids=linha-lugar]')].map(x=>x.textContent)")).map((t) => t.match(/Lugar inventado [ABD]/)?.[0]).sort(), ["Lugar inventado A", "Lugar inventado B", "Lugar inventado D"]);
  const guardada = await lerChave("terra-kids-lugares-v1");
  assert.equal(guardada.filter((l) => l.ativo !== false).length, 3);
  assert.deepEqual(guardada.filter((l) => l.ativo !== false).map((l) => l.ordem).sort(), [1, 2, 3]);
  assert.equal((await lerChave("terra-kids-praticantes-v1")).find((p) => p.nome === "Duda").bau_pos, 5, "a criança continua na posição dela");
  await capturar("aba-baus-lista.png", "[data-kids=lista-lugares]");

  // lista vazia (cadastrada, mas sem lugar ativo): «Começar o jogo» desligado, com a explicação
  await b.evaluate("localStorage.setItem('terra-kids-lugares-v1','[]')");
  await b.navigate(`${appUrl}?vazia=1#kids`);
  await planeta.pin();
  await planeta.fecharQuemJoga();
  await b.waitFor(existe("[data-kids=sem-lugares]"), 30000);
  assert.equal(await b.evaluate("document.querySelector('[data-kids=comecar-jogo]').disabled"), true);
  assert.match(await texto("[data-kids=sem-lugares]"), /Cadastre os lugares dos baús na aba Baús\./);
});
