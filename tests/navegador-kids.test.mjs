// Jogo Kids no navegador de verdade (modo local, endereço da raiz com #kids), com arquivos FALSOS gerados numa pasta
// temporária fora do repositório (tests/helpers/kids-arquivos-falsos.mjs). Três caminhos:
//   1. uma criança, do treino do Ricardo até a conversa com o Professor Terra (sessão guardada uma vez);
//   2. duas abas com sorteios diferentes: trocar de aba e voltar não perde nada;
//   3. adicionar uma criança no meio de uma parada aberta: a primeira volta exatamente onde estava.
// O personagem é levado às paradas pelo atalho de teste do servidor de desenvolvimento (window.__terraKids).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { criarPastaKidsFalsa } from "./helpers/kids-arquivos-falsos.mjs";
import { LUGARES_REAIS, PROFESSOR_TERRA } from "../src/funcionalidades/kids/config/temporada-1.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
process.env.TERRA_KIDS_ARQUIVOS = pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-"); });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const js = (v) => JSON.stringify(v);
const existe = (sel) => `document.querySelector(${js(sel)})!==null`;
const clicar = (sel) => b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});if(!el||el.disabled)return false;el.click();return true})()`);
const digitar = (sel, valor) => b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');d.set.call(el,${js(valor)});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
const tecla = (k) => b.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:${js(k)},bubbles:true}))`);
/** Clica até a condição valer (os botões das paradas ignoram um segundo clique por 400 ms). */
async function clicarAte(sel, condicao, tentativas = 20) {
  for (let i = 0; i < tentativas; i += 1) {
    await b.waitFor(existe(sel), 30000);
    await clicar(sel);
    try { await b.waitFor(condicao, 1000); return; } catch { /* clique ignorado pela trava: tenta de novo */ }
  }
  throw Error(`o clique em ${sel} não levou a ${condicao}`);
}
const jogoGuardado = () => b.evaluate("JSON.parse(localStorage.getItem('terra-kids-jogo-v1')||'null')");
const sessaoDe = async (nome) => (await jogoGuardado()).abas.find((s) => s.praticante.nome === nome);

