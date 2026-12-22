// Planeta Terrinha: a fila no jogo e a partida salva, no navegador de verdade (modo local: os dados ficam no
// appStorage do navegador, com as mesmas regras do Supabase; arquivos do jogo FALSOS numa pasta temporária).
// Os 6 caminhos da Fase 3 (REGRAS v3; D2 e D6), em sequência, com a criança Lia e a fila [Um, Dois, Três]:
//   1. concluir -> a fila anda (concluída com o fila_item_id; a partida salva é descartada);
//   2. Sair -> Encerrar -> o mesmo treino volta e o histórico mostra "Abandonado";
//   3. Sair -> Continuar mais tarde -> recarregar -> Continuar partida -> o mesmo estado (cena, névoa, paradas);
//   4. Começar nova -> a partida salva vira abandonada e o treino continua o mesmo;
//   5. fechar a página no meio (sem Sair) -> a partida ficou salva até a última parada feita;
//   6. o Professor tira da fila o treino da partida salva -> só "Começar nova".
// E os achados do revisor (7.2): 7. Encerrar que falha no meio; 8. partida encerrada em outro aparelho (a leitura das
// partidas salvas que falha está em navegador-kids-admin, teste 3: no modo local a leitura não falha).
// Com TERRA_CAPTURAS=<pasta> grava sair.png, sair-encerrar.png, quem-joga-partida-salva.png e aviso-outro-aparelho.png
// (arquivos do jogo FALSOS: as capturas não têm arte do pacote).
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
before(async () => { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; b = await connectBrowser("terra-kids-fila-"); });
after(async () => { await b?.close(); await stopApp(); await removeTempDir(pastaFalsa); });

const ponte = { evaluate: (e) => b.evaluate(e), waitFor: (e, t) => b.waitFor(e, t) };
const planeta = ajudasDoPlaneta(ponte);
const jogo = ajudasDoJogo(ponte);
const { js, existe, clicar } = jogo;
const ler = (chave) => b.evaluate(`JSON.parse(localStorage.getItem(${js(chave)})||'[]')`);
const sessoesGravadas = () => ler("terra-kids-sessoes-v1");
async function filaDaLia() {
  lia ??= (await ler("terra-kids-praticantes-v1")).find((p) => p.nome === "Lia").id;
  return (await ler("terra-kids-filas-v1")).find((f) => f.crianca_id === lia);
}
const partidaDaLia = async () => (await ler("terra-kids-partidas-v1")).find((p) => p.crianca_id === lia) ?? null;
let lia;

