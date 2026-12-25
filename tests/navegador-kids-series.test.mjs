// Planeta Terrinha: treino em BLOCOS de séries no navegador de verdade (relato de 23/12/2026 02:26). Modo local (os
// dados ficam no appStorage do navegador, com as mesmas regras do Supabase); arquivos do jogo FALSOS.
//   1. o editor: "+ Novo bloco", séries, exercícios do bloco, o modo só com 2 ou mais exercícios ("Em voltas" marcado de
//      início), subir, descer e tirar blocos e exercícios; Salvar recusa bloco sem exercício; o cartão diz "N blocos ·
//      dado 1 a N+2" e a soma de exercícios; o treino antigo (itens planos) abre como blocos de 1 exercício e 1 série;
//   2. a tela da criança: o dado cai no número de BLOCOS; a 1ª parada mostra o 1º bloco inteiro (título, aviso do modo e
//      os exercícios na ordem), com o contador de voltas desde o «Circo dos 5 ajustes» (25/12/2026): «Volta 1 de 3» …
//      «Acabei o bloco»; a 2ª mostra o 2º bloco («Volta 1 de 2: 30 segundos de Prancha»). O contador em detalhe está
//      em navegador-kids-voltas.
// Com TERRA_CAPTURAS=<pasta> grava series-editor.png, series-editor-erro.png e series-crianca-bloco.png.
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
  const app = await startViteApp({ readyTimeoutMs: 150000 }); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-series-");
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
const treinosGuardados = () => b.evaluate("JSON.parse(localStorage.getItem('terra-kids-treinos-v1')||'[]')");
const bl = (n) => `[data-kids=bloco][data-bloco="${n}"]`;
const nomesDoBloco = (n) => b.evaluate(`[...document.querySelectorAll(${js(`${bl(n)} [data-kids=item-treino]`)})].map(x=>x.dataset.exercicio)`);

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
const marca = (o) => { if (process.env.TERRA_MARCAS) console.error(`[series] ${((Date.now() - t0) / 1000).toFixed(1)} s: ${o}`); };
const SO = process.env.TERRA_SO_TESTE; // ex.: "1" roda só o teste 1
const so = (n) => ({ skip: Boolean(SO) && !SO.split(",").includes(n) && "TERRA_SO_TESTE" });
const A = (q) => ({ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: q });
/** Navegador limpo, um treino ANTIGO gravado antes dos blocos (itens planos), PIN e os 3 exercícios. */
async function comecar() {
  await b.navigate(`${appUrl}?limpo=${Date.now()}#kids`);
  await b.evaluate("localStorage.clear()");
  const antigo = { id: "00000000-0000-4000-8000-0000000000d1", nome: "Treino antigo", nevoa: 15, arquivado: false, itens: [A(8), { exercicio_id: null, nome: "Prancha", medida: "segundos", quantidade: 20 }] };
  await b.evaluate(`localStorage.setItem('terra-kids-treinos-v1', ${js(JSON.stringify([antigo]))})`);
  await b.navigate(`${appUrl}#kids`);
  marca("aberto");
  await planeta.pin();
  marca("pin");
  await planeta.fecharQuemJoga();
  await planeta.exercicio("Agachamento", "repetições");
  await planeta.exercicio("Flexão", "repetições");
  await planeta.exercicio("Prancha", "segundos");
  marca("exercícios");
}

