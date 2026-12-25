// Planeta Terrinha: "Sair" por criança no navegador de verdade (modo local: os dados ficam no appStorage do navegador,
// com as mesmas regras do Supabase; arquivos do jogo FALSOS numa pasta temporária). Relato de 23/12/2026 02:33.
//   1. duas crianças em jogo: a janela pergunta "Quem sai?" (nenhuma marcada, botões desligados); encerrar só a Lia ->
//      uma linha abandonada só dela, a partida salva dela descartada, o Beto continua jogando (sem PIN);
//   2. continuar mais tarde só o Beto -> a partida dele fica salva e a Lia continua; com UMA criança a janela é a de
//      sempre ("Vale para todas…"), e encerrar volta à administração com PIN;
//   3. reiniciar só o Beto (com o PIN do Professor) -> ele recomeça do dado; a Lia fica com a mesma sessão;
//   4. "Marcar todas" + Desistir -> as duas abandonadas e volta à administração com PIN (igual a antes);
//   5. arquivar (item 8 do lote ajustes-2) a criança que está jogando neste aparelho é recusado;
//   6. textos claros (24/12/2026): com 3 crianças, marcar 2 -> a confirmação diz quem sai E quem continua; marcar
//      todas -> não cita ninguém que continua;
//   7. o relógio de quem fica jogando NÃO corre com a janela "Sair" aberta, nem no PIN do reinício (relógio falso).
// Com TERRA_CAPTURAS=<pasta> grava sair-quem-sai.png e sair-confirmar.png (arquivos FALSOS: sem arte do pacote).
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
  const app = await startViteApp({ readyTimeoutMs: 150000 }); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-sair-");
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
const ler = (chave) => b.evaluate(`JSON.parse(localStorage.getItem(${js(chave)})||'[]')`);
const sessoesGravadas = () => ler("terra-kids-sessoes-v1");
const partidas = () => ler("terra-kids-partidas-v1");
const criancas = () => ler("terra-kids-praticantes-v1");
const idDe = async (nome) => (await criancas()).find((c) => c.nome === nome)?.id;
/** O texto e se tem o destaque forte (kj-ad-pri) dos dois botões da confirmação de desistir («Circo dos 5 ajustes», item 5). */
const botoesConfirmar = () => b.evaluate("[...document.querySelector('[data-kids=confirmar-encerrar]').parentElement.querySelectorAll('button')].map(x=>[x.innerText,x.classList.contains('kj-ad-pri')])");
const textoJanela = () => b.evaluate("document.querySelector('[data-kids=janela-sair]')?.innerText??''");
const desligado = (sel) => b.evaluate(`document.querySelector(${js(sel)})?.disabled===true`);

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

