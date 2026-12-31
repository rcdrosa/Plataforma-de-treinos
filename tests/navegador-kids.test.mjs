// Jogo Kids no navegador de verdade (modo local, endereço da raiz com #kids), com arquivos FALSOS gerados numa pasta
// temporária fora do repositório (tests/helpers/kids-arquivos-falsos.mjs). Três caminhos:
//   1. uma criança, da administração (PIN, exercícios, treino, fila) até a conversa com o Professor Terrinha (sessão
//      guardada uma vez);
//   2. duas abas com sorteios diferentes: trocar de aba e voltar não perde nada;
//   3. adicionar uma criança no meio de uma parada aberta: a primeira volta exatamente onde estava.
// O personagem é levado às paradas pelo atalho de teste do servidor de desenvolvimento (window.__terraKids).
// Ajustes de 21/12/2026 (testes 5 a 8): teclado x caixa de texto, névoa opaca que não fecha mais, íris na troca de
// cena, música que volta no primeiro clique depois de reabrir, e a trava de duas abas do navegador.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { writeFile as gravarArquivo } from "node:fs/promises";
import { join as juntarCaminho } from "node:path";
import { criarPastaKidsFalsa, mp3Silencioso } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";
import { PROFESSOR_TERRA } from "../src/funcionalidades/kids/config/temporada-1.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
// a Vila tem música (um mp3 curto de silêncio): o botão da música mostra o estado de verdade (sem arquivo seria
// "Sem música neste lugar")
await gravarArquivo(juntarCaminho(pastaFalsa, "vila_musica.mp3"), mp3Silencioso());
process.env.TERRA_KIDS_ARQUIVOS = pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, connectChildPage, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-"); });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const js = (v) => JSON.stringify(v);
const existe = (sel) => `document.querySelector(${js(sel)})!==null`;
const clicar = (sel) => b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});if(!el||el.disabled)return false;el.click();return true})()`);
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

// Planeta Terrinha: PIN -> administração (exercícios, treino, criança e fila) -> "Quem vai jogar agora?" -> bichinho
const planeta = ajudasDoPlaneta({ evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) });
/** Criança nova com o "Treino de teste" na fila, e já no dado (a partir da administração). */
async function novaCrianca(nome, personagem) {
  await planeta.criancaComTreino(nome);
  await planeta.jogar([[nome, personagem]]);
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
    const senha = p.bau.senha; // o retrato do lugar guardado na parada (M-20261225-02)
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

test("1. uma criança: administração (treino e fila) → bichinho → dado → baús, monstros e figurinha → Professor Terrinha; guardada uma vez", async () => {
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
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
  assert.match(await b.evaluate("document.querySelector('[data-kids=volte-vila]').textContent"), /Professor Terrinha/);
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
  // a última aba fechou: volta para a administração pelo PIN
  await b.waitFor(existe("[data-kids=pin-ricardo]"), 30000);
});

test("2. duas abas com sorteios diferentes: trocar e voltar não perde nada; a de trás fica pausada", async () => {
  await planeta.pin();
  await novaCrianca("Ana", "unicornio-verde");
  await rolarDado();
  const ana = await sessaoDe("Ana");
  await resolverParada(ana.missao.paradas[0]);
  await b.waitFor(`document.querySelector('[data-kids=placar]').innerText.length>0`);
  const placarAna = await b.evaluate("document.querySelector('[data-kids=placar]').innerText");
  const anaComUmaFeita = await sessaoDe("Ana");

  await clicar("[data-kids=adicionar]");
  await planeta.pin();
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
  await planeta.pin();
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

// ---- ajustes de 21/12/2026 ----
// Teclas e cliques DE VERDADE (pelo DevTools, como um teclado e um mouse), não eventos sintéticos.
const CODIGO = { a: ["KeyA", 65], d: ["KeyD", 68], s: ["KeyS", 83], w: ["KeyW", 87] };
const teclaReal = (tipo, k) => b.send("Input.dispatchKeyEvent", { type: tipo, key: k, code: CODIGO[k][0], windowsVirtualKeyCode: CODIGO[k][1], ...(tipo === "keyDown" ? { text: k } : {}) });
const posicao = () => b.evaluate("window.__terraKids.posicao");
async function noMapaDe(nome) {
  await clicar(`[data-aba=${js(nome)}]`);
  await b.waitFor(`${existe("[data-kids=mapa]")}&&window.__terraKids!==undefined&&window.__terraKids.cena!==null&&window.__terraKids.iris===1`, 60000);
}

test("5. teclado: digitar 'wasd' na caixa Registrar erro vai para a caixa e não anda; A anda para a esquerda e D para a direita", async () => {
  await noMapaDe("Caio");
  await irPara("vila", 836, 600); // trecho reto: 60 px livres para cada lado
  await b.waitFor("window.__terraKids.posicao.x===836&&window.__terraKids.posicao.y===600");

  await clicar("[data-relato-botao]");
  await b.waitFor("document.activeElement&&document.activeElement.id==='relato-texto'", 10000);
  const antes = await posicao();
  for (const k of "wasd") { await teclaReal("keyDown", k); await teclaReal("keyUp", k); }
  await b.waitFor("document.getElementById('relato-texto').value==='wasd'", 5000);
  assert.deepEqual(await posicao(), antes, "com a caixa aberta, o personagem não andou");
  await b.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await b.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await b.waitFor("document.getElementById('relato-texto')===null");

  // A: esquerda
  const x0 = (await posicao()).x;
  await teclaReal("keyDown", "a");
  await b.waitFor(`window.__terraKids.posicao.x<${x0 - 10}`, 10000);
  await teclaReal("keyUp", "a");
  assert.ok((await posicao()).x < x0, "A anda para a esquerda");
  // D: direita
  const x1 = (await posicao()).x;
  await teclaReal("keyDown", "d");
  await b.waitFor(`window.__terraKids.posicao.x>${x1 + 10}`, 10000);
  await teclaReal("keyUp", "d");
  assert.ok((await posicao()).x > x1, "D anda para a direita");
});

test("6. névoa: opaca onde não passou; onde passou fica 255 ao trocar de cena, de aba e ao recarregar; troca pela borda com íris", async () => {
  await noMapaDe("Caio");
  // um ponto por onde passou
  await irPara("vila", 836, 600);
  await b.waitFor("window.__terraKids.nevoaEm('vila',836,600)===255");
  // névoa opaca: num canto ainda não explorado de uma cena COM névoa (a Floresta: o cenário falso é 40,110,50, bem
  // diferente das nuvens; o Gelo falso é claro demais para provar), numa tela de 1920 x 1080, os pixels bem dentro da
  // névoa têm a cor das nuvens. Fica de fora o canto de cima à direita (minimapa). A Vila não tem névoa (C3,
  // CENAS_SEM_NEVOA): ali a mesma amostra mostra o cenário, e a névoa guardada continua fechada.
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await b.waitFor("document.querySelector('.kj-canvas').width===1920", 15000);
  const amostrar = (id) => b.evaluate(`(()=>{
    const c=document.querySelector('.kj-canvas'),g=c.getContext('2d'),k=window.__terraKids,cores=[];
    for(let py=10;py<c.height-10;py+=Math.round(c.height/14))for(let px=10;px<c.width-10;px+=Math.round(c.width/18)){
      if(px>c.width*0.5&&py<c.height*0.5)continue;
      const p=k.pontoDaTela(px,py); if(p.x<0||p.y<0||p.x>1672||p.y>941)continue;
      let fundo=true; for(const dx of [-24,0,24])for(const dy of [-24,0,24])if(k.nevoaEm('${id}',Math.min(1671,Math.max(0,p.x+dx)),Math.min(940,Math.max(0,p.y+dy)))!==0)fundo=false;
      if(!fundo)continue; const d=g.getImageData(px,py,1,1).data; cores.push([d[0],d[1],d[2]]);
    } return cores; })()`);
  await irPara("floresta", 1400, 700);
  await b.waitFor("window.__terraKids.cena==='floresta'&&window.__terraKids.nevoaEm('floresta',1400,700)===255&&window.__terraKids.iris===1", 15000);
  const amostra = await amostrar("floresta");
  assert.ok(amostra.length >= 5, `achou ${amostra.length} pixels bem dentro da névoa`);
  for (const [r, g, bl] of amostra) assert.ok(r >= 200 && g >= 210 && bl >= 238, `névoa opaca (cor ${r},${g},${bl}; o cenário falso da Floresta é 40,110,50)`);
  await irPara("vila", 200, 200);
  await b.waitFor("window.__terraKids.cena==='vila'&&window.__terraKids.nevoaEm('vila',200,200)===255&&window.__terraKids.iris===1", 15000);
  const semNevoa = await amostrar("vila");
  assert.ok(semNevoa.length >= 5, `achou ${semNevoa.length} pontos da Vila ainda não explorados`);
  for (const [r, g, bl] of semNevoa) assert.ok(!(r >= 200 && g >= 210 && bl >= 238), `Vila sem névoa: cor ${r},${g},${bl} é de nuvem (o cenário falso é 96,160,90)`);
  await b.send("Emulation.clearDeviceMetricsOverride");
  await b.waitFor("document.querySelector('.kj-canvas').width!==1920", 15000);

  // troca de cena pela borda, andando: a íris fecha em volta do personagem e abre no Gelo
  await irPara("vila", 830, 110); // coluna livre até a borda norte (saída para o Gelo)
  await b.waitFor("window.__terraKids.posicao.y===110");
  await teclaReal("keyDown", "w");
  await b.waitFor("window.__terraKids.iris<0.6", 15000);
  await b.waitFor("window.__terraKids.cena==='gelo'&&window.__terraKids.iris===1", 15000);
  await teclaReal("keyUp", "w");
  assert.equal(await b.evaluate("window.__terraKids.nevoaEm('vila',836,600)"), 255, "trocou de cena: o caminho da Vila continua aberto");

  // volta à Vila, troca de aba e volta
  await irPara("vila", 836, 620);
  await b.waitFor("window.__terraKids.cena==='vila'");
  assert.equal(await b.evaluate("window.__terraKids.nevoaEm('vila',836,600)"), 255);
  await clicar("[data-aba=Bia]");
  await b.waitFor("document.querySelector('[data-aba=Bia]').getAttribute('aria-selected')==='true'");
  await noMapaDe("Caio");
  assert.equal(await b.evaluate("window.__terraKids.nevoaEm('vila',836,600)"), 255, "trocou de aba: continua aberto");

  // recarrega a página
  await b.waitFor(`(()=>{const s=JSON.parse(localStorage.getItem('terra-kids-jogo-v1')).abas.find(a=>a.praticante.nome==='Caio');return s.mapa.cena==='vila'})()`, 10000);
  await b.navigate(`${appUrl}?nevoa=1#kids`);
  await b.waitFor("document.querySelectorAll('[data-aba]').length===3", 90000);
  await noMapaDe("Caio");
  assert.equal(await b.evaluate("window.__terraKids.nevoaEm('vila',836,600)"), 255, "recarregou: continua aberto");
});