/** A fila da Lia como a administração mostra: [nome do treino, estado]. */
async function filaNaTela() {
  await planeta.crianca("Lia");
  return b.evaluate("[...document.querySelectorAll('[data-kids=item-fila]')].map(x=>[x.dataset.treino,x.dataset.estado])");
}
async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  // o botão "Registrar erro" dos ADULTOS fica por cima: some com ele só durante a captura
  const esconder = "[...document.body.querySelectorAll('*')].filter(el=>!el.closest('.kj-tela,.kj-ad-modal,[data-kids=aviso-comecar]')&&getComputedStyle(el).position==='fixed')";
  await b.evaluate(`${esconder}.forEach(el=>{el.dataset.capturaEscondido=el.style.visibility||'-';el.style.visibility='hidden'})`);
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await b.evaluate("document.querySelectorAll('[data-captura-escondido]').forEach(el=>{el.style.visibility=el.dataset.capturaEscondido==='-'?'':el.dataset.capturaEscondido;delete el.dataset.capturaEscondido})");
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}
let capturouSair = false;
/** "Sair" no jogo e uma das escolhas; termina no PIN. */
async function sair(escolha) {
  await clicar("[data-kids=sair]");
  await b.waitFor(existe("[data-kids=janela-sair]"));
  if (!capturouSair) await capturar("sair.png");
  if (escolha === "continuar-depois") {
    await clicar("[data-kids=continuar-depois]");
  } else {
    await clicar("[data-kids=encerrar]");
    await b.waitFor(existe("[data-kids=confirmar-encerrar]"));
    assert.match(await b.evaluate("document.querySelector('[data-kids=janela-sair]').innerText"), /Tem certeza\? O progresso desta partida será perdido/);
    if (!capturouSair) { await capturar("sair-encerrar.png"); capturouSair = true; }
    await clicar("[data-kids=confirmar-encerrar]");
  }
  await b.waitFor(existe("[data-kids=pin-ricardo]"), 30000);
}
/** Começar o jogo da Lia pela janela; `modo`: "nova" (bichinho e dado) ou "continuar" (volta no mapa). */
async function comecarLia(modo, { escolherNova = false } = {}) {
  await planeta.fecharQuemJoga();
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=marcar]"), 30000);
  if (escolherNova) { await clicar("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=comecar-nova]"); await b.waitFor("document.querySelector('[data-kids=comecar-nova]').checked"); }
  await clicar("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=marcar]");
  await b.waitFor("document.querySelector('[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=marcar]').checked");
  await clicar("[data-kids=comecar]");
  if (modo === "continuar") { await jogo.esperarMapa(); return; }
  // partida salva descartada: a janela pede para confirmar (clicar "▶ Começar" de novo)
  await b.waitFor(`${existe("[data-kids=confirmar-nova]")}||${existe("[data-kids=tela-personagem][data-crianca=Lia]")}`, 120000);
  if (escolherNova) assert.ok(await b.evaluate(existe("[data-kids=confirmar-nova]")), "Começar nova pede confirmação");
  if (await b.evaluate(existe("[data-kids=confirmar-nova]"))) await clicar("[data-kids=comecar]");
  await b.waitFor(existe("[data-kids=tela-personagem][data-crianca=Lia]"), 120000);
  await clicar("[data-kids=personagem-pronto]");
  await b.waitFor(existe("[data-kids=tela-dado]"), 30000);
}
const primeiraParada = async () => { const s = await jogo.sessaoDe("Lia"); return s.missao.paradas.find((p) => !s.estados[p.id]?.feita); };

test("1. concluir: a sessão vem do 1º item da fila e, concluída, a fila anda", async () => {
  await b.navigate(`${appUrl}#kids`);
  await planeta.pin();
  await planeta.exercicio("Agachamento", "repetições");
  await planeta.treino("Treino Um", [["Agachamento", 10]]);
  await planeta.treino("Treino Dois", [["Agachamento", 12]]);
  await planeta.treino("Treino Três", [["Agachamento", 8]]);
  await planeta.crianca("Lia");
  for (const t of ["Treino Um", "Treino Dois", "Treino Três"]) await planeta.porNaFila(t);
  const [um, dois] = (await filaDaLia()).itens;
  await comecarLia("nova");
  const s = await jogo.sessaoDe("Lia");
  assert.equal(s.treino.nome, "Treino Um");
  assert.equal(s.filaItemId, um.id, "a sessão guarda o item da fila");
  await jogo.rolarDado();
  // fim de cada parada: a partida é salva sozinha (D6)
  const p1 = await primeiraParada();
  await jogo.resolverParada(p1);
  await b.waitFor(`(()=>{const x=JSON.parse(localStorage.getItem('terra-kids-partidas-v1')||'[]').find(p=>p.crianca_id===${js(lia)});return Boolean(x&&x.estado&&x.estado.sessao.estados[${js(p1.id)}]?.feita)})()`, 30000);
  await jogo.jogarAteOFim("Lia");
  const [linha] = await sessoesGravadas();
  assert.equal(linha.resultado, "concluida");
  assert.equal(linha.fila_item_id, um.id);
  await b.waitFor(`(JSON.parse(localStorage.getItem('terra-kids-partidas-v1')||'[]').find(p=>p.crianca_id===${js(lia)})||{estado:null}).estado===null`, 30000);
  await clicar("[data-kids=fechar-aba]");
  await b.waitFor(existe("[data-kids=pin-ricardo]"), 30000);
  await planeta.pin();
  assert.deepEqual(await filaNaTela(), [["Treino Um", "feito"], ["Treino Dois", "vez"], ["Treino Três", "pendente"]], "a fila andou");
  assert.equal((await filaDaLia()).itens[1].id, dois.id);
});