/** Navegador limpo, Lia e Beto com o Treino Um na fila, o jogo começado e o dado rolado para os dois. */
async function duasEmJogo() {
  await b.navigate(`${appUrl}?limpo=${Date.now()}#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  marca("pin");
  await planeta.exercicio("Agachamento", "repetições");
  await planeta.treino("Treino Um", [["Agachamento", 10]]);
  for (const nome of ["Lia", "Beto"]) { await planeta.crianca(nome); await planeta.porNaFila("Treino Um"); }
  marca("crianças");
  const vigia = process.env.TERRA_MARCAS ? setInterval(() => { void b.evaluate("(document.querySelector('[data-kids]')?.dataset.kids||'-')+' | '+document.body.innerText.slice(0,160).replace(/\\s+/g,' ')").then((t) => marca(`tela: ${t}`), () => {}); }, 10000) : null;
  try { await planeta.jogar([["Beto", "unicornio"], ["Lia", "unicornio"]]); } finally { if (vigia) clearInterval(vigia); }
  await b.waitFor(existe("[data-kids=tela-dado]"), 60000);
  marca("dado");
  // a janela "Quem vai jogar agora?" lista em ordem alfabética: o Beto é a 1ª aba
  await jogo.rolarDado();
  marca("dado Beto");
  await clicar("[data-aba=Lia]");
  await b.waitFor("document.querySelector('[data-aba=Lia]')?.getAttribute('aria-selected')==='true'");
  await jogo.rolarDado();
  marca("dado Lia");
  // o OK do dado salva a partida das duas (gravação automática)
  await b.waitFor(`JSON.parse(localStorage.getItem('terra-kids-partidas-v1')||'[]').filter(p=>p.estado).length===2`, 30000);
  marca("duas em jogo");
}
async function abrirSair() {
  await clicar("[data-kids=sair]");
  await b.waitFor(existe("[data-kids=janela-sair]"));
}
async function marcar(nome) {
  const caixa = `[data-kids=sai-crianca][data-crianca=${js(nome)}] input`;
  await b.waitFor(existe(caixa));
  await clicar(caixa);
  await b.waitFor(`document.querySelector(${js(caixa)}).checked`);
}
const SO = process.env.TERRA_SO_TESTE; // ex.: "1" roda só o teste 1
const so = (n) => ({ skip: Boolean(SO) && !SO.split(",").includes(n) && "TERRA_SO_TESTE" });
const t0 = Date.now();
const marca = (o) => { if (process.env.TERRA_MARCAS) console.error(`[sair] ${((Date.now() - t0) / 1000).toFixed(1)} s: ${o}`); };
const emJogo = async () => (await jogo.jogoGuardado())?.abas.map((s) => s.praticante.nome) ?? [];

test("1. duas crianças: \"Quem sai?\" sem ninguém marcado; encerrar só a Lia deixa o Beto jogando", so("1"), async () => {
  await duasEmJogo();
  const antes = await jogo.sessaoDe("Beto");
  await abrirSair();
  await b.waitFor(existe("[data-kids=quem-sai]"));
  assert.match(await textoJanela(), /Quem sai\?/);
  assert.deepEqual(await b.evaluate("[...document.querySelectorAll('[data-kids=sai-crianca] input')].map(i=>i.checked)"), [false, false], "nenhuma marcada de início");
  for (const sel of ["[data-kids=continuar-depois]", "[data-kids=reiniciar]", "[data-kids=encerrar]"]) assert.equal(await desligado(sel), true, `${sel} desligado sem ninguém marcado`);
  // os textos de 24/12/2026: "Marque quem sai." logo abaixo de "Quem sai?" (antes das caixas); cada botão com a linha de apoio
  assert.match(await textoJanela(), /Quem sai\?\s+Marque quem sai\.\s+Beto\s+Lia\s*Marcar todas/);
  assert.match(await textoJanela(), /Guardar e continuar depois\s+A partida fica guardada; a criança volta de onde parou\.\s+Reiniciar partida\s+«Reiniciar partida» volta ao começo[^\n]*\s+Desistir desta partida\s+O progresso se perde e o treino volta para a fila\./);
  await capturar("sair-quem-sai.png");
  await marcar("Lia");
  assert.equal(await b.evaluate(existe("[data-kids=marque-alguem]")), false, "com uma marcada, a frase some");
  assert.equal(await desligado("[data-kids=encerrar]"), false);
  await clicar("[data-kids=encerrar]");
  await b.waitFor(existe("[data-kids=confirmar-encerrar]"));
  assert.match(await textoJanela(), /Desistir da partida de Lia\? O progresso será perdido\. Beto continua jogando\./);
  assert.deepEqual(await botoesConfirmar(), [["Sim, desistir", false], ["Não", false]], "com 2 ou mais: «Sim, desistir» e nenhum dos dois em destaque");
  await capturar("sair-confirmar.png");
  await clicar("[data-kids=confirmar-encerrar]");
  await b.waitFor(`!(${existe("[data-kids=janela-sair]")})`, 30000);
  // o Beto continua no jogo, sem PIN
  await jogo.esperarMapa();
  assert.equal(await b.evaluate(existe("[data-kids=pin-ricardo]")), false, "sem PIN");
  assert.deepEqual(await emJogo(), ["Beto"]);
  const depois = await jogo.sessaoDe("Beto");
  assert.equal(depois.id, antes.id, "o Beto segue com a mesma sessão");
  assert.equal(depois.fase, "jogo");
  const linhas = await sessoesGravadas();
  assert.equal(linhas.length, 1, "uma linha só");
  assert.equal(linhas[0].praticante_id, await idDe("Lia"));
  assert.equal(linhas[0].resultado, "abandonada");
  const p = await partidas();
  assert.equal(p.find((x) => x.crianca_id === linhas[0].praticante_id).estado, null, "a partida salva da Lia foi descartada");
  assert.ok(p.find((x) => x.crianca_id !== linhas[0].praticante_id).estado, "a do Beto continua");
});

test("2. continuar mais tarde só o Beto; com UMA criança a janela é a de sempre", so("2"), async () => {
  await duasEmJogo();
  const lia = await jogo.sessaoDe("Lia");
  await abrirSair();
  await marcar("Beto");
  await clicar("[data-kids=continuar-depois]");
  await b.waitFor(`!(${existe("[data-kids=janela-sair]")})`, 30000);
  await jogo.esperarMapa();
  assert.deepEqual(await emJogo(), ["Lia"]);
  assert.equal((await jogo.sessaoDe("Lia")).id, lia.id);
  assert.equal((await sessoesGravadas()).length, 0, "continuar mais tarde não grava sessão");
  const beto = (await partidas()).find((x) => x.crianca_id !== lia.praticante.id);
  assert.ok(beto?.estado, "a partida do Beto está salva");
  // agora só a Lia: a janela é a de antes (sem "Quem sai?")
  await abrirSair();
  assert.equal(await b.evaluate(existe("[data-kids=quem-sai]")), false);
  assert.match(await textoJanela(), /Vale para todas as crianças desta sessão: Lia/);
  await clicar("[data-kids=encerrar]");
  await b.waitFor(existe("[data-kids=confirmar-encerrar]"));
  assert.match(await textoJanela(), /Tem certeza\? O progresso desta partida será perdido/);
  assert.deepEqual(await botoesConfirmar(), [["Sim, encerrar", false], ["Não", false]], "com UMA criança: «Sim, encerrar», também sem destaque");
  await clicar("[data-kids=confirmar-encerrar]");
  await b.waitFor(existe("[data-kids=pin-ricardo]"), 30000);
  assert.deepEqual(await emJogo(), []);
});

test("3. reiniciar só o Beto (com o PIN do Professor): a Lia fica com a mesma sessão", so("3"), async () => {
  await duasEmJogo();
  const lia = await jogo.sessaoDe("Lia");
  const beto = await jogo.sessaoDe("Beto");
  await abrirSair();
  await marcar("Beto");
  await clicar("[data-kids=reiniciar]");
  await b.waitFor(existe("[data-kids=pin-ricardo]"), 30000);
  for (let i = 0; i < 4; i += 1) {
    await b.evaluate(`(()=>{const el=document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}];const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,'0');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    if (i < 3) await b.waitFor(`document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}].value==='0'`);
  }
  await b.waitFor(existe("[data-kids=confirmar-reiniciar]"), 30000);
  assert.match(await textoJanela(), /Beto/);
  assert.doesNotMatch(await textoJanela(), /Lia/);
  await clicar("[data-kids=confirmar-reiniciar]");
  await b.waitFor(`!(${existe("[data-kids=janela-sair]")})`, 30000);
  const betoDepois = await jogo.sessaoDe("Beto");
  assert.notEqual(betoDepois.id, beto.id, "o Beto tem sessão nova");
  assert.equal(betoDepois.fase, "dado");
  const liaDepois = await jogo.sessaoDe("Lia");
  assert.equal(liaDepois.id, lia.id);
  assert.equal(liaDepois.fase, "jogo");
  const linhas = await sessoesGravadas();
  assert.deepEqual(linhas.map((l) => [l.id, l.resultado]), [[beto.id, "abandonada"]]);
});

