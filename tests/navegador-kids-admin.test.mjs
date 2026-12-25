// Planeta Terrinha: a administração no navegador de verdade, com o Supabase FALSO por HTTP (nada sai para a rede;
// as tabelas kids_* ficam na memória do teste: tests/helpers/kids-postgrest-falso.mjs).
//   1. com o 006: 2 exercícios (repetições e segundos), nome repetido recusado, 2 treinos, crianças com filas, os
//      avisos certos, excluir treino que está numa fila é recusado (diz de quem), exercício usado é aposentado (sai das
//      escolhas e continua no treino), o histórico e a fila riscada, a trava do duplo clique e "Quem vai jogar agora?";
//   2. sem o 006: a faixa amarela, o resto funciona (treino antigo aparece e dá para escolher quem joga).
//   3. a leitura das partidas salvas falha: ▶ Começar desligado até ler de novo (achado 3 do revisor, Fase 7.2).
// Com TERRA_CAPTURAS=<pasta> grava as capturas das 4 abas e da janela "Quem vai jogar agora?".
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
  b = await connectBrowser("terra-kids-admin-");
  await b.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
});
after(async () => { await b?.close(); await stopApp(); });

const js = (v) => JSON.stringify(v);
const existe = (sel) => `document.querySelector(${js(sel)})!==null`;
const clicar = async (sel) => assert.ok(await b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});if(!el||el.disabled)return false;el.click();return true})()`), `clicar ${sel}`);
const digitar = (sel, valor) => b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');d.set.call(el,${js(valor)});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
/** Escolhe a opção do <select> cujo texto começa com `texto`. */
const selecionar = async (sel, texto) => assert.ok(await b.evaluate(`(()=>{const el=document.querySelector(${js(sel)});const o=[...el.options].find(x=>x.textContent.startsWith(${js(texto)}));if(!o)return false;const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');d.set.call(el,o.value);el.dispatchEvent(new Event('change',{bubbles:true}));return true})()`), `opção ${texto} em ${sel}`);
const textoDe = (sel) => b.evaluate(`(document.querySelector(${js(sel)})||{}).innerText||''`);
const textos = (sel) => b.evaluate(`[...document.querySelectorAll(${js(sel)})].map(x=>x.innerText.trim())`);
const gravou = (onde) => b.waitFor(`document.querySelector('[data-kids=gravacao-${onde}]')?.dataset.estado==='salvo'`, 30000);

async function capturar(nome) {
  const pasta = process.env.TERRA_CAPTURAS;
  if (!pasta) return;
  await mkdir(pasta, { recursive: true });
  // o aviso da nuvem dos ADULTOS ("A nuvem ainda está vazia…", porque o Supabase falso não tem documentos) e o botão
  // "Registrar erro" ficam por cima: some com eles só durante a captura
  const esconder = "[...document.body.querySelectorAll('*')].filter(el=>!el.closest('.kj-tela,.kj-ad-modal')&&getComputedStyle(el).position==='fixed')";
  await b.evaluate(`${esconder}.forEach(el=>{el.dataset.capturaEscondido=el.style.visibility||'-';el.style.visibility='hidden'})`);
  const { data } = await b.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await b.evaluate("document.querySelectorAll('[data-captura-escondido]').forEach(el=>{el.style.visibility=el.dataset.capturaEscondido==='-'?'':el.dataset.capturaEscondido;delete el.dataset.capturaEscondido})");
  await writeFile(path.join(pasta, nome), Buffer.from(data, "base64"));
}

async function abrirAdmin() {
  await b.navigate(appUrl);
  // da 2ª vez em diante o navegador lembra do módulo aberto (sessionStorage) e entra direto no Planeta Terrinha
  await b.waitFor(`document.querySelectorAll('.al-card').length===3||${existe("[data-kids=pin-ricardo] input")}`, 90000);
  if (!(await b.evaluate(existe("[data-kids=pin-ricardo] input")))) {
    assert.match(await textoDe("[data-modulo=kids]"), /Planeta Terrinha/, "cartão do menu diz Planeta Terrinha");
    await clicar("[data-modulo=kids] button");
    await b.waitFor(existe("[data-kids=pin-ricardo] input"), 90000);
  }
  assert.equal(await b.evaluate("document.title"), "Planeta Terrinha", "título da aba do navegador");
  for (let i = 0; i < 4; i += 1) {
    await b.evaluate(`(()=>{const el=document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}];const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,'0');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    if (i < 3) await b.waitFor(`document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}].value==='0'`);
  }
  await b.waitFor(`${existe("[data-kids=admin]")}&&document.querySelector('[data-kids=admin]').dataset.com006!==''`, 60000);
}
const aba = async (id) => { await clicar(`[data-aba-admin=${id}]`); await b.waitFor(existe(`[data-kids=aba-${id}]`)); };

async function novoExercicio(nome, medida) {
  await digitar("[data-kids=nome-exercicio]", nome);
  await selecionar("[data-kids=medida-exercicio]", medida);
  await clicar("[data-kids=adicionar-exercicio]");
}
async function novoTreino(nome, itens) {
  await clicar("[data-kids=novo-treino]");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value===''");
  await digitar("[data-kids=nome-treino]", nome);
  // um bloco de 1 série para cada exercício (treino em blocos: relato de 23/12/2026 02:26)
  for (const [n, [exercicio, quantidade]] of itens.entries()) {
    const bl = `[data-kids=bloco][data-bloco="${n + 1}"]`;
    await clicar("[data-kids=novo-bloco]");
    await b.waitFor(existe(bl));
    await selecionar(`${bl} [data-kids=exercicio-para-bloco]`, exercicio);
    await clicar(`${bl} [data-kids=mais-exercicio]`);
    const item = `${bl} [data-kids=item-treino][data-exercicio=${js(exercicio)}] [data-kids=quantidade]`;
    await b.waitFor(existe(item));
    await digitar(item, String(quantidade));
    await b.waitFor(`document.querySelector(${js(item)}).value===${js(String(quantidade))}`);
  }
  await clicar("[data-kids=salvar-treino]");
  await gravou("treino");
  await b.waitFor(existe(`[data-kids=cartao-treino][data-treino=${js(nome)}]`), 30000);
}
async function novaCrianca(nome) {
  await digitar("[data-kids=nome-crianca]", nome);
  await clicar("[data-kids=adicionar-crianca]");
  await b.waitFor(existe(`[data-kids=item-crianca][data-crianca=${js(nome)}][aria-current=true]`), 30000);
}
async function porNaFila(crianca, treino, total) {
  await clicar(`[data-kids=item-crianca][data-crianca=${js(crianca)}]`);
  await b.waitFor(existe(`[data-kids=fila][data-crianca=${js(crianca)}]`));
  await selecionar("[data-kids=treino-para-fila]", treino);
  await clicar("[data-kids=por-na-fila]");
  await b.waitFor(`document.querySelectorAll('[data-kids=item-fila]').length===${total}`, 30000);
}

test("1. com o 006: exercícios, treinos, crianças com filas, avisos, excluir recusado, aposentar, histórico e quem joga", async () => {
  const kids = criarKidsFalso({ com006: true });
  await ligarSupabaseFalso(b, { kids });
  await semearSessao(b);
  await abrirAdmin();
  assert.equal(await b.evaluate("document.querySelector('[data-kids=admin]').dataset.com006"), "sim");
  assert.equal(await b.evaluate(existe("[data-kids=faixa-006]")), false, "com o 006 não há faixa");
  assert.ok(await b.evaluate(existe("[data-kids=comecar-jogo]")), "▶ Começar o jogo sempre à vista");

  // exercícios: um em repetições, outro em segundos; repetido (maiúsculas e espaços) é recusado
  await aba("exercicios");
  await novoExercicio("Agachamento", "repetições");
  await gravou("exercicio");
  await novoExercicio("Prancha", "segundos");
  await b.waitFor(existe("[data-kids=linha-exercicio][data-exercicio=Prancha]"), 30000);
  await novoExercicio("  agachamento ", "repetições");
  await b.waitFor("document.querySelector('[data-kids=gravacao-exercicio]')?.dataset.estado==='erro'", 30000);
  assert.match(await textoDe("[data-kids=gravacao-exercicio]"), /Já existe um exercício chamado/);
  assert.equal(kids.tabelas.kids_exercicios.length, 2, "o repetido não entrou");
  assert.deepEqual(kids.tabelas.kids_exercicios.map((e) => e.medida).sort(), ["repeticoes", "segundos"]);

  // treinos: itens no formato novo (com o id do exercício e a medida); trava do duplo clique no Salvar
  await aba("treinos");
  await novoTreino("Treino A", [["Agachamento", 12], ["Prancha", 30]]);
  const a = kids.tabelas.kids_treinos.find((t) => t.nome === "Treino A");
  assert.deepEqual(a.itens.map((bl) => [bl.tipo, bl.series, bl.modo, ...bl.exercicios.flatMap((i) => [i.nome, i.medida, i.quantidade, typeof i.exercicio_id])]), [["bloco", 1, "voltas", "Agachamento", "repeticoes", 12, "string"], ["bloco", 1, "voltas", "Prancha", "segundos", 30, "string"]]);
  assert.match(await textoDe("[data-kids=cartao-treino][data-treino='Treino A']"), /2 blocos · dado 1 a 4\s+2 exercícios no total/);
  await clicar("[data-kids=novo-treino]");
  await digitar("[data-kids=nome-treino]", "Treino B");
  await clicar("[data-kids=novo-bloco]");
  await b.waitFor(existe("[data-kids=bloco]"));
  await selecionar("[data-kids=exercicio-para-bloco]", "Agachamento");
  await clicar("[data-kids=mais-exercicio]");
  await b.waitFor(existe("[data-kids=item-treino]"));
  const postsAntes = kids.pedidos.filter((p) => p.startsWith("POST kids_treinos")).length;
  // dois cliques na MESMA volta (antes de a tela redesenhar): a trava síncrona deixa passar um só
  await b.evaluate("(()=>{const el=document.querySelector('[data-kids=salvar-treino]');el.click();el.click();})()");
  await gravou("treino");
  await b.waitFor(existe("[data-kids=cartao-treino][data-treino='Treino B']"), 30000);
  assert.equal(kids.pedidos.filter((p) => p.startsWith("POST kids_treinos")).length - postsAntes, 1, "duplo clique gravou uma vez só");
  assert.match(await textoDe("[data-kids=gravacao-treino]"), /Salvo/);

  // crianças e filas
  await aba("criancas");
  await novaCrianca("João");
  await gravou("crianca");
  await porNaFila("João", "Treino A", 1);
  await porNaFila("João", "Treino B", 2);
  assert.match(await textoDe("[data-kids=frase-dado]"), /Na próxima vez o dado mostra 1 a 4 e cai no 2/);
  await novaCrianca("Maria");
  await porNaFila("Maria", "Treino B", 1);
  assert.match(await textoDe("[data-kids=frase-dado]"), /Na próxima vez o dado mostra 1 a 3 e cai no 1/);
  await novaCrianca("Pedro");
  // nome com número (não é só nome ou apelido) é recusado
  await digitar("[data-kids=nome-crianca]", "Pedro 123");
  await clicar("[data-kids=adicionar-crianca]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-crianca]')?.dataset.estado==='erro'");
  assert.equal(kids.tabelas.kids_praticantes.length, 3);
  // subir o 2º da fila do João
  await clicar("[data-kids=item-crianca][data-crianca=João]");
  await b.waitFor("document.querySelectorAll('[data-kids=item-fila]').length===2");
  await clicar("[data-kids=item-fila][data-treino='Treino B'] [data-kids=subir]");
  await b.waitFor("document.querySelector('[data-kids=item-fila]').dataset.treino==='Treino B'", 30000);
  assert.equal(kids.tabelas.kids_filas.find((f) => f.crianca_id === kids.tabelas.kids_praticantes.find((p) => p.nome === "João").id).versao, 3, "cada gravação sobe a versão (1 ao criar, +1 ao pôr o 2º, +1 ao subir)");
  await capturar("admin-criancas.png");

  // Início: avisos na ordem (sem treino primeiro, em vermelho) e os números
  await aba("inicio");
  assert.deepEqual(await textos("[data-kids=texto-aviso]"), ["Pedro está sem treino", "Maria tem apenas mais 1 treino", "João tem apenas mais 2 treinos"]);
  assert.equal(await b.evaluate("document.querySelector('[data-kids=aviso]').dataset.nivel"), "vermelho");
  assert.equal(await textoDe("[data-kids=num-criancas]"), "3");
  assert.equal(await textoDe("[data-kids=num-treinos]"), "2");
  assert.equal(await textoDe("[data-kids=num-exercicios]"), "2");
  assert.equal(await textoDe("[data-kids=num-sem-treino]"), "1");
  assert.equal(await textoDe("[data-kids=contagem-avisos]"), "3");
  await capturar("admin-inicio.png");
  // "Montar fila" abre a criança na aba Crianças
  await clicar("[data-kids=montar-fila]");
  await b.waitFor(existe("[data-kids=fila][data-crianca=Pedro]"));

  // excluir (arquivar) treino que está numa fila: recusado, dizendo de quem
  await aba("treinos");
  await clicar("[data-kids=cartao-treino][data-treino='Treino B']");
  await b.waitFor("document.querySelector('[data-kids=nome-treino]').value==='Treino B'");
  assert.match(await textoDe("[data-kids=usado-em]"), /Está na fila de: João, Maria/);
  await clicar("[data-kids=excluir-treino]");
  // as duas confirmações (relato de 23/12/2026 02:27); a recusa vem depois delas, como antes
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='1']"));
  await clicar("[data-kids=confirmar-sim]");
  await b.waitFor(existe("[data-kids=confirmar-duas][data-passo='2']"));
  await clicar("[data-kids=confirmar-sim-final]");
  await b.waitFor("document.querySelector('[data-kids=gravacao-excluir-treino]')?.dataset.estado==='erro'", 30000);
  assert.match(await textoDe("[data-kids=gravacao-excluir-treino]"), /Não dá para excluir: está na fila de João, Maria/);
  assert.equal(kids.tabelas.kids_treinos.find((t) => t.nome === "Treino B").arquivado, false);
  await capturar("admin-treinos.png");

  // aposentar exercício usado: sai das escolhas, continua no treino antigo
  await aba("exercicios");
  assert.match(await textoDe("[data-kids=linha-exercicio][data-exercicio=Agachamento]"), /em 2 treinos/);
  await clicar("[data-kids=linha-exercicio][data-exercicio=Agachamento] [data-kids=aposentar]");
  await b.waitFor(existe("[data-kids=linha-exercicio][data-exercicio=Agachamento][data-aposentado=sim]"), 30000);
  assert.equal(kids.tabelas.kids_exercicios.find((e) => e.nome === "Agachamento").aposentado, true);
  assert.equal(kids.tabelas.kids_exercicios.length, 2, "ninguém apaga exercício");
  await capturar("admin-exercicios.png");
  await aba("treinos");
  await clicar("[data-kids=cartao-treino][data-treino='Treino A']");
  await b.waitFor(existe("[data-kids=item-treino][data-exercicio=Agachamento]"), 30000);
  assert.deepEqual(await b.evaluate("[...document.querySelector('[data-kids=exercicio-para-bloco]').options].map(o=>o.textContent)"), ["Escolha um exercício…", "Prancha (segundos)"], "aposentado saiu das escolhas (a 1ª opção é a vazia, «Circo dos 5 ajustes», item 3)");

  // histórico: uma sessão concluída do 1º item da fila do João e uma abandonada do 2º (gravadas como o jogo grava)
  const joao = kids.tabelas.kids_praticantes.find((p) => p.nome === "João");
  const filaJoao = kids.tabelas.kids_filas.find((f) => f.crianca_id === joao.id);
  const [primeiro, segundo] = filaJoao.itens;
  const linha = (id, item, resultado, fim, nome) => ({ id, praticante_id: joao.id, treino_id: item.treino_id, resultado, fila_item_id: item.id, missao: { treino: { nome }, personagem: "unicornio-azul" }, inicio: fim, fim, tempo_total_s: 1300, tempo_ativo_s: 1080, baus_abertos: 1, monstros_derrotados: 1, monstros_total: 1, figurinha: true, eventos: [] });
  kids.tabelas.kids_sessoes.push(linha("00000000-0000-4000-8000-0000000000a1", primeiro, "concluida", "2026-12-21T17:40:00.000Z", "Treino B"));
  kids.tabelas.kids_sessoes.push(linha("00000000-0000-4000-8000-0000000000a2", segundo, "abandonada", "2026-12-22T10:05:00.000Z", "Treino A"));
  await abrirAdmin();
  await aba("criancas");
  await clicar("[data-kids=item-crianca][data-crianca=João]");
  await b.waitFor("document.querySelectorAll('[data-kids=linha-historico]').length===2", 30000);
  assert.deepEqual(await b.evaluate("[...document.querySelectorAll('[data-kids=item-fila]')].map(x=>[x.dataset.treino,x.dataset.estado])"), [["Treino B", "feito"], ["Treino A", "vez"]], "concluído riscado no alto; o abandonado volta como a vez");
  assert.equal(await b.evaluate("document.querySelectorAll('[data-kids=item-fila][data-estado=feito] [data-kids=subir]').length"), 0, "concluído não se move");
  const hist = await textos("[data-kids=linha-historico]");
  assert.match(hist[0], /Treino A\s+18 min\s+Abandonado, volta na próxima/);
  assert.match(hist[1], /Treino B\s+18 min\s+Concluído/);

  // "Quem vai jogar agora?": Pedro (sem treino) apagado e sem marcar; cada um mostra o próximo treino
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(`${existe("[data-kids=quem-joga]")}&&${existe("[data-kids=escolha-crianca]")}`, 30000);
  assert.equal(await b.evaluate("document.querySelector('[data-kids=escolha-crianca][data-crianca=Pedro]').dataset.pode"), "nao");
  assert.equal(await b.evaluate("document.querySelector('[data-kids=escolha-crianca][data-crianca=Pedro] input').disabled"), true);
  assert.match(await textoDe("[data-kids=escolha-crianca][data-crianca=João] [data-kids=proximo]"), /Treino A · 2 blocos/);
  assert.match(await textoDe("[data-kids=escolha-crianca][data-crianca=Maria] [data-kids=proximo]"), /Treino B · 1 bloco/);
  await clicar("[data-kids=escolha-crianca][data-crianca=João] input");
  await clicar("[data-kids=escolha-crianca][data-crianca=Maria] input");
  await b.waitFor("document.querySelectorAll('[data-kids=quem-joga] input[type=checkbox]:checked').length===2");
  await capturar("admin-quem-joga.png");
  await clicar("[data-kids=cancelar-quem-joga]");
  await b.waitFor(`!(${existe("[data-kids=quem-joga]")})`);
  assert.equal(kids.pedidos.filter((p) => p.startsWith("DELETE")).length, 0, "a administração nunca apaga linha");
});

test("2. sem o 006: a faixa avisa, o novo fica desligado e o resto funciona (treino antigo, escolher quem joga)", async () => {
  const kids = criarKidsFalso({
    com006: false,
    linhas: {
      kids_praticantes: [{ id: "00000000-0000-4000-8000-0000000000c1", nome: "Lia", personagem: "unicornio", temporada: 1 }],
      kids_treinos: [{ id: "00000000-0000-4000-8000-0000000000d1", nome: "Treino antigo", nevoa: 15, itens: [{ tipo: "Força", exercicio: "Agachamento", repeticoes: 10 }, { tipo: "Agilidade", exercicio: "Polichinelo", repeticoes: 15 }] }],
    },
  });
  await ligarSupabaseFalso(b, { kids });
  await abrirAdmin();
  assert.equal(await b.evaluate("document.querySelector('[data-kids=admin]').dataset.com006"), "nao");
  assert.equal(await textoDe("[data-kids=faixa-006]"), "Falta aplicar a atualização 006 do banco. Avise o Claude do projeto.");
  assert.equal(await b.evaluate("document.querySelectorAll('[role=alert]').length"), 1, "só a faixa: nada quebrou");
  assert.equal(await b.evaluate("document.querySelector('[data-kids=cartao-crianca][data-crianca=Lia]')!==null"), true, "a criança aparece");
  await capturar("admin-sem-006.png");
  await aba("treinos");
  assert.match(await textoDe("[data-kids=cartao-treino][data-treino='Treino antigo']"), /2 blocos · dado 1 a 4\s+2 exercícios no total/);
  assert.equal(await b.evaluate(existe("[data-kids=editor-treino]")), false, "editar treino desligado sem o 006");
  assert.equal(await b.evaluate("document.querySelector('[data-kids=novo-treino]').disabled"), true);
  await aba("exercicios");
  assert.match(await textoDe("[data-kids=aba-exercicios]"), /depois da atualização 006/);
  await aba("criancas");
  assert.match(await textoDe("[data-kids=fila]"), /depois da atualização 006/);
  // dá para cadastrar criança (a tabela já existe)
  await novaCrianca("Teo");
  assert.equal(kids.tabelas.kids_praticantes.length, 2);
  // quem joga: escolhe o treino de cada criança numa lista
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=treino-sem-fila]"), 30000);
  assert.equal(await b.evaluate("document.querySelector('[data-kids=escolha-crianca][data-crianca=Lia]').dataset.pode"), "sim");
  assert.ok(!kids.pedidos.some((p) => /^(POST|PATCH) kids_(exercicios|filas|partidas_salvas)/.test(p)), "não tentou gravar nas tabelas do 006");
});

test("3. a leitura das partidas salvas falha (achado 3 do revisor): ▶ Começar fica desligado e 'Tentar de novo' lê outra vez", async () => {
  const lia = "00000000-0000-4000-8000-0000000000c1";
  const treino = "00000000-0000-4000-8000-0000000000d2";
  const kids = criarKidsFalso({
    com006: true,
    linhas: {
      kids_praticantes: [{ id: lia, nome: "Lia", personagem: "unicornio", temporada: 1 }],
      kids_exercicios: [{ id: "00000000-0000-4000-8000-0000000000e1", nome: "Agachamento", medida: "repeticoes", aposentado: false }],
      kids_treinos: [{ id: treino, nome: "Treino Um", nevoa: 15, arquivado: false, itens: [{ exercicio_id: "00000000-0000-4000-8000-0000000000e1", nome: "Agachamento", medida: "repeticoes", quantidade: 10 }] }],
      kids_filas: [{ crianca_id: lia, itens: [{ id: "00000000-0000-4000-8000-0000000000f1", treino_id: treino }], versao: 1 }],
    },
  });
  await ligarSupabaseFalso(b, { kids });
  await abrirAdmin();
  assert.equal(await b.evaluate("document.querySelector('[data-kids=admin]').dataset.com006"), "sim");
  kids.falhar.add("GET kids_partidas_salvas");
  await clicar("[data-kids=comecar-jogo]");
  await b.waitFor(existe("[data-kids=falhou-ler-partidas]"), 30000);
  assert.match(await textoDe("[data-kids=falhou-ler-partidas]"), /Não consegui ler as partidas salvas/);
  assert.equal(await b.evaluate("document.querySelector('[data-kids=comecar]').disabled"), true, "sem saber das partidas salvas, não começa (começar gravaria por cima)");
  assert.equal(await b.evaluate(existe("[data-kids=escolha-crianca]")), false);
  kids.falhar.clear();
  await clicar("[data-kids=ler-partidas-de-novo]");
  await b.waitFor(existe("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=marcar]"), 30000);
  assert.equal(await b.evaluate("document.querySelector('[data-kids=comecar]').disabled"), false);
  assert.match(await textoDe("[data-kids=escolha-crianca][data-crianca=Lia] [data-kids=proximo]"), /Treino Um/);
});