test("2. Encerrar partida: grava como abandonada, o mesmo treino volta e o histórico mostra Abandonado", async () => {
  const dois = (await filaDaLia()).itens[1];
  await comecarLia("nova");
  assert.equal((await jogo.sessaoDe("Lia")).treino.nome, "Treino Dois");
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada());
  const id = (await jogo.sessaoDe("Lia")).id;
  await sair("encerrar");
  assert.equal((await jogo.jogoGuardado())?.abas.length ?? 0, 0, "o jogo deste navegador ficou vazio");
  const linha = (await sessoesGravadas()).find((l) => l.id === id);
  assert.equal(linha.resultado, "abandonada");
  assert.equal(linha.fila_item_id, dois.id);
  assert.equal((await partidaDaLia())?.estado ?? null, null, "nenhuma partida salva sobra");
  await planeta.pin();
  assert.deepEqual(await filaNaTela(), [["Treino Um", "feito"], ["Treino Dois", "vez"], ["Treino Três", "pendente"]], "o Treino Dois volta");
  assert.match(await b.evaluate("document.querySelector('[data-kids=linha-historico]').innerText"), /Treino Dois.*Abandonado, volta na próxima/s);
});

let antesDeSair;
test("3. Continuar mais tarde -> recarregar -> Continuar partida: o mesmo estado (cena, névoa, baús feitos)", async () => {
  await comecarLia("nova");
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada());
  await jogo.irPara("vila", 700, 640);
  await b.waitFor("window.__terraKids.cena==='vila'");
  // a gravação do grupo é de 3 em 3 s: espera ela trazer a cena nova (o estado que o motor tem agora)
  await b.waitFor("JSON.parse(localStorage.getItem('terra-kids-jogo-v1')).abas[0].mapa.cena==='vila'", 15000);
  antesDeSair = await jogo.sessaoDe("Lia");
  await sair("continuar-depois");
  assert.equal((await jogo.jogoGuardado())?.abas.length ?? 0, 0, "saiu do jogo deste navegador");
  const salva = await partidaDaLia();
  assert.ok(salva?.estado, "a partida ficou salva");
  assert.equal(salva.fila_item_id, antesDeSair.filaItemId);
  assert.equal((await sessoesGravadas()).some((l) => l.id === antesDeSair.id), false, "continuar mais tarde não grava sessão");
  await b.navigate(`${appUrl}?recarregou=1#kids`);
  await planeta.pin();
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=partida-salva]"), 30000);
  assert.equal(await b.evaluate("document.querySelector('[data-kids=continuar-partida]').checked"), true, "Continuar partida é o padrão");
  await capturar("quem-joga-partida-salva.png");
  await clicar("[data-kids=cancelar-quem-joga]");
  await comecarLia("continuar");
  const depois = await jogo.sessaoDe("Lia");
  assert.equal(depois.id, antesDeSair.id, "a mesma sessão");
  assert.deepEqual(depois.estados, antesDeSair.estados, "os mesmos baús e monstros feitos");
  assert.deepEqual(depois.missao, antesDeSair.missao, "a mesma missão do dado");
  assert.equal(depois.mapa.cena, "vila");
  assert.deepEqual(depois.mapa.nevoas, antesDeSair.mapa.nevoas, "a mesma névoa");
  assert.equal(await b.evaluate("window.__terraKids.cena"), "vila", "o jogo volta na mesma cena");
  assert.ok(depois.tempoAtivoMs >= antesDeSair.tempoAtivoMs, "o tempo ativo continua de onde parou");
});

