// Item 1.3 (M-20261231-01, decisão D1): a tela «Alterações guardadas neste computador», em Segurança dos dados (só o
// administrador). Um item guardado (a mesma parte mudada aqui e em outro computador) aparece com documento, aluno,
// hora e resumo legível; a barra do topo avisa; «Descartar» pede duas confirmações (a 2ª com o nome digitado);
// «Usar esta versão» pede as mesmas duas e aplica a versão guardada aqui e na nuvem; a tela some quando não sobra nada.
// Nuvem falsa COM ESTADO como servidor local (dados de demonstração). O item é posto na fila guardada deste navegador
// como o motor o grava (chave, unidade, valor e base da unidade); o resto é pela tela. Espera CONDIÇÕES.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";

const { iniciarNuvemFalsa } = await import("./helpers/nuvem-falsa-servidor.mjs");
const nuvem = await iniciarNuvemFalsa({ docs: { "terra-alunos": [] } });
process.env.NEXT_PUBLIC_SUPABASE_URL = nuvem.url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");

const CAPTURAS = process.env.TERRA_CAPTURAS; // pasta para as capturas (docs/capturas-sync)
let appUrl, pararApp = async () => {}, navegador;
before(async () => { const app = await startViteApp(); appUrl = app.url; pararApp = app.stop; });
after(async () => { await navegador?.fechar().catch(() => {}); await pararApp(); await nuvem.parar(); });
const url = (caminho) => new URL(caminho.replace(/^\//, ""), appUrl).href;
const AVISO = "Há alterações guardadas neste computador. Veja em Segurança dos dados.";
const faixa = "[...document.querySelectorAll('.restoration-gate-message')].map(e=>e.textContent).join('|')";
const painel = "document.querySelector('[aria-labelledby=alteracoes-guardadas-title]')";

async function capturar(a, nome) {
  if (!CAPTURAS) return;
  const { data } = await a.send("Page.captureScreenshot", { format: "png" });
  await mkdir(CAPTURAS, { recursive: true });
  await writeFile(`${CAPTURAS}/${nome}`, Buffer.from(data, "base64"));
}

test("«Alterações guardadas»: aparece com aluno e resumo, avisa na barra, «Descartar» e «Usar esta versão» pedem 2 confirmações cada um", { timeout: 300_000 }, async () => {
  navegador = await abrirNavegador({ rotulo: "guardadas", scriptSessao: nuvem.scriptSessao, gravacoes: false });
  const a = navegador.abaInicial;
  await a.ir(url("entrar/administrador"));
  await a.pin("0000");
  await a.esperar("document.querySelector('#troca-pin-admin-novo')!==null", 60000);
  await a.preencher("#troca-pin-admin-novo", "4826");
  await a.preencher("#troca-pin-admin-confirmacao", "4826");
  await a.clicarBotao("Salvar PIN");
  await a.esperar("document.querySelector('.admin-tabs')!==null", 120000);

  // um aluno pela tela; espera chegar à nuvem
  await a.ir(url("treinador/alunos?perfil=administrador"));
  await a.clicarBotao("+ Novo aluno");
  await a.esperar("document.querySelector('#practitioner-form-title')!==null");
  await a.preencher("document.querySelector('.practitioner-form label input')", "Joy Demonstração");
  await a.preencher("[...document.querySelectorAll('.practitioner-form label')].find(l=>l.textContent.trim().startsWith('PIN'))?.querySelector('input')", "2468");
  await a.clicarBotao("Salvar aluno");
  await a.esperar("(JSON.parse(localStorage.getItem('terra-alunos')||'[]')).some(x=>x.name==='Joy Demonstração')", 30000);
  const aluno = (await a.lido("terra-alunos")).find((x) => x.name === "Joy Demonstração");
  await a.esperar(`(()=>{const f=JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}');return !(f.pending||[]).length})()`, 60000);
  assert.ok((nuvem.documento("terra-alunos")?.value || []).some((x) => x.id === aluno.id), "o aluno chegou à nuvem");

  // a parte deste aluno foi mudada aqui (apelido) e no outro computador: o motor guardou a versão daqui na fila
  const guardado = { ...aluno, nickname: "Joyzinha" };
  const entrada = { key: "terra-alunos", id: aluno.id, localValue: JSON.stringify(guardado), temBase: true, baseUnidade: JSON.stringify(aluno), baseVersion: 1, remoteVersion: 2, at: "2027-01-01T08:30:00.000Z" };
  await a.ev(`(()=>{const f=JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{"v":1,"pending":[],"conflicts":[]}');f.conflicts=[...(f.conflicts||[]),${JSON.stringify(entrada)}];localStorage.setItem('terra-nuvem-fila-v1',JSON.stringify(f));return true})()`);

  // a barra do topo avisa (na próxima leitura da nuvem: ao voltar para a janela)
  await a.ev("window.dispatchEvent(new Event('focus'))");
  await a.esperar(`${faixa}.includes(${JSON.stringify(AVISO)})`, 30000);

  // Segurança dos dados: a tela mostra documento, aluno, hora e um resumo legível (sem PIN)
  await a.ir(url("treinador/seguranca-dados?perfil=administrador"));
  await a.esperar(`${painel}!==null`, 60000);
  const cartao = await a.ev(`${painel}.innerText`);
  assert.match(cartao, /Alterações guardadas neste computador/);
  assert.match(cartao, /Cadastro do aluno · Joy Demonstração/);
  assert.match(cartao, /Guardado em 01\/01\/2027/);
  assert.match(cartao, /Apelido: Joyzinha/);
  // E1: a versão que vale agora, ao lado da guardada (embaixo no celular), com o mesmo resumo e sem PIN
  assert.match(cartao, /Versão que vale agora: Nome: Joy Demonstração · Nível: 1 · XP total: 0/);
  assert.doesNotMatch(cartao, /2468/, "o PIN não aparece no resumo");
  await a.ev(`${painel}.scrollIntoView({block:'start'});true`);
  await capturar(a, "alteracoes-guardadas-1-lista.png");
  const lados = `(()=>{const [g,n]=[...${painel}.querySelectorAll('.data-security-card p')].filter(p=>p.textContent.startsWith('Versão')).map(p=>p.getBoundingClientRect());return n.left>=g.right?'ao lado':n.top>=g.bottom?'embaixo':'por cima'})()`;
  for (const [nome, width, height, onde] of [["1366", 1366, 768, "ao lado"], ["celular", 390, 844, "embaixo"]]) {
    await a.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await a.ev(`${painel}.scrollIntoView({block:'start'});true`);
    assert.equal(await a.ev(lados), onde, `${nome}: a versão atual fica ${onde}`);
    await capturar(a, `e1-duas-versoes-${nome}.png`);
  }
  await a.send("Emulation.clearDeviceMetricsOverride");

  // «Descartar»: 1ª confirmação; 2ª pede o nome digitado; nome errado deixa o botão desligado; Cancelar não apaga
  await a.clicar(`[...${painel}.querySelectorAll('button')].find(x=>x.textContent.trim()==='Descartar')`, "Descartar");
  await a.esperar(`${painel}.innerText.includes('Sim, quero descartar')`);
  await capturar(a, "alteracoes-guardadas-2-descartar-1.png");
  await a.clicar(`[...${painel}.querySelectorAll('button')].find(x=>x.textContent.trim()==='Sim, quero descartar')`, "Sim, quero descartar");
  await a.esperar(`${painel}.querySelector('input.data-security-restoration-input')!==null`);
  const confirmar = `[...${painel}.querySelectorAll('button')].find(x=>x.textContent.trim()==='Confirmar descarte')`;
  assert.equal(await a.ev(`${confirmar}.disabled`), true, "sem o nome, não descarta");
  await a.preencher(`${painel}.querySelector('input.data-security-restoration-input')`, "outro nome");
  assert.equal(await a.ev(`${confirmar}.disabled`), true, "nome errado, não descarta");
  await capturar(a, "alteracoes-guardadas-3-descartar-2.png");
  await a.clicar(`[...${painel}.querySelectorAll('button')].find(x=>x.textContent.trim()==='Cancelar')`, "Cancelar");
  assert.equal(await a.ev("(JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')).conflicts||[]).length"), 1, "cancelar não apaga");

  // E3 (M-20270101-01): «Usar esta versão» também pede DUAS confirmações, a 2ª com o nome digitado. Uma só, ou cancelar
  // no meio, não muda nada: nem o cadastro daqui, nem a fila, nem a nuvem
  const botaoPainel = (rotulo) => `[...${painel}.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(rotulo)})`;
  const nadaMudou = async (quando) => {
    assert.equal((await a.lido("terra-alunos")).find((x) => x.id === aluno.id).nickname ?? "", aluno.nickname ?? "", `${quando}: o cadastro daqui não mudou`);
    assert.equal((await a.lido("terra-nuvem-fila-v1")).conflicts.length, 1, `${quando}: o item continua guardado`);
    assert.notEqual((nuvem.documento("terra-alunos")?.value || []).find((x) => x.id === aluno.id)?.nickname, "Joyzinha", `${quando}: a nuvem não mudou`);
  };
  await a.clicar(botaoPainel("Usar esta versão"), "Usar esta versão");
  await a.esperar(`${painel}.querySelector('.data-security-locked-note')!==null`);
  const primeira = await a.ev(`${painel}.querySelector('.data-security-locked-note').innerText`);
  await capturar(a, "e3-1-usar-primeira-confirmacao.png");
  await a.clicar(`${painel}.querySelector('.data-security-locked-note button')`, "1ª confirmação");
  await a.esperar(`${painel}===null||${painel}.querySelector('input.data-security-restoration-input')!==null`);
  await nadaMudou("com uma confirmação só");
  assert.match(primeira, /substitui .*Cadastro do aluno de Joy Demonstração.* também o que o outro computador gravou/, "a 1ª confirmação diz o que é trocado");
  const aplicar = botaoPainel("Confirmar uso desta versão");
  assert.equal(await a.ev(`${aplicar}.disabled`), true, "sem o nome digitado, não aplica");
  await a.preencher(`${painel}.querySelector('input.data-security-restoration-input')`, "outro nome");
  assert.equal(await a.ev(`${aplicar}.disabled`), true, "nome errado, não aplica");
  await capturar(a, "e3-2-usar-segunda-confirmacao.png");
  await a.clicar(botaoPainel("Cancelar"), "Cancelar na 2ª confirmação");
  await nadaMudou("cancelando no meio");

  // as duas confirmações: o apelido guardado vale aqui e na nuvem; a tela some
  await a.clicar(botaoPainel("Usar esta versão"), "Usar esta versão");
  await a.clicarBotao("Sim, quero usar esta versão", painel);
  await a.esperar(`${painel}.querySelector('input.data-security-restoration-input')!==null`);
  await a.preencher(`${painel}.querySelector('input.data-security-restoration-input')`, "terra-alunos");
  await a.clicarBotao("Confirmar uso desta versão", painel);
  await a.esperar(`${painel}===null`, 30000);
  assert.equal((await a.lido("terra-alunos")).find((x) => x.id === aluno.id).nickname, "Joyzinha");
  await a.esperar(`(()=>{const f=JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{}');return !(f.pending||[]).length&&!(f.conflicts||[]).length})()`, 60000);
  assert.equal((nuvem.documento("terra-alunos")?.value || []).find((x) => x.id === aluno.id)?.nickname, "Joyzinha", "a versão guardada chegou à nuvem");
});