async function pinDoRicardo() {
  await b.waitFor(existe("[data-kids=pin-ricardo] input"), 90000);
  for (let i = 0; i < 4; i += 1) {
    await b.evaluate(`(()=>{const el=document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}];const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,'0');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    if (i < 3) await b.waitFor(`document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}].value==='0'`);
  }
  await b.waitFor(existe("[data-kids=tela-ricardo]"), 30000);
}

/** Na tela do Ricardo: treino novo de 3 exercícios (ou o já guardado), e "para quem?". */
async function montarTreino({ novo }) {
  if (novo) {
    await digitar("[data-kids=nome-treino]", "Treino de teste");
    for (let n = 2; n <= 3; n += 1) { await clicar("[data-kids=mais-exercicio]"); await b.waitFor(`document.querySelectorAll('[data-kids=item-treino]').length===${n}`); }
  } else {
    await b.waitFor("[...document.querySelectorAll('[data-kids=treinos-guardados] option')].some(o=>o.textContent==='Treino de teste')", 30000);
    await b.waitFor("document.querySelector('[data-kids=nome-treino]').value==='Treino de teste'");
  }
  await clicar("[data-kids=usar-treino]");
  await b.waitFor(existe("[data-kids=tela-crianca]"), 30000);
}

async function novaCrianca(nome, personagem) {
  await b.waitFor(`${existe("[data-kids=cadastro]")}||${existe("[data-kids=sou-novo]")}`, 30000);
  if (await b.evaluate(existe("[data-kids=sou-novo]"))) { await clicar("[data-kids=sou-novo]"); await b.waitFor(existe("[data-kids=cadastro]")); }
  await digitar("[data-kids=nome-crianca]", nome);
  await clicar(`[data-personagem=${js(personagem)}]`);
  await b.waitFor(`document.querySelector('[data-personagem=${js(personagem)}]').getAttribute('aria-checked')==='true'`);
  await clicar("[data-kids=pronto-cadastro]");
  await b.waitFor(existe("[data-kids=sou-eu]"), 30000);
  await clicar("[data-kids=sou-eu]");
}

/** Rola o dado e confirma; devolve a missão mostrada. */
async function rolarDado() {
  await b.waitFor(existe("[data-kids=rolar]:not([disabled])"), 30000);
  await clicar("[data-kids=rolar]");
  await b.waitFor(existe("[data-kids=ok-dado]"), 30000);
  const missao = await b.evaluate("(()=>{const m=document.querySelector('[data-kids=missao]');return {baus:Number(m.dataset.baus),monstros:Number(m.dataset.monstros)}})()");
  await clicar("[data-kids=ok-dado]");
  await b.waitFor(`${existe("[data-kids=mapa]")}&&window.__terraKids!==undefined`, 60000);
  return missao;
}

async function irPara(cena, x, y) { await b.evaluate(`window.__terraKids.irPara(${js(cena)},${x},${y})`); }

/** Leva o personagem à parada e a resolve de ponta a ponta. */
async function resolverParada(p) {
  await irPara(p.bioma, p.x, p.y);
  await b.waitFor(existe("[data-kids=area-zoom]"), 30000);
  if (p.tipo === "bau") {
    await b.waitFor(existe("[data-kids=painel-bau]"), 30000);
    const senha = LUGARES_REAIS.find((l) => l.id === p.lugarReal).senha;
    const errada = senha === "00" ? "11" : "00";
    for (const t of [...errada, "OK"]) await clicar(`[data-tecla=${js(t)}]`);
    await b.waitFor(existe("[data-kids=quase]"));
    assert.match(await b.evaluate("document.querySelector('[data-kids=quase]').textContent"), /Quase! Procure de novo/);
    for (const t of senha) { await clicar(`[data-tecla=${js(t)}]`); }
    await b.waitFor(`document.querySelector('[data-kids=visor]').textContent===${js(senha)}`);
    await clicar("[data-tecla=OK]");
    await b.waitFor(existe("[data-kids=texto-exercicio]"));
    await clicarAte("[data-kids=acabei]", "document.querySelector('[data-kids=area-zoom]')===null");
  } else if (p.tipo === "monstro") {
    await b.waitFor(existe("[data-kids=texto-exercicio]"), 30000);
    await clicarAte("[data-kids=acabei]", existe("[data-kids=ppt]"));
    for (let rodada = 0; rodada < 40; rodada += 1) {
      await b.waitFor(`${existe("[data-kids=ppt]")}||${existe("[data-kids=tarefinha]")}||${existe("[data-kids=fim-monstro]")}`, 30000);
      if (await b.evaluate(existe("[data-kids=fim-monstro]"))) break;
      if (await b.evaluate(existe("[data-kids=tarefinha]"))) { await clicarAte("[data-kids=fiz]", `!(${existe("[data-kids=tarefinha]")})`); continue; }
      // a jogada: aperta 1 (pedra) e espera o resultado da rodada sumir
      await tecla("1");
      await b.waitFor(existe("[data-kids=resultado-jogada]"), 10000);
      await b.waitFor(`!(${existe("[data-kids=resultado-jogada]")})`, 10000);
    }
    await clicarAte("[data-kids=continuar]", "document.querySelector('[data-kids=area-zoom]')===null");
  } else {
    await b.waitFor(existe("[data-kids=figurinha]"), 30000);
    await clicarAte("[data-kids=fechar-figurinha]", "document.querySelector('[data-kids=area-zoom]')===null");
  }
}

test("1. uma criança: treino do Ricardo → cadastro → dado → baús, monstros e figurinha → Professor Terra; guardada uma vez", async () => {
  await b.navigate(`${appUrl}#kids`);
  await b.waitFor(existe("[data-kids=carregando],[data-kids=jogo]"), 90000);
  await pinDoRicardo();
  await montarTreino({ novo: true });
  await novaCrianca("Lia", "unicornio-azul");
  const missao = await rolarDado();
  assert.equal(missao.baus + missao.monstros, 3, "o dado divide os 3 exercícios entre baús e monstros");
  assert.ok(missao.baus >= 1 && missao.monstros >= 1);
  await b.waitFor("window.__terraKids.cena!==null", 30000);
  assert.equal(await b.evaluate("window.__terraKids.cena"), "vila", "começa na Vila");
  const sessao = await sessaoDe("Lia");
  assert.equal(sessao.missao.paradas.length, 4, "3 exercícios + 1 figurinha");
  for (const p of sessao.missao.paradas) await resolverParada(p);
  await b.waitFor(existe("[data-kids=volte-vila]"));
  assert.match(await b.evaluate("document.querySelector('[data-kids=volte-vila]').textContent"), /Professor Terra/);
  await irPara(PROFESSOR_TERRA.cena, PROFESSOR_TERRA.x, PROFESSOR_TERRA.y);
  await b.waitFor(existe("[data-kids=conclusao]"), 30000);
  await b.waitFor(existe("[data-kids=fechar-aba]"), 30000);
  assert.match(await b.evaluate("document.querySelector('[data-kids=porcentagem]').textContent"), /100/);
  const guardadas = await b.evaluate("JSON.parse(localStorage.getItem('terra-kids-sessoes-v1')||'[]')");
  assert.equal(guardadas.length, 1, "a sessão foi guardada uma vez");
  assert.equal(guardadas[0].praticante_id, sessao.praticante.id);
  assert.equal(guardadas[0].baus_abertos, missao.baus);
  assert.ok(guardadas[0].tempo_total_s >= 1);
  await clicar("[data-kids=fechar-aba]");
  await b.waitFor("document.querySelectorAll('[data-aba]').length===0");
});