test("4. Começar nova: a partida salva vira abandonada e o mesmo treino começa do zero", async () => {
  const velha = antesDeSair.id;
  await sair("continuar-depois");
  await planeta.pin();
  await comecarLia("nova", { escolherNova: true });
  const linha = (await sessoesGravadas()).find((l) => l.id === velha);
  assert.equal(linha?.resultado, "abandonada", "a partida descartada conta como abandonada");
  assert.equal((await partidaDaLia())?.estado ?? null, null);
  const nova = await jogo.sessaoDe("Lia");
  assert.notEqual(nova.id, velha);
  assert.equal(nova.treino.nome, "Treino Dois", "o treino da vez continua o mesmo");
});

test("5. fechar a página no meio (sem Sair): a partida ficou salva até a última parada feita", async () => {
  await jogo.rolarDado();
  const p = await primeiraParada();
  await jogo.resolverParada(p);
  const id = (await jogo.sessaoDe("Lia")).id;
  await b.waitFor(`(()=>{const x=JSON.parse(localStorage.getItem('terra-kids-partidas-v1')||'[]').find(p=>p.crianca_id===${js(lia)});return Boolean(x&&x.estado&&x.estado.sessao.estados[${js(p.id)}]&&x.estado.sessao.estados[${js(p.id)}].feita)})()`, 30000);
  // "outro computador": sem o jogo guardado neste navegador, só com o que foi salvo
  await b.navigate(`${appUrl}?fechou=1`);
  await b.evaluate("localStorage.removeItem('terra-kids-jogo-v1')");
  await b.navigate(`${appUrl}?fechou=2#kids`);
  await planeta.pin();
  await comecarLia("continuar");
  const s = await jogo.sessaoDe("Lia");
  assert.equal(s.id, id);
  assert.equal(s.estados[p.id]?.feita, true, "a parada feita antes de fechar continua feita");
});

test("6. o Professor tira da fila o treino da partida salva: a janela avisa e só deixa Começar nova", async () => {
  const id = (await jogo.sessaoDe("Lia")).id;
  await sair("continuar-depois");
  await planeta.pin();
  await planeta.crianca("Lia");
  await clicar("[data-kids=item-fila][data-treino='Treino Dois'] [data-kids=tirar]");
  await b.waitFor("![...document.querySelectorAll('[data-kids=item-fila]')].some(x=>x.dataset.treino==='Treino Dois')", 30000);
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=partida-mudou]"), 30000);
  assert.match(await b.evaluate("document.querySelector('[data-kids=partida-mudou]').innerText"), /O treino desta partida mudou de lugar na fila/);
  assert.equal(await b.evaluate(existe("[data-kids=continuar-partida]")), false, "não dá para continuar");
  assert.match(await b.evaluate("document.querySelector('[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=proximo]').innerText"), /Treino Três/);
  await clicar("[data-kids=cancelar-quem-joga]");
  await comecarLia("nova");
  assert.equal((await sessoesGravadas()).find((l) => l.id === id)?.resultado, "abandonada");
  assert.equal((await jogo.sessaoDe("Lia")).treino.nome, "Treino Três");
});

