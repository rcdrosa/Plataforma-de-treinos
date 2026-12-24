// Planeta Terrinha: "Sair › Reiniciar partida" no navegador de verdade (modo local: os dados ficam no appStorage do
// navegador, com as mesmas regras do Supabase; arquivos do jogo FALSOS numa pasta temporária).
//   1. PIN errado -> nada muda;
//   2. cancelar no "Tem certeza?" -> nada muda;
//   3. PIN certo -> a sessão vira abandonada e a Lia recomeça do dado, com o mesmo treino e item da fila, mapa e névoa
//      do zero; joga de novo;
//   4. recarregar a página -> volta a sessão NOVA (não a antiga);
//   5. na administração: o histórico mostra "Abandonado" e a fila não andou;
//   6. duas crianças -> as duas reiniciam;
//   7. administração › "Limpar jogo travado deste aparelho" com as duas em jogo -> 2 abandonos, sem partida salva, o
//      "Voltar ao jogo" some e recarregar não traz a partida de volta.
// Com TERRA_CAPTURAS=<pasta> grava reiniciar-botao.png, reiniciar-confirmar.png e limpar-jogo-confirmar.png (arquivos
// FALSOS: sem arte do pacote).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { criarPastaKidsFalsa } from "./helpers/kids-arquivos-falsos.mjs";
import { ajudasDoPlaneta } from "./helpers/kids-admin-navegador.mjs";
import { ajudasDoJogo } from "./helpers/kids-jogo-navegador.mjs";
import { criarNevoa, nevoaParaTexto } from "../src/funcionalidades/kids/nevoa.mjs";

const pastaFalsa = await criarPastaKidsFalsa();
process.env.TERRA_KIDS_ARQUIVOS = pastaFalsa;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { connectBrowser, removeTempDir, startViteApp } = await import("./helpers/browser.mjs");

let appUrl;
let stopApp = async () => {};
let b;
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-reiniciar-"); });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { js, existe, clicar } = jogo;
const ler = (chave) => b.evaluate(`JSON.parse(localStorage.getItem(${js(chave)})||'[]')`);
const sessoesGravadas = () => ler("terra-kids-sessoes-v1");
const NEVOA_ZERO = nevoaParaTexto(criarNevoa());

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