test("2. duas abas com sorteios diferentes: trocar e voltar não perde nada; a de trás fica pausada", async () => {
  await clicar("[data-kids=adicionar]");
  await pinDoRicardo();
  await montarTreino({ novo: false });
  await novaCrianca("Ana", "unicornio-verde");
  await rolarDado();
  const ana = await sessaoDe("Ana");
  await resolverParada(ana.missao.paradas[0]);
  await b.waitFor(`document.querySelector('[data-kids=placar]').innerText.length>0`);
  const placarAna = await b.evaluate("document.querySelector('[data-kids=placar]').innerText");
  const anaComUmaFeita = await sessaoDe("Ana");

  await clicar("[data-kids=adicionar]");
  await pinDoRicardo();
  await montarTreino({ novo: false });
  await novaCrianca("Bia", "unicornio-dourado");
  await rolarDado();
  const bia = await sessaoDe("Bia");
  assert.notEqual(bia.missao.semente, ana.missao.semente, "cada criança tem o seu sorteio");
  assert.notDeepEqual(bia.missao.paradas, ana.missao.paradas);
  const anaPausada = await sessaoDe("Ana");
  assert.equal(anaPausada.ativoDesde, null, "a aba de trás não conta tempo");

  await clicar("[data-aba=Ana]");
  await b.waitFor(`${existe("[data-kids=mapa]")}&&document.querySelector('[data-aba=Ana]').getAttribute('aria-selected')==='true'`, 30000);
  await b.waitFor(`document.querySelector('[data-kids=placar]').innerText===${js(placarAna)}`, 30000);
  const anaDeVolta = await sessaoDe("Ana");
  assert.deepEqual(anaDeVolta.estados, anaComUmaFeita.estados, "nada mudou nas paradas da Ana");
  assert.equal(Object.values(anaDeVolta.estados).filter((e) => e.feita).length, 1, "a parada feita continua feita");
  assert.deepEqual(anaDeVolta.missao, ana.missao, "o sorteio da Ana é o mesmo");
  await b.waitFor(existe("[data-kids=tempo-total]"));
});