// Achados do revisor novo (Fase 7.2), testes escritos ANTES da correção:
test("7. Encerrar que falha no meio: quem já foi gravada como abandonada sai do jogo (não volta a jogar a sessão abandonada)", async () => {
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada());
  const id = (await jogo.sessaoDe("Lia")).id;
  await b.waitFor(`Boolean((JSON.parse(localStorage.getItem('terra-kids-partidas-v1')||'[]').find(p=>p.crianca_id===${js(lia)})||{}).estado)`, 30000);
  // a gravação da partida salva passa a falhar (como a rede caindo no meio do Encerrar)
  await b.evaluate("(()=>{const o=Storage.prototype.setItem;window.__setItemOriginal=o;Storage.prototype.setItem=function(k,v){if(k==='terra-kids-partidas-v1')throw new Error('rede caiu');return o.call(this,k,v)}})()");
  try {
    await clicar("[data-kids=sair]");
    await b.waitFor(existe("[data-kids=janela-sair]"));
    await clicar("[data-kids=encerrar]");
    await b.waitFor(existe("[data-kids=confirmar-encerrar]"));
    await clicar("[data-kids=confirmar-encerrar]");
    await b.waitFor(existe("[data-kids=erro-sair]"), 30000);
    assert.equal((await sessoesGravadas()).find((l) => l.id === id)?.resultado, "abandonada", "o abandono foi gravado antes da falha");
    await b.waitFor("(JSON.parse(localStorage.getItem('terra-kids-jogo-v1')||'null')?.abas||[]).every(s=>s.praticante.nome!=='Lia')", 10000);
  } finally {
    await b.evaluate("Storage.prototype.setItem=window.__setItemOriginal");
  }
  // tentar de novo termina a saída
  await clicar("[data-kids=confirmar-encerrar]");
  await b.waitFor(existe("[data-kids=pin-ricardo]"), 30000);
});

test("8. a partida deste navegador já foi encerrada em outro aparelho: ao reabrir, ela não volta para o jogo", async () => {
  await planeta.pin();
  // (do 7) o "descartar" falhou depois do abandono: a partida salva ficou gravada, mas não volta para a Lia
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=marcar]"), 30000);
  assert.ok((await partidaDaLia())?.estado, "a linha da partida salva continua com o estado (o descartar falhou)");
  assert.equal(await b.evaluate(existe("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=partida-salva]")), false, "a sessão abandonada não volta como partida salva");
  await comecarLia("nova");
  await jogo.rolarDado();
  await jogo.resolverParada(await primeiraParada());
  const s = await jogo.sessaoDe("Lia");
  await b.waitFor(`JSON.parse(localStorage.getItem('terra-kids-jogo-v1')||'null')?.abas?.some(a=>a.id===${js(s.id)}&&a.fase==='jogo')`, 15000);
  // "outro aparelho": escolheu Começar nova para a Lia (a sessão deste navegador virou abandonada e a partida salva foi descartada)
  await b.evaluate(`(()=>{const k='terra-kids-sessoes-v1';const l=JSON.parse(localStorage.getItem(k)||'[]');const base=l.find(r=>r.praticante_id===${js(lia)});if(!base)throw new Error('sem linha da Lia');l.push({...base,id:${js(s.id)},praticante_id:${js(lia)},resultado:'abandonada',fila_item_id:${js(s.filaItemId)}});localStorage.setItem(k,JSON.stringify(l));
    const kp='terra-kids-partidas-v1';const p=JSON.parse(localStorage.getItem(kp)||'[]').map(x=>x.crianca_id===${js(lia)}?{...x,estado:null}:x);localStorage.setItem(kp,JSON.stringify(p));})()`);
  await b.navigate(`${appUrl}?outro=1#kids`);
  await b.waitFor(`${existe("[data-kids=pin-ricardo]")}||${existe("[data-kids=mapa]")}`, 90000);
  assert.ok(await b.evaluate(existe("[data-kids=pin-ricardo]")), "não reabre o jogo com a sessão já encerrada");
  assert.equal((await jogo.jogoGuardado())?.abas.length ?? 0, 0);
  await planeta.pin();
  assert.match(await b.evaluate("document.querySelector('[data-kids=aviso-comecar]')?.innerText||''"), /A partida de Lia já foi encerrada em outro aparelho/);
  await capturar("aviso-outro-aparelho.png");
  assert.equal((await partidaDaLia())?.estado ?? null, null, "a partida salva não volta");
});