test("4. \"Marcar todas\" + Desistir: as duas abandonadas e volta à administração com PIN", so("4"), async () => {
  await duasEmJogo();
  await abrirSair();
  await clicar("[data-kids=sai-todas]");
  await b.waitFor("[...document.querySelectorAll('[data-kids=sai-crianca] input')].every(i=>i.checked)");
  await clicar("[data-kids=encerrar]");
  await b.waitFor(existe("[data-kids=confirmar-encerrar]"));
  assert.match(await textoJanela(), /Desistir da partida de Beto e Lia\? O progresso será perdido\./);
  assert.doesNotMatch(await textoJanela(), /continua/, "ninguém continua: a frase não cita ninguém");
  await clicar("[data-kids=confirmar-encerrar]");
  await b.waitFor(existe("[data-kids=pin-ricardo]"), 30000);
  assert.deepEqual(await emJogo(), []);
  const linhas = await sessoesGravadas();
  assert.equal(linhas.length, 2);
  assert.ok(linhas.every((l) => l.resultado === "abandonada"));
  assert.ok((await partidas()).every((p) => p.estado === null));
});

// relato de 23/12/2026 02:23 (item 8): arquivar recusa a criança que está jogando NESTE aparelho (modo local: o 007
// está sempre "aplicado"); a que não está jogando arquiva normalmente
test("5. arquivar a criança que está jogando neste aparelho é recusado (diz quem e o que fazer)", so("5"), async () => {
  await duasEmJogo();
  await clicar("[data-kids=adicionar]");
  await planeta.pin();
  await planeta.fecharQuemJoga();
  await planeta.aba("criancas");
  await clicar("[data-kids=item-crianca][data-crianca=Beto]");
  await b.waitFor(existe("[data-kids=fila][data-crianca=Beto]"));
  await clicar("[data-kids=arquivar-crianca]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-arquivar]')?.dataset.estado==='erro'", 30000);
  assert.match(await b.evaluate("document.querySelector('[data-kids=gravacao-arquivar]').innerText"), /Beto está jogando neste aparelho agora\. Tire Beto do jogo \(botão Sair\) antes de arquivar\./);
  assert.equal(await b.evaluate(existe("[data-kids=confirmar-duas]")), false, "nem pergunta");
  assert.equal((await criancas()).find((c) => c.nome === "Beto").arquivado, undefined, "nada gravado");
});