test("7. música: depois de reabrir a página no meio do jogo, volta no primeiro clique; o botão mostra se está ligada", async () => {
  await noMapaDe("Caio");
  await b.navigate(`${appUrl}?musica=1#kids`);
  await b.waitFor("document.querySelectorAll('[data-aba]').length===3", 90000);
  await noMapaDe("Caio");
  await b.waitFor(existe("[data-kids=musica]"));
  assert.match(await b.evaluate("document.querySelector('[data-kids=musica]').textContent"), /🔇/, "reabriu: ainda sem som (o navegador pede um gesto)");
  // um clique da criança no mapa (longe do botão da música)
  for (const type of ["mousePressed", "mouseReleased"]) await b.send("Input.dispatchMouseEvent", { type, x: 200, y: 300, button: "left", clickCount: 1 });
  await b.waitFor("/🔊/.test(document.querySelector('[data-kids=musica]').textContent)", 10000);
  // o botão desliga e liga
  await clicar("[data-kids=musica]");
  await b.waitFor("/🔇/.test(document.querySelector('[data-kids=musica]').textContent)");
  for (const type of ["mousePressed", "mouseReleased"]) await b.send("Input.dispatchMouseEvent", { type, x: 200, y: 300, button: "left", clickCount: 1 });
  assert.match(await b.evaluate("document.querySelector('[data-kids=musica]').textContent"), /🔇/, "desligou pelo botão: um clique no mapa não liga de novo");
  await clicar("[data-kids=musica]");
  await b.waitFor("/🔊/.test(document.querySelector('[data-kids=musica]').textContent)");
});