/** Navegador limpo: exercício, Treino Um e Dois, as crianças com a fila [Um, Dois] e o jogo começado para elas. */
async function montar(pares) {
  await b.navigate(`${appUrl}?limpo=${Date.now()}#kids`);
  await b.evaluate("localStorage.clear()");
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  await planeta.exercicio("Agachamento", "repetições");
  await planeta.treino("Treino Um", [["Agachamento", 10]]);
  await planeta.treino("Treino Dois", [["Agachamento", 12]]);
  for (const [nome] of pares) { await planeta.crianca(nome); await planeta.porNaFila("Treino Um"); await planeta.porNaFila("Treino Dois"); }
  await planeta.jogar(pares);
  await b.waitFor(existe("[data-kids=tela-dado]"), 60000);
}
/** Digita o PIN na tela do Planeta Terrinha (os 4 campos), sem esperar a administração. */
async function digitarPin(pin) {
  await b.waitFor(existe("[data-kids=pin-ricardo] input"), 30000);
  for (let i = 0; i < 4; i += 1) {
    await b.evaluate(`(()=>{const el=document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}];const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,${js(pin[i])});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    if (i < 3) await b.waitFor(`document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}].value===${js(pin[i])}||document.querySelectorAll('[data-kids=pin-ricardo] input')[${i + 1}]===document.activeElement`);
  }
}
let capturou = false;
/** Sair › Reiniciar partida -> PIN; termina na tela do PIN preenchido. */
async function pedirReinicio(pin) {
  await clicar("[data-kids=sair]");
  await b.waitFor(existe("[data-kids=janela-sair] [data-kids=reiniciar]"));
  // duas ou mais crianças: a janela pergunta "Quem sai?" (nenhuma marcada); aqui reiniciam todas
  if (await b.evaluate(existe("[data-kids=quem-sai]"))) {
    await clicar("[data-kids=sai-todas]");
    await b.waitFor("[...document.querySelectorAll('[data-kids=sai-crianca] input')].every(i=>i.checked)");
  }
  assert.match(await b.evaluate("document.querySelector('[data-kids=explica-reiniciar]').innerText"), /Volta ao começo: mapa, névoa, baús e monstros recomeçam, e o treino de cada criança continua o mesmo/i);
  if (!capturou) await capturar("reiniciar-botao.png");
  await clicar("[data-kids=reiniciar]");
  await b.waitFor(existe("[data-kids=pin-ricardo]"), 30000);
  await digitarPin(pin);
}
async function confirmarTela() {
  await b.waitFor(existe("[data-kids=confirmar-reiniciar]"), 30000);
  assert.match(await b.evaluate("document.querySelector('[data-kids=janela-sair]').innerText"), /Tem certeza\?/);
  if (!capturou) { await capturar("reiniciar-confirmar.png"); capturou = true; }
}
const primeiraParada = async (nome) => { const s = await jogo.sessaoDe(nome); return s.missao.paradas.find((p) => !s.estados[p.id]?.feita); };

let antiga;
test("1. PIN errado: nada muda (a mesma sessão, os mesmos baús feitos, nada gravado)", async () => {
  await montar([["Lia", "unicornio"]]);
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada("Lia"));
  antiga = await jogo.sessaoDe("Lia");
  await pedirReinicio("1234");
  await b.waitFor(`document.querySelector('[data-kids=pin-ricardo]')?.innerText.includes('PIN errado')`, 15000);
  assert.equal(await b.evaluate(existe("[data-kids=confirmar-reiniciar]")), false, "sem PIN certo, nem a confirmação aparece");
  await clicar("[data-kids=cancelar-pin]");
  await jogo.esperarMapa();
  const s = await jogo.sessaoDe("Lia");
  assert.equal(s.id, antiga.id);
  assert.deepEqual(s.estados, antiga.estados);
  assert.equal((await sessoesGravadas()).length, 0, "nada gravado");
});

test("2. cancelar no \"Tem certeza?\": nada muda", async () => {
  await pedirReinicio("0000");
  await confirmarTela();
  await clicar("[data-kids=nao-reiniciar]");
  await jogo.esperarMapa();
  const s = await jogo.sessaoDe("Lia");
  assert.equal(s.id, antiga.id);
  assert.deepEqual(s.estados, antiga.estados);
  assert.equal((await sessoesGravadas()).length, 0, "nada gravado");
});

let nova;
test("3. PIN certo + Sim: abandonada; a Lia recomeça do dado com o mesmo treino, mapa e névoa do zero, e joga", async () => {
  await pedirReinicio("0000");
  await confirmarTela();
  await clicar("[data-kids=confirmar-reiniciar]");
  await b.waitFor(`${existe("[data-kids=tela-dado]")}&&!(${existe("[data-kids=janela-sair]")})`, 30000);
  const linhas = await sessoesGravadas();
  assert.deepEqual(linhas.map((l) => [l.id, l.resultado, l.fila_item_id]), [[antiga.id, "abandonada", antiga.filaItemId]]);
  const guardado = await jogo.jogoGuardado();
  assert.equal(guardado.abas.length, 1, "a sessão antiga não roda junto");
  nova = guardado.abas[0];
  assert.notEqual(nova.id, antiga.id);
  assert.equal(nova.fase, "dado");
  assert.equal(nova.treino.nome, "Treino Um", "o mesmo treino");
  assert.equal(nova.filaItemId, antiga.filaItemId, "o mesmo item da fila");
  assert.equal(nova.praticante.personagem, antiga.praticante.personagem, "o mesmo bichinho");
  assert.deepEqual(nova.estados, {});
  assert.deepEqual(nova.mapa.visitadas, { vila: true });
  assert.ok(Object.values(nova.mapa.nevoas).every((t) => t === NEVOA_ZERO), "névoa do zero");
  assert.ok(Object.values(antiga.mapa.nevoas).some((t) => t !== NEVOA_ZERO), "(a antiga tinha névoa aberta)");
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada("Lia"));
  assert.equal(Object.values((await jogo.sessaoDe("Lia")).estados).filter((e) => e.feita).length, 1, "joga de novo");
});

test("4. recarregar depois de reiniciar: volta a sessão nova", async () => {
  await b.waitFor(`JSON.parse(localStorage.getItem('terra-kids-jogo-v1')).abas[0].id===${js(nova.id)}`);
  await b.navigate(`${appUrl}?recarregou=1#kids`);
  await jogo.esperarMapa();
  const s = await jogo.sessaoDe("Lia");
  assert.equal(s.id, nova.id);
  assert.equal(Object.values(s.estados).filter((e) => e.feita).length, 1);
});

test("5. na administração: o histórico mostra Abandonado e a fila não andou", async () => {
  await clicar("[data-kids=sair]");
  await b.waitFor(existe("[data-kids=continuar-depois]"));
  await clicar("[data-kids=continuar-depois]");
  await planeta.pin();
  await planeta.crianca("Lia");
  assert.match(await b.evaluate("document.querySelector('[data-kids=linha-historico]').innerText"), /Treino Um.*Abandonado, volta na próxima/s);
  assert.deepEqual(await b.evaluate("[...document.querySelectorAll('[data-kids=item-fila]')].map(x=>[x.dataset.treino,x.dataset.estado])"), [["Treino Um", "vez"], ["Treino Dois", "pendente"]]);
});