/** Navegador limpo, Ana, Beto e Lia com o Treino Um na fila, o jogo começado e o dado rolado para as três. */
async function tresEmJogo() {
  await b.navigate(`${appUrl}?limpo=${Date.now()}#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  await planeta.exercicio("Agachamento", "repetições");
  await planeta.treino("Treino Um", [["Agachamento", 10]]);
  for (const nome of ["Ana", "Beto", "Lia"]) { await planeta.crianca(nome); await planeta.porNaFila("Treino Um"); }
  await planeta.jogar([["Ana", "unicornio"], ["Beto", "unicornio"], ["Lia", "unicornio"]]);
  for (const nome of ["Ana", "Beto", "Lia"]) {
    await clicar(`[data-aba=${js(nome)}]`);
    await b.waitFor(`document.querySelector(${js(`[data-aba=${js(nome)}]`)})?.getAttribute('aria-selected')==='true'`);
    await jogo.rolarDado();
  }
}

// achado de dois agentes cegos no relatório do PR 28 (textos decididos em 24/12/2026)
test("6. três crianças: a confirmação de desistir diz quem sai e quem continua; com todas marcadas, não cita ninguém", so("6"), async () => {
  await tresEmJogo();
  await abrirSair();
  await marcar("Ana");
  await marcar("Lia");
  await clicar("[data-kids=encerrar]");
  await b.waitFor(existe("[data-kids=confirmar-encerrar]"));
  assert.match(await textoJanela(), /Desistir da partida de Ana e Lia\? O progresso será perdido\. Beto continua jogando\./);
  await capturar("sair-confirmar-tres.png");
  // "Não" volta à escolha; "Marcar todas" e de novo
  await clicar("[data-kids=confirmar-encerrar] ~ button");
  await b.waitFor(existe("[data-kids=sai-todas]"));
  assert.equal(await b.evaluate("document.querySelector('[data-kids=sai-todas]').innerText"), "Marcar todas");
  await clicar("[data-kids=sai-todas]");
  await b.waitFor("[...document.querySelectorAll('[data-kids=sai-crianca] input')].every(i=>i.checked)");
  await clicar("[data-kids=encerrar]");
  await b.waitFor(existe("[data-kids=confirmar-encerrar]"));
  assert.match(await textoJanela(), /Desistir da partida de Ana, Beto e Lia\? O progresso será perdido\./);
  assert.doesNotMatch(await textoJanela(), /continua/);
  assert.equal((await sessoesGravadas()).length, 0, "só perguntou: nada gravado");
});

/** Relógio falso: Date.now() da página passa a somar window.__desvio (o teste avança o tempo sem esperar). */
const instalarRelogio = () => b.evaluate("(()=>{if(window.__relogioFalso)return true;const real=Date.now.bind(Date);window.__desvio=0;Date.now=()=>real()+window.__desvio;window.__relogioFalso=true;return true})()");
const avancar = (ms) => b.evaluate(`window.__desvio+=${ms}`);
const guardado = () => b.evaluate("localStorage.getItem('terra-kids-jogo-v1')");
/** Espera a PRÓXIMA gravação do jogo (a aba da frente corre, então o texto guardado muda a cada gravação). */
async function proximaGravacao() {
  const antes = await guardado();
  await b.waitFor(`localStorage.getItem('terra-kids-jogo-v1')!==${js(antes)}`, 20000);
}
const temposAtivos = async () => Object.fromEntries((await jogo.jogoGuardado()).abas.map((s) => [s.praticante.nome, s.tempoAtivoMs]));
const DEZ_MIN = 10 * 60 * 1000;

test("7. o relógio de quem fica jogando NÃO corre com \"Sair\" aberta, nem no PIN do reinício", so("7"), async () => {
  await duasEmJogo();
  await instalarRelogio();
  await proximaGravacao();
  const antes = await temposAtivos();
  // a janela "Sair" fica aberta 10 minutos (relógio falso) e o Professor volta ao jogo
  await abrirSair();
  await avancar(DEZ_MIN);
  await clicar("[data-kids=cancelar-sair]");
  await b.waitFor(`!(${existe("[data-kids=janela-sair]")})`);
  await proximaGravacao();
  const depois = await temposAtivos();
  assert.equal(depois.Beto, antes.Beto, "o Beto (aba de trás) não contou nada");
  assert.ok(depois.Lia - antes.Lia < 60_000, `a Lia (aba da frente) não contou os 10 min da janela aberta: ${antes.Lia} -> ${depois.Lia} ms`);
  // depois de fechar, a Lia volta a contar (do momento em que a janela fechou)
  await avancar(60_000);
  await proximaGravacao();
  const correndo = await temposAtivos();
  assert.ok(correndo.Lia - depois.Lia >= 60_000, `a Lia voltou a contar: ${depois.Lia} -> ${correndo.Lia} ms`);
  // o PIN do reinício (Beto marcado) também fica 10 minutos; "Voltar ao jogo" no PIN
  await abrirSair();
  await marcar("Beto");
  await clicar("[data-kids=reiniciar]");
  await b.waitFor(existe("[data-kids=cancelar-pin]"), 30000);
  await avancar(DEZ_MIN);
  await clicar("[data-kids=cancelar-pin]");
  await jogo.esperarMapa();
  await proximaGravacao();
  const fim = await temposAtivos();
  assert.equal(fim.Beto, antes.Beto, "o Beto continua sem contar");
  assert.ok(fim.Lia - correndo.Lia < 60_000, `a Lia não contou os 10 min do PIN: ${correndo.Lia} -> ${fim.Lia} ms`);
});
