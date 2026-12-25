// Planeta Terrinha, «Circo dos 5 ajustes» (25/12/2026), no navegador de verdade. Modo local (os dados ficam no
// appStorage do navegador, com as mesmas regras do Supabase); arquivos do jogo FALSOS.
//   1. o editor de treinos: a caixa de cada bloco começa em «Escolha um exercício…» e o botão de pôr fica desligado
//      até escolher; depois de pôr, a caixa volta (item 3); os dois modos explicam com o exemplo do próprio bloco e
//      mudam na hora com as séries; com 1 série, «Com 1 série os dois jeitos são iguais.» (item 4); o aviso vermelho
//      do Salvar some ao mexer no rascunho ou escolher outro treino e volta no próximo Salvar com erro; o "Salvo" fica (item 2);
//   2. a criança: bloco de 2 exercícios e 3 séries em voltas («Volta 1 de 3» … «Acabei a volta», só a 3ª conclui;
//      recarregar a página no meio da 2ª volta volta na 2ª) e o mesmo bloco um exercício por vez («Agachamento: vez 1
//      de 3», com o exercício da vez em destaque; «Acabei esta vez») (item 1).
// Com TERRA_CAPTURAS=<pasta> grava as capturas do relatório (docs/kids/RELATORIO-AJUSTES3.md).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { LUGARES_REAIS } from "../src/funcionalidades/kids/config/temporada-1.mjs";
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
  const app = await startViteApp({ readyTimeoutMs: 150000 }); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-voltas-");
  // aquece a tela do Planeta Terrinha (o mesmo jeito do navegador-conquistas-telas): com a máquina ocupada a primeira
  // compilação do Vite passa de 2 minutos, e o primeiro teste não deve pagar por isso
  await b.navigate(`${appUrl}#kids`);
  await b.waitFor("document.querySelector('[data-kids=pin-ricardo] input')!==null", 300000);
}, { timeout: 900000 });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { js, existe, clicar } = jogo;
const texto = (sel) => b.evaluate(`document.querySelector(${js(sel)})?.innerText??''`);
const bl = (n) => `[data-kids=bloco][data-bloco="${n}"]`;