test("6. duas crianças: as duas reiniciam", async () => {
  await montar([["Lia", "unicornio"], ["Téo", "unicornio"]]);
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada("Lia"));
  await clicar(`[data-aba=${js("Téo")}]`);
  await b.waitFor(existe("[data-kids=tela-dado]"), 30000);
  await jogo.rolarDado();
  const antes = (await jogo.jogoGuardado()).abas;
  assert.equal(antes.length, 2);
  await pedirReinicio("0000");
  await confirmarTela();
  assert.match(await b.evaluate("document.querySelector('[data-kids=janela-sair]').innerText"), /Lia, Téo/);
  await clicar("[data-kids=confirmar-reiniciar]");
  await b.waitFor(`${existe("[data-kids=tela-dado]")}&&!(${existe("[data-kids=janela-sair]")})`, 30000);
  const depois = (await jogo.jogoGuardado()).abas;
  assert.deepEqual(depois.map((s) => s.praticante.nome), ["Lia", "Téo"]);
  for (const [i, s] of depois.entries()) {
    assert.notEqual(s.id, antes[i].id);
    assert.equal(s.fase, "dado");
    assert.equal(s.filaItemId, antes[i].filaItemId);
  }
  assert.deepEqual((await sessoesGravadas()).map((l) => l.resultado).sort(), ["abandonada", "abandonada"]);
});

test("7. administração › Limpar jogo travado deste aparelho: 2 abandonos, sem partida, sem Voltar ao jogo, e recarregar não traz de volta", async () => {
  // as duas em jogo, com partida salva (fim de uma parada)
  await clicar(`[data-aba=${js("Lia")}]`);
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada("Lia"));
  await clicar(`[data-aba=${js("Téo")}]`);
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada("Téo"));
  const emJogo = (await jogo.jogoGuardado()).abas;
  assert.deepEqual(emJogo.map((s) => s.fase), ["jogo", "jogo"]);
  await b.waitFor("JSON.parse(localStorage.getItem('terra-kids-partidas-v1')||'[]').filter(p=>p.estado).length===2", 30000);
  // para a administração (pelo PIN) sem sair do jogo
  await clicar("[data-kids=adicionar]");
  await planeta.pin();
  await planeta.fecharQuemJoga();
  assert.ok(await b.evaluate(existe("[data-kids=voltar-ao-jogo]")), "antes: Voltar ao jogo");
  await clicar("[data-kids=limpar-jogo]");
  await b.waitFor(existe("[data-kids=confirmar-limpar]"));
  assert.match(await b.evaluate("document.querySelector('[data-kids=confirmar-limpar]').innerText"), /Isso apaga só a partida em andamento DESTE aparelho; o histórico e as filas não mudam/);
  await b.evaluate("document.querySelector('[data-kids=confirmar-limpar]').scrollIntoView({block:'center'})");
  await capturar("limpar-jogo-confirmar.png");
  await clicar("[data-kids=sim-limpar]");
  await b.waitFor(existe("[data-kids=resultado-limpar]"), 30000);
  assert.match(await b.evaluate("document.querySelector('[data-kids=resultado-limpar]').innerText"), /Jogo deste aparelho apagado\.$/);
  await b.waitFor(`!(${existe("[data-kids=voltar-ao-jogo]")})`);
  const linhas = await sessoesGravadas();
  for (const s of emJogo) assert.equal(linhas.find((l) => l.id === s.id)?.resultado, "abandonada", `abandono de ${s.praticante.nome}`);
  assert.equal(await b.evaluate("JSON.parse(localStorage.getItem('terra-kids-partidas-v1')||'[]').filter(p=>p.estado).length"), 0, "sem partida salva");
  assert.equal((await jogo.jogoGuardado())?.abas.length ?? 0, 0, "o jogo deste navegador ficou vazio");
  // o histórico da Lia: o reinício (teste 6) e a limpeza
  await planeta.crianca("Lia");
  await b.waitFor("document.querySelectorAll('[data-kids=linha-historico][data-resultado=abandonada]').length===2", 30000);
  // recarregar: não volta para o jogo (pede o PIN) e ninguém tem partida para continuar
  await b.navigate(`${appUrl}?depois-de-limpar=1#kids`);
  await planeta.pin();
  assert.equal(await b.evaluate(existe("[data-kids=voltar-ao-jogo]")), false);
  assert.equal((await jogo.jogoGuardado())?.abas.length ?? 0, 0);
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Téo] [data-kids=marcar]"), 30000);
  assert.equal(await b.evaluate(existe("[data-kids=partida-salva]")), false, "ninguém com partida salva");
});