test("3. adicionar criança com uma parada aberta: a primeira volta na mesma parada, sem perder nada", async () => {
  const ana = await sessaoDe("Ana");
  const pendente = ana.missao.paradas.find((p) => !ana.estados[p.id]?.feita);
  await irPara(pendente.bioma, pendente.x, pendente.y);
  await b.waitFor(existe("[data-kids=area-zoom]"), 30000);
  await b.waitFor(existe("[data-kids=painel-bau],[data-kids=texto-exercicio],[data-kids=figurinha]"), 30000);
  const antes = await sessaoDe("Ana");
  assert.equal(antes.encontro.paradaId, pendente.id);

  await clicar("[data-kids=adicionar]");
  await pinDoRicardo();
  await montarTreino({ novo: false });
  await novaCrianca("Caio", "unicornio");
  await rolarDado();
  assert.equal((await jogoGuardado()).abas.length, 3);

  await clicar("[data-aba=Ana]");
  await b.waitFor(existe("[data-kids=area-zoom]"), 30000);
  const depois = await sessaoDe("Ana");
  assert.equal(depois.encontro.paradaId, pendente.id, "a Ana volta na mesma parada");
  assert.deepEqual(depois.estados, antes.estados);
  assert.equal(await b.evaluate(`document.querySelector('[data-kids=area-zoom]').dataset.tipo`), pendente.tipo);
});

test("4. recarregar no meio: enquanto os arquivos carregam (ou se a carga falha e sai pelo ← Menu), o jogo guardado não é apagado", async () => {
  const antes = await jogoGuardado();
  assert.equal(antes.abas.length, 3);
  // segura a lista dos arquivos: o jogo fica em "Carregando…" o tempo que o teste quiser
  const presos = [];
  const aoPausar = (evento) => { const m = JSON.parse(evento.data); if (m.method === "Fetch.requestPaused") presos.push(m.params.requestId); };
  b.socket.addEventListener("message", aoPausar);
  await b.send("Fetch.enable", { patterns: [{ urlPattern: "*__kids-arquivos/lista.json*" }] });
  try {
    await b.send("Page.reload");
    await b.waitFor(existe("[data-kids=baixando]"), 60000);
    for (const limite = Date.now() + 30000; !presos.length && Date.now() < limite;) await new Promise((r) => setTimeout(r, 50));
    assert.ok(presos.length > 0, "a lista ficou presa");
    // o relógio de 3 s passa enquanto carrega: espera a página registrar pelo menos 2 marcas de tempo do jogo
    await b.evaluate("window.__marcas=0;window.__marcador=setInterval(()=>window.__marcas++,1000)");
    await b.waitFor("window.__marcas>=4", 15000);
    assert.equal((await jogoGuardado()).abas.length, 3, "carregando: as 3 crianças continuam guardadas");
    await clicar("[data-kids=baixando] [data-menu-botao]");
    await b.waitFor(`!(${existe("[data-kids=baixando]")})`, 30000);
    assert.equal((await jogoGuardado()).abas.length, 3, "saiu pelo ← Menu durante a carga: continuam guardadas");
  } finally {
    for (const id of presos) await b.send("Fetch.continueRequest", { requestId: id }).catch(() => {});
    await b.send("Fetch.disable");
    b.socket.removeEventListener("message", aoPausar);
  }
  await b.navigate(`${appUrl}?volta=1#kids`);
  await b.waitFor("document.querySelectorAll('[data-aba]').length===3", 90000);
  assert.deepEqual((await jogoGuardado()).abas.map((s) => s.praticante.nome).sort(), ["Ana", "Bia", "Caio"]);
});