/** Com `sel`, fotografa o elemento inteiro (também a parte fora da tela); sem ele, só o que está na tela. */
async function capturar(nome, sel) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  const esconder = "[...document.body.querySelectorAll('*')].filter(el=>!el.closest('.kj-tela,.kj-admin,.kj-ad-modal')&&getComputedStyle(el).position==='fixed')";
  await b.evaluate(`${esconder}.forEach(el=>{el.dataset.capturaEscondido=el.style.visibility||'-';el.style.visibility='hidden'})`);
  // a administração rola dentro de uma caixa da altura da janela: para caber o elemento inteiro, a janela cresce
  // (só durante a foto) até a altura dele, e volta ao tamanho de antes
  let caixa = null;
  if (sel) {
    // a barra de cima fica presa (sticky) e cobriria o começo do elemento: solta só durante a foto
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

const t0 = Date.now();
const marca = (o) => { if (process.env.TERRA_MARCAS) console.error(`[voltas] ${((Date.now() - t0) / 1000).toFixed(1)} s: ${o}`); };
const SO = process.env.TERRA_SO_TESTE; // ex.: "1" roda só o teste 1
const so = (n) => ({ skip: Boolean(SO) && !SO.split(",").includes(n) && "TERRA_SO_TESTE" });
const gravacao = () => b.evaluate("document.querySelector('[data-kids=gravacao-treino]')?.dataset.estado??'nenhum'");
const caixa = (n) => b.evaluate(`(()=>{const el=document.querySelector(${js(`${bl(n)} [data-kids=exercicio-para-bloco]`)});return {valor:el.value,texto:el.options[el.selectedIndex]?.textContent??'',cinza:getComputedStyle(el).color==='rgb(138, 143, 152)'}})()`);
const desligado = (sel) => b.evaluate(`document.querySelector(${js(sel)})?.disabled===true`);

/** Navegador limpo, um treino gravado (para "escolher outro treino"), PIN e os 3 exercícios. */
async function comecar() {
  await b.navigate(`${appUrl}?limpo=${Date.now()}#kids`);
  await b.evaluate("localStorage.clear()");
  const outro = { id: "00000000-0000-4000-8000-0000000000d2", nome: "Outro treino", nevoa: 15, arquivado: false, itens: [{ tipo: "bloco", series: 1, modo: "voltas", exercicios: [{ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: 8 }] }] };
  await b.evaluate(`localStorage.setItem('terra-kids-treinos-v1', ${js(JSON.stringify([outro]))})`);
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  await planeta.fecharQuemJoga();
  await planeta.exercicio("Agachamento", "repetições");
  await planeta.exercicio("Flexão", "repetições");
  await planeta.exercicio("Prancha", "segundos");
  marca("exercícios");
}
/** Um erro de Salvar com um bloco vazio no fim (o bloco n). */
async function errarComBlocoVazio(n) {
  await clicar("[data-kids=novo-bloco]");
  await b.waitFor(existe(bl(n)));
  await clicar("[data-kids=salvar-treino]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-treino]')?.dataset.estado==='erro'", 30000);
  assert.match(await texto("[data-kids=gravacao-treino]"), new RegExp(`O bloco ${n} não tem exercício`));
}

test("1. editor: «Escolha um exercício…», o exemplo dos modos e o aviso vermelho que some ao mexer", so("1"), async () => {
  await comecar();
  await planeta.aba("treinos");
  await clicar("[data-kids=novo-treino]");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value===''&&document.querySelectorAll('[data-kids=bloco]').length===0");
  await planeta.digitar("[data-kids=nome-treino]", "Treino de voltas");
  await clicar("[data-kids=novo-bloco]");
  await b.waitFor(existe(bl(1)));

  // item 3: a caixa começa vazia (cinza) e o botão de pôr fica desligado
  assert.deepEqual(await caixa(1), { valor: "", texto: "Escolha um exercício…", cinza: true });
  assert.equal(await desligado(`${bl(1)} [data-kids=mais-exercicio]`), true, "sem escolha, + Exercício desligado");
  assert.match(await texto(bl(1)), /Bloco sem exercício/, "e o bloco diz que está vazio");
  await capturar("editor-escolha-um-exercicio.png", bl(1));
  await planeta.selecionar(`${bl(1)} [data-kids=exercicio-para-bloco]`, "Agachamento");
  await b.waitFor(`document.querySelector(${js(`${bl(1)} [data-kids=mais-exercicio]`)}).disabled===false`);
  assert.equal((await caixa(1)).cinza, false);
  await clicar(`${bl(1)} [data-kids=mais-exercicio]`);
  await b.waitFor(existe(`${bl(1)} [data-kids=item-treino][data-exercicio=Agachamento]`));
  await b.waitFor(`document.querySelector(${js(`${bl(1)} [data-kids=exercicio-para-bloco]`)}).value===''`);
  assert.deepEqual(await caixa(1), { valor: "", texto: "Escolha um exercício…", cinza: true }, "depois de pôr, a caixa volta");
  assert.equal(await desligado(`${bl(1)} [data-kids=mais-exercicio]`), true);

  // item 4: com 2 exercícios, os modos com o exemplo do bloco; mudam na hora com as séries
  await planeta.selecionar(`${bl(1)} [data-kids=exercicio-para-bloco]`, "Flexão");
  await clicar(`${bl(1)} [data-kids=mais-exercicio]`);
  await b.waitFor(existe(`${bl(1)} [data-kids=modo]`));
  assert.equal(await texto(`${bl(1)} [data-kids=exemplo-voltas]`), "Em voltas: Agachamento, Flexão");
  assert.equal(await texto(`${bl(1)} [data-kids=exemplo-sequencia]`), "Um exercício por vez: Agachamento 1 vez, depois Flexão 1 vez");
  assert.equal(await texto(`${bl(1)} [data-kids=modos-iguais]`), "Com 1 série os dois jeitos são iguais.");
  await planeta.digitar(`${bl(1)} [data-kids=series]`, "3");
  await b.waitFor(`(document.querySelector(${js(`${bl(1)} [data-kids=exemplo-voltas]`)})?.innerText||'').endsWith('Flexão, Agachamento, Flexão')`);
  assert.equal(await texto(`${bl(1)} [data-kids=exemplo-voltas]`), "Em voltas: Agachamento, Flexão, Agachamento, Flexão, Agachamento, Flexão");
  assert.equal(await texto(`${bl(1)} [data-kids=exemplo-sequencia]`), "Um exercício por vez: Agachamento 3 vezes, depois Flexão 3 vezes");
  assert.equal(await b.evaluate(existe(`${bl(1)} [data-kids=modos-iguais]`)), false, "com 3 séries, sem a frase");
  assert.equal(await texto(`${bl(1)} [data-kids=texto-bloco]`), "A criança vai ler: 3 voltas. Em cada volta, nesta ordem: 10 repetições de Agachamento e 10 repetições de Flexão.");
  await capturar("editor-modos.png", bl(1));
  // a ordem do bloco manda no exemplo: a Flexão sobe
  await clicar(`${bl(1)} [data-kids=item-treino][data-exercicio="Flexão"] [data-kids=subir-exercicio]`);
  await b.waitFor(`(document.querySelector(${js(`${bl(1)} [data-kids=exemplo-sequencia]`)})?.innerText||'')==='Um exercício por vez: Flexão 3 vezes, depois Agachamento 3 vezes'`);
  await clicar(`${bl(1)} [data-kids=item-treino][data-exercicio="Flexão"] [data-kids=descer-exercicio]`);
  await b.waitFor(`document.querySelector(${js(`${bl(1)} [data-kids=item-treino]`)})?.dataset.exercicio==='Agachamento'`);

  // item 2: o aviso vermelho some ao mexer no rascunho (pôr um exercício no bloco vazio)
  await errarComBlocoVazio(2);
  await capturar("editor-aviso-vermelho-antes.png", "[data-kids=editor-treino]");
  await planeta.selecionar(`${bl(2)} [data-kids=exercicio-para-bloco]`, "Prancha");
  assert.equal(await gravacao(), "erro", "escolher na caixa ainda não mexe no rascunho");
  await clicar(`${bl(2)} [data-kids=mais-exercicio]`);
  await b.waitFor(existe(`${bl(2)} [data-kids=item-treino][data-exercicio=Prancha]`));
  await b.waitFor("document.querySelector('[data-kids=gravacao-treino]')===null", 10000);
  await capturar("editor-aviso-vermelho-depois.png", "[data-kids=editor-treino]");
  // salvar com erro de novo: volta; mexer no nome, nas séries, na quantidade, no modo, na névoa: some a cada vez
  const mexidas = [
    ["nome", () => planeta.digitar("[data-kids=nome-treino]", "Treino de voltas!")],
    ["séries", () => planeta.digitar(`${bl(2)} [data-kids=series]`, "2")],
    ["quantidade", () => planeta.digitar(`${bl(2)} [data-kids=item-treino][data-exercicio=Prancha] [data-kids=quantidade]`, "25")],
    ["modo", () => clicar(`${bl(1)} [data-kids=modo-sequencia]`)],
    ["névoa", () => planeta.digitar("[data-kids=nevoa]", "20")],
    ["mover bloco", () => clicar(`${bl(2)} [data-kids=subir-bloco]`)],
  ];
  for (const [nome, mexer] of mexidas) {
    const n = await b.evaluate("document.querySelectorAll('[data-kids=bloco]').length") + 1;
    await errarComBlocoVazio(n);
    await mexer();
    await b.waitFor("document.querySelector('[data-kids=gravacao-treino]')===null", 10000).catch(() => { throw new Error(`o aviso não sumiu ao mexer em: ${nome}`); });
    await clicar(`${bl(n)} [data-kids=tirar-bloco]`);
    await b.waitFor(`!(${existe(bl(n))})`);
  }
  // tirar o bloco vazio também é mexer
  await errarComBlocoVazio(3);
  await clicar(`${bl(3)} [data-kids=tirar-bloco]`);
  await b.waitFor("document.querySelector('[data-kids=gravacao-treino]')===null", 10000);
  // não some sozinho com o tempo: espera a gravação automática de 3 s do jogo passar e confere
  await errarComBlocoVazio(3);
  // (a condição é o relógio da página passar 4 s: é o próprio "com o tempo" que se confere)
  const desde = await b.evaluate("Date.now()");
  await b.waitFor(`Date.now()-${desde}>4000`, 15000);
  assert.equal(await gravacao(), "erro", "depois de 4 s o aviso continua");
  // escolher outro treino: some
  await clicar("[data-kids=cartao-treino][data-treino='Outro treino']");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value==='Outro treino'");
  await b.waitFor("document.querySelector('[data-kids=gravacao-treino]')===null", 10000);

  // o "Salvo" não muda: fica depois de salvar e não some ao mexer
  await planeta.digitar("[data-kids=nome-treino]", "Outro treino 2");
  await clicar("[data-kids=salvar-treino]");
  await planeta.gravou("treino");
  await planeta.digitar("[data-kids=nome-treino]", "Outro treino 3");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value==='Outro treino 3'");
  assert.equal(await gravacao(), "salvo", "a mensagem de sucesso continua como antes");
});

/** Leva o personagem até a parada e mostra o bloco dela (baú: digita a senha). */
async function abrirBloco(p) {
  await jogo.irPara(p.bioma, p.x, p.y);
  await b.waitFor(existe("[data-kids=area-zoom]"), 30000);
  if (p.tipo === "bau") {
    await b.waitFor(existe("[data-kids=painel-bau]"), 30000);
    const senha = LUGARES_REAIS.find((l) => l.id === p.lugarReal).senha;
    for (const t of senha) await clicar(`[data-tecla=${js(t)}]`);
    await b.waitFor(`document.querySelector('[data-kids=visor]').textContent===${js(senha)}`);
    await clicar("[data-tecla=OK]");
  }
  await b.waitFor(existe("[data-kids=texto-exercicio]"), 30000);
}
const passoNaTela = () => b.evaluate("Number(document.querySelector('[data-kids=texto-exercicio]')?.dataset.passo||0)");
/** «Acabei a volta» / «Acabei esta vez»: um toque, e espera o passo seguinte na tela (a trava de 400 ms ignora o 2º). */
async function proximo() {
  const agora = await passoNaTela();
  await jogo.clicarAte("[data-kids=acabei]", `Number(document.querySelector('[data-kids=texto-exercicio]')?.dataset.passo||0)===${agora + 1}`);
}
const lista = () => b.evaluate("[...document.querySelectorAll('[data-kids=texto-exercicio] li')].map(x=>x.innerText)");
const destaque = () => b.evaluate("[...document.querySelectorAll('[data-kids=texto-exercicio] li')].map(x=>x.getAttribute('aria-current')==='step')");
/** Fecha o bloco no último passo (baú: a área fecha; monstro: pedra, papel e tesoura até o fim). */
async function concluir(p) {
  assert.equal(await texto("[data-kids=acabei]"), "Acabei o bloco");
  if (p.tipo === "bau") { await jogo.clicarAte("[data-kids=acabei]", "document.querySelector('[data-kids=area-zoom]')===null"); return; }
  await jogo.clicarAte("[data-kids=acabei]", existe("[data-kids=ppt]"));
  for (let rodada = 0; rodada < 40; rodada += 1) {
    await b.waitFor(`${existe("[data-kids=ppt]")}||${existe("[data-kids=tarefinha]")}||${existe("[data-kids=fim-monstro]")}`, 30000);
    if (await b.evaluate(existe("[data-kids=fim-monstro]"))) break;
    if (await b.evaluate(existe("[data-kids=tarefinha]"))) { await jogo.clicarAte("[data-kids=fiz]", `!(${existe("[data-kids=tarefinha]")})`); continue; }
    await jogo.tecla("1");
    await b.waitFor(existe("[data-kids=resultado-jogada]"), 10000);
    await b.waitFor(`!(${existe("[data-kids=resultado-jogada]")})`, 10000);
  }
  await jogo.clicarAte("[data-kids=continuar]", "document.querySelector('[data-kids=area-zoom]')===null");
}

test("2. a criança: «Volta 1 de 3» até «Acabei o bloco», recarregar no meio da 2ª volta, e um exercício por vez", so("2"), async () => {
  await comecar();
  await planeta.treinoEmBlocos("Treino de voltas", [
    { series: 3, exercicios: [["Agachamento", 10], ["Flexão", 12]] },
    { series: 3, modo: "sequencia", exercicios: [["Agachamento", 10], ["Flexão", 12]] },
  ]);
  await planeta.crianca("Ana");
  await planeta.porNaFila("Treino de voltas");
  await planeta.jogar([["Ana", "unicornio"]]);
  await b.waitFor(existe("[data-kids=tela-dado]"), 60000);
  await jogo.rolarDado();
  const s = await jogo.sessaoDe("Ana");
  assert.equal(s.missao.dado, 2);
  const [p1, p2] = s.missao.paradas.filter((p) => p.tipo !== "figurinha");
  const itens = ["10 repetições de Agachamento", "12 repetições de Flexão"];
  marca(`paradas: ${p1.tipo}, ${p2.tipo}`);

  // voltas: 1ª e 2ª volta
  await abrirBloco(p1);
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Volta 1 de 3");
  assert.equal(await texto("[data-kids=aviso-modo]"), "Faça os exercícios nesta ordem:");
  assert.deepEqual(await lista(), itens);
  assert.equal(await texto("[data-kids=acabei]"), "Acabei a volta");
  assert.doesNotMatch(await texto("[data-kids=area-zoom]"), /séri/, "sem «séries» na tela da criança");
  await capturar("crianca-voltas-1.png");
  await proximo();
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Volta 2 de 3");
  assert.equal(await texto("[data-kids=acabei]"), "Acabei a volta");
  assert.equal(await b.evaluate(existe("[data-kids=area-zoom]")), true, "«Acabei a volta» não fecha a parada");
  await capturar("crianca-voltas-2.png");

  // recarregar a página no meio da 2ª volta: volta na 2ª (o passo foi guardado no terra-kids-jogo-v1)
  await b.waitFor(`(JSON.parse(localStorage.getItem('terra-kids-jogo-v1'))?.abas||[])[0]?.encontro?.passo===1`, 15000);
  await b.navigate(`${appUrl}?recarregou=${Date.now()}#kids`);
  await b.waitFor(existe("[data-kids=texto-exercicio]"), 120000);
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Volta 2 de 3", "recarregou e continuou na 2ª volta");
  await proximo();
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Volta 3 de 3");
  await capturar("crianca-voltas-3.png");
  assert.equal((await jogo.sessaoDe("Ana")).eventos.length, 0, "nenhum evento por volta");
  await concluir(p1);
  await b.waitFor(`(()=>{const s=(JSON.parse(localStorage.getItem('terra-kids-jogo-v1'))?.abas||[])[0];return Boolean(s&&s.estados[${js(p1.id)}]?.feita)})()`, 30000);
  assert.equal((await jogo.sessaoDe("Ana")).eventos.filter((e) => e.exercicio !== undefined).length, 1, "1 evento para o bloco inteiro");

  // um exercício por vez: o da vez em destaque, «Acabei esta vez»; a próxima parada começa no 1º passo
  await abrirBloco(p2);
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Agachamento: vez 1 de 3");
  assert.deepEqual(await lista(), itens);
  assert.deepEqual(await destaque(), [true, false]);
  assert.equal(await texto("[data-kids=acabei]"), "Acabei esta vez");
  await capturar("crianca-sequencia-1.png");
  await proximo();
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Agachamento: vez 2 de 3");
  await capturar("crianca-sequencia-2.png");
  await proximo();
  await proximo();
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Flexão: vez 1 de 3");
  assert.deepEqual(await destaque(), [false, true]);
  await capturar("crianca-sequencia-3.png");
  await proximo();
  await proximo();
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Flexão: vez 3 de 3");
  await concluir(p2);
  await b.waitFor(`(()=>{const s=(JSON.parse(localStorage.getItem('terra-kids-jogo-v1'))?.abas||[])[0];return Boolean(s&&s.estados[${js(p2.id)}]?.feita)})()`, 30000);
  assert.equal((await jogo.sessaoDe("Ana")).eventos.filter((e) => e.exercicio !== undefined).length, 2);
});