test("1. editor em blocos: séries, modo só com 2 ou mais, mover e tirar, recusa bloco vazio; o treino antigo abre em blocos", so("1"), async () => {
  await comecar();
  await planeta.aba("treinos");
  // o treino antigo: 2 blocos de 1 exercício e 1 série, sem a escolha do modo
  await clicar("[data-kids=cartao-treino][data-treino='Treino antigo']");
  await b.waitFor(`document.querySelectorAll('[data-kids=bloco]').length===2`);
  assert.deepEqual(await nomesDoBloco(1), ["Agachamento"]);
  assert.deepEqual(await nomesDoBloco(2), ["Prancha"]);
  assert.deepEqual(await b.evaluate("[...document.querySelectorAll('[data-kids=series]')].map(x=>x.value)"), ["1", "1"]);
  assert.equal(await b.evaluate(existe("[data-kids=modo]")), false, "bloco de 1 exercício não mostra o modo");
  assert.match(await texto("[data-kids=cartao-treino][data-treino='Treino antigo']"), /2 blocos · dado 1 a 4\s+2 exercícios no total/);
  assert.equal((await treinosGuardados())[0].itens[0].tipo, undefined, "abrir no editor não regrava o antigo");

  marca("antigo conferido");
  // treino novo: bloco 1 com Agachamento e Flexão (3 séries), bloco 2 com Prancha (2 séries)
  await clicar("[data-kids=novo-treino]");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value===''&&document.querySelectorAll('[data-kids=bloco]').length===0");
  assert.match(await texto("[data-kids=editor-treino]"), /Nenhum bloco ainda/);
  await planeta.digitar("[data-kids=nome-treino]", "Treino em blocos");
  await planeta.porBloco({ series: 3, exercicios: [["Agachamento", 10]] });
  assert.equal(await b.evaluate(existe(`${bl(1)} [data-kids=modo]`)), false, "com 1 exercício, sem modo");
  await planeta.selecionar(`${bl(1)} [data-kids=exercicio-para-bloco]`, "Flexão");
  await clicar(`${bl(1)} [data-kids=mais-exercicio]`);
  await b.waitFor(existe(`${bl(1)} [data-kids=item-treino][data-exercicio="Flexão"] [data-kids=quantidade]`));
  await planeta.digitar(`${bl(1)} [data-kids=item-treino][data-exercicio="Flexão"] [data-kids=quantidade]`, "12");
  await b.waitFor(existe(`${bl(1)} [data-kids=modo]`));
  assert.equal(await b.evaluate(`document.querySelector(${js(`${bl(1)} [data-kids=modo-voltas]`)}).checked`), true, "Em voltas marcado de início");
  assert.match(await texto(`${bl(1)} [data-kids=modo]`), /Em voltas: Agachamento, Flexão, Agachamento, Flexão, Agachamento, Flexão\s+Um exercício por vez: Agachamento 3 vezes, depois Flexão 3 vezes/);
  await b.waitFor(`(document.querySelector(${js(`${bl(1)} [data-kids=texto-bloco]`)})?.innerText||'').includes('12 repetições de Flexão')`);
  assert.equal(await texto(`${bl(1)} [data-kids=texto-bloco]`), "A criança vai ler: 3 voltas. Em cada volta, nesta ordem: 10 repetições de Agachamento e 12 repetições de Flexão.");
  await planeta.porBloco({ series: 2, exercicios: [["Prancha", 30]] });
  assert.equal(await b.evaluate(existe(`${bl(2)} [data-kids=modo]`)), false);

  marca("dois blocos");
  // um bloco vazio: Salvar recusa com a frase, e nada é gravado
  await clicar("[data-kids=novo-bloco]");
  await b.waitFor(existe(bl(3)));
  await clicar("[data-kids=salvar-treino]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-treino]')?.dataset.estado==='erro'", 30000);
  assert.match(await texto("[data-kids=gravacao-treino]"), /O bloco 3 não tem exercício\. Ponha pelo menos 1 ou tire o bloco\./);
  assert.equal((await treinosGuardados()).some((t) => t.nome === "Treino em blocos"), false, "recusado: nada gravado");
  await capturar("series-editor-erro.png", "[data-kids=editor-treino]");
  await clicar(`${bl(3)} [data-kids=tirar-bloco]`);
  await b.waitFor(`!(${existe(bl(3))})`);

  marca("recusa");
  // mover: o bloco 2 sobe e desce; a Flexão sobe dentro do bloco 1 e volta
  await clicar(`${bl(2)} [data-kids=subir-bloco]`);
  await b.waitFor(`document.querySelector(${js(`${bl(1)} [data-kids=item-treino]`)})?.dataset.exercicio==='Prancha'`);
  await clicar(`${bl(1)} [data-kids=descer-bloco]`);
  await b.waitFor(`document.querySelector(${js(`${bl(1)} [data-kids=item-treino]`)})?.dataset.exercicio==='Agachamento'`);
  await clicar(`${bl(1)} [data-kids=item-treino][data-exercicio="Flexão"] [data-kids=subir-exercicio]`);
  await b.waitFor(`document.querySelector(${js(`${bl(1)} [data-kids=item-treino]`)})?.dataset.exercicio==='Flexão'`);
  await clicar(`${bl(1)} [data-kids=item-treino][data-exercicio="Flexão"] [data-kids=descer-exercicio]`);
  await b.waitFor(`document.querySelector(${js(`${bl(1)} [data-kids=item-treino]`)})?.dataset.exercicio==='Agachamento'`);
  // um exercício por vez: o texto muda; tirar um exercício do bloco 2 e pôr de novo
  await clicar(`${bl(1)} [data-kids=modo-sequencia]`);
  await b.waitFor(`(document.querySelector(${js(`${bl(1)} [data-kids=texto-bloco]`)})?.innerText||'').includes('Um exercício por vez')`);
  assert.equal(await texto(`${bl(1)} [data-kids=texto-bloco]`), "A criança vai ler: Um exercício por vez: 10 repetições de Agachamento, 3 vezes; depois 12 repetições de Flexão, 3 vezes.");
  await clicar(`${bl(1)} [data-kids=modo-voltas]`);
  await b.waitFor(`document.querySelector(${js(`${bl(1)} [data-kids=modo-voltas]`)}).checked`);
  await clicar(`${bl(2)} [data-kids=tirar-exercicio]`);
  await b.waitFor(`document.querySelectorAll(${js(`${bl(2)} [data-kids=item-treino]`)}).length===0`);
  assert.match(await texto(bl(2)), /Bloco sem exercício/);
  await planeta.selecionar(`${bl(2)} [data-kids=exercicio-para-bloco]`, "Prancha");
  await clicar(`${bl(2)} [data-kids=mais-exercicio]`);
  await b.waitFor(existe(`${bl(2)} [data-kids=item-treino][data-exercicio=Prancha]`));
  await capturar("series-editor.png", "[data-kids=editor-treino]");

  marca("movidos");
  await clicar("[data-kids=salvar-treino]");
  await planeta.gravou("treino");
  await b.waitFor(existe("[data-kids=cartao-treino][data-treino='Treino em blocos']"), 30000);
  const salvo = (await treinosGuardados()).find((t) => t.nome === "Treino em blocos");
  assert.deepEqual(salvo.itens.map((x) => [x.tipo, x.series, x.modo, x.exercicios.map((e) => [e.nome, e.medida, e.quantidade, typeof e.exercicio_id])]), [
    ["bloco", 3, "voltas", [["Agachamento", "repeticoes", 10, "string"], ["Flexão", "repeticoes", 12, "string"]]],
    ["bloco", 2, "voltas", [["Prancha", "segundos", 30, "string"]]],
  ], "gravado só no formato de bloco");
  assert.match(await texto("[data-kids=cartao-treino][data-treino='Treino em blocos']"), /2 blocos · dado 1 a 4\s+3 exercícios no total/);
  assert.match(await texto("[data-kids=usado-em]"), /Cada bloco vira uma parada no mapa/);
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

test("2. a criança: o dado cai no número de blocos; cada parada mostra o bloco inteiro, na ordem, volta por volta", so("2"), async () => {
  await comecar();
  await planeta.treinoEmBlocos("Treino em blocos", [{ series: 3, exercicios: [["Agachamento", 10], ["Flexão", 12]] }, { series: 2, exercicios: [["Prancha", 30]] }]);
  await planeta.crianca("Ana");
  await planeta.porNaFila("Treino em blocos");
  assert.match(await texto("[data-kids=frase-dado]"), /Na próxima vez o dado mostra 1 a 4 e cai no 2 \(Treino em blocos: 2 blocos\)/);
  await planeta.jogar([["Ana", "unicornio"]]);
  await b.waitFor(existe("[data-kids=tela-dado]"), 60000);
  await jogo.rolarDado();
  const s = await jogo.sessaoDe("Ana");
  assert.equal(s.missao.dado, 2, "o dado cai no número de blocos");
  const [p1, p2] = s.missao.paradas.filter((p) => p.tipo !== "figurinha");
  assert.ok(p1 && p2 && s.missao.paradas.length === 3, "2 paradas de exercício e a figurinha");

  // a 1ª parada visitada recebe o 1º bloco: título, aviso do modo e os 2 exercícios na ordem
  await abrirBloco(p1);
  assert.equal(await texto("[data-kids=titulo-bloco]"), "Volta 1 de 3");
  assert.equal(await texto("[data-kids=aviso-modo]"), "Faça os exercícios nesta ordem:");
  assert.deepEqual(await b.evaluate("[...document.querySelectorAll('[data-kids=texto-exercicio] li')].map(x=>x.innerText)"), ["10 repetições de Agachamento", "12 repetições de Flexão"]);
  assert.equal(await texto("[data-kids=acabei]"), "Acabei a volta");
  assert.equal(await b.evaluate("document.querySelectorAll('[data-kids=acabei]').length"), 1, "um botão só");
  await capturar("series-crianca-bloco.png");
  // as voltas 2 e 3 na mesma parada; só a 3ª fecha o bloco (baú: a área de zoom fecha; monstro: vem o pedra, papel e tesoura)
  for (const n of [2, 3]) {
    await jogo.clicarAte("[data-kids=acabei]", `(document.querySelector('[data-kids=titulo-bloco]')?.innerText||'')==='Volta ${n} de 3'`);
  }
  assert.equal(await texto("[data-kids=acabei]"), "Acabei o bloco");
  const depois1 = p1.tipo === "bau" ? "document.querySelector('[data-kids=area-zoom]')===null" : existe("[data-kids=ppt]");
  await jogo.clicarAte("[data-kids=acabei]", depois1);
  if (p1.tipo === "monstro") {
    // termina o monstro como no jogo (pedra, papel e tesoura) para a parada contar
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
  await b.waitFor(`(()=>{const g=JSON.parse(localStorage.getItem('terra-kids-jogo-v1')||'null');const s=g&&g.abas[0];return Boolean(s&&s.estados[${js(p1.id)}]&&s.estados[${js(p1.id)}].feita)})()`, 30000);
  assert.equal((await jogo.sessaoDe("Ana")).estados[p1.id].exercicio, 0, "a parada guardou o índice do 1º bloco");

  // a 2ª parada recebe o 2º bloco: 1 exercício e 2 séries, uma frase por volta (começa na 1ª: o passo não vazou)
  await abrirBloco(p2);
  assert.equal(await texto("[data-kids=texto-exercicio]"), "Volta 1 de 2: 30 segundos de Prancha");
  assert.equal(await b.evaluate(existe("[data-kids=aviso-modo]")), false, "1 exercício: sem aviso do modo");
  assert.equal(await texto("[data-kids=acabei]"), "Acabei a volta");
});