test("7b. música desligada pelo botão continua desligada depois de recarregar a página (G2)", async () => {
  await noMapaDe("Caio");
  await b.waitFor(existe("[data-kids=musica]"));
  if (/🔊/.test(await b.evaluate("document.querySelector('[data-kids=musica]').textContent"))) await clicar("[data-kids=musica]");
  await b.waitFor("/🔇/.test(document.querySelector('[data-kids=musica]').textContent)");
  assert.equal(await b.evaluate("localStorage.getItem('terra-kids-musica-v1')"), "desligada", "a escolha fica guardada (chave exclude: só deste navegador)");
  await b.navigate(`${appUrl}?musica=2#kids`);
  await b.waitFor("document.querySelectorAll('[data-aba]').length===3", 90000);
  await noMapaDe("Caio");
  await b.waitFor(existe("[data-kids=musica]"));
  for (const type of ["mousePressed", "mouseReleased"]) await b.send("Input.dispatchMouseEvent", { type, x: 200, y: 300, button: "left", clickCount: 1 });
  // dá tempo de o clique ser tratado: espera o próximo quadro duas vezes (condição, não pausa fixa)
  await b.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))");
  assert.match(await b.evaluate("document.querySelector('[data-kids=musica]').textContent"), /🔇/, "recarregou: o clique no mapa não liga a música que foi desligada");
  await clicar("[data-kids=musica]");
  await b.waitFor("/🔊/.test(document.querySelector('[data-kids=musica]').textContent)");
  assert.equal(await b.evaluate("localStorage.getItem('terra-kids-musica-v1')"), "ligada");
});

test("8. duas abas do navegador: a segunda mostra o aviso e não grava; quando a primeira sai do jogo, a segunda assume", async () => {
  await noMapaDe("Caio");
  // abrir janela pede um gesto do usuário (senão o Chrome bloqueia o window.open)
  await b.send("Runtime.evaluate", { expression: `void window.open(${js(`${appUrl}?segunda=1#kids`)})`, userGesture: true });
  const p2 = await connectChildPage(b, (url) => url.includes("segunda=1"));
  try {
    await p2.waitFor(existe("[data-kids=outra-aba]"), 60000);
    assert.match(await p2.evaluate("document.querySelector('[data-kids=outra-aba]').textContent"), /já está aberto em outra aba/);
    // a partir de agora, conta as gravações do jogo feitas pela segunda aba
    await p2.evaluate("window.__gravou=0;const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='terra-kids-jogo-v1')window.__gravou++;return o.call(this,k,v)}");
    // a primeira continua gravando (relógio de 3 s): espera duas gravações dela
    const t0 = await b.evaluate("localStorage.getItem('terra-kids-jogo-v1')");
    await b.waitFor(`localStorage.getItem('terra-kids-jogo-v1')!==${js(t0)}`, 15000);
    const t1 = await b.evaluate("localStorage.getItem('terra-kids-jogo-v1')");
    await b.waitFor(`localStorage.getItem('terra-kids-jogo-v1')!==${js(t1)}`, 15000);
    assert.equal(await p2.evaluate("window.__gravou"), 0, "a segunda aba não gravou nada");
    assert.equal(await p2.evaluate(existe("[data-kids=jogo]")), false, "a segunda aba não mostra o jogo");
    assert.equal((await jogoGuardado()).abas.length, 3, "as crianças continuam lá");

    // a primeira sai do jogo (← Menu): a segunda assume sozinha, com as mesmas crianças
    await clicar("[data-kids=jogo] [data-menu-botao]");
    await p2.waitFor("document.querySelectorAll('[data-aba]').length===3", 90000);
    assert.equal(await b.evaluate(existe("[data-kids=jogo]")), false);
  } finally {
    await p2.evaluate("window.close()").catch(() => {});
    await p2.close();
  }
});
