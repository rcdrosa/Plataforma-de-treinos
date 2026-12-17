// Teclado dos campos de PIN (src/compartilhado/ui/PinFields.tsx) no navegador de verdade: teclas reais
// (Input.dispatchKeyEvent), colar de verdade e foco medido com document.activeElement.
// Cobre o PIN do perfil (aluno) e o PIN do Mestre na mesma tela.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { connectBrowser, delay, startViteApp } from "./helpers/browser.mjs";
import { TENTATIVAS_PIN_KEY, chavePerfilPin } from "../src/funcionalidades/alunos/conferencia-pin.mjs";
import { guildMasterProfile } from "../src/funcionalidades/alunos/perfis-selecao.mjs";

let appUrl = process.env.TERRA_E2E_URL;
let stopApp = async () => {};
before(async () => { if (!appUrl) { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; } });
after(async () => { await stopApp(); });

const RODADA = `${process.pid.toString(36)}${Date.now().toString(36)}`;
const PERFIL = { id: `pin-teclado-${RODADA}`, name: `Pin Teclado ${RODADA}`, role: "practitioner", className: "Forjador", classId: "forjador", level: 1, xpBalance: 0, xpTotal: 0, initials: "PT", color: "ember", pin: "0000", birthDate: "1990-01-01", active: true, quarantined: false, avatarGender: "female", isTestData: false };
const js = JSON.stringify;
const semente = `(()=>{if(sessionStorage.getItem('__semeado'))return;sessionStorage.setItem('__semeado','1');localStorage.clear();localStorage.setItem('terra-alunos',${js(js([PERFIL]))});for(const key of ['terra-demo-atividades-v44','terra-pin-padrao-v1','terra-demo-ciclos-v44','terra-demo-alunos-v44'])localStorage.setItem(key,'1');})()`;

const TECLAS = { ArrowLeft: 37, ArrowRight: 39, Backspace: 8, Enter: 13 };
async function tecla(b, key) {
  const base = { key, code: key, windowsVirtualKeyCode: TECLAS[key] };
  await b.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...base });
  await b.send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  await delay(90); // o foco muda no próximo quadro de animação
}
async function digitar(b, texto) {
  for (const caractere of texto) {
    await b.send("Input.dispatchKeyEvent", { type: "keyDown", key: caractere, text: caractere, unmodifiedText: caractere });
    await b.send("Input.dispatchKeyEvent", { type: "keyUp", key: caractere });
    await delay(90);
  }
}
const campos = grupo => `document.querySelectorAll('.pin-fields')[${grupo}].querySelectorAll('input')`;
const foco = (b, grupo) => b.evaluate(`[...${campos(grupo)}].indexOf(document.activeElement)`);
const valores = (b, grupo) => b.evaluate(`[...${campos(grupo)}].map(x=>x.value).join('')`);
const focar = (b, grupo, indice) => b.evaluate(`${campos(grupo)}[${indice}].focus()`);
async function colar(b, grupo, texto, vezes = 1) {
  await b.evaluate(`(()=>{const alvo=${campos(grupo)}[0];alvo.focus();for(let i=0;i<${vezes};i++){const dt=new DataTransfer();dt.setData('text',${js(texto)});alvo.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))}})()`);
  await delay(120);
}
const temPerfilAberto = b => b.evaluate("document.querySelector('.profile-tabs')!==null");
const erroPerfil = b => b.evaluate("document.querySelector('.pin-error')!==null");
// Segundo lote (F8): a contagem do PIN do professor administrador é a de conferencia-pin.mjs (localStorage, por perfil);
// a chave antiga de sessionStorage do acesso assistido deixou de ser gravada no lote anterior (C3) e foi apagada.
const ERROS_DO_MESTRE = `((JSON.parse(localStorage.getItem(${js(TENTATIVAS_PIN_KEY)})||'{}')[${js(chavePerfilPin(guildMasterProfile))}]||{}).erros||0)`;
const falhasDoMestre = b => b.evaluate(ERROS_DO_MESTRE);

async function abrirTela() {
  const b = await connectBrowser("terra-pin-");
  await b.send("Page.addScriptToEvaluateOnNewDocument", { source: semente });
  const url = new URL(`aluno/${PERFIL.id}`, appUrl).href;
  let erro;
  for (let tentativa = 0; tentativa < 3; tentativa += 1) {
    try {
      await b.navigate(url);
      await b.waitFor("document.querySelectorAll('.pin-fields').length===2", 120000);
      return b;
    } catch (error) { erro = error; }
  }
  await b.close();
  throw erro;
}

test("PIN do perfil: foco inicial, setas, apagar, Enter incompleto, letras, colar e erro", { timeout: 300000 }, async () => {
  const b = await abrirTela();
  try {
    await delay(300);
    assert.equal(await foco(b, 0), 0, "o primeiro campo do PIN do perfil abre com o foco");

    await digitar(b, "a");
    assert.equal(await valores(b, 0), "", "letra é ignorada");
    assert.equal(await foco(b, 0), 0, "letra não move o foco");
    assert.equal(await erroPerfil(b), false);

    await digitar(b, "1");
    assert.equal(await valores(b, 0), "1");
    assert.equal(await foco(b, 0), 1, "digitar avança o foco");

    await tecla(b, "ArrowLeft");
    assert.equal(await foco(b, 0), 0, "seta para a esquerda");
    await tecla(b, "ArrowLeft");
    assert.equal(await foco(b, 0), 0, "seta para a esquerda no primeiro campo fica no primeiro");
    for (let i = 0; i < 5; i += 1) await tecla(b, "ArrowRight");
    assert.equal(await foco(b, 0), 3, "seta para a direita para no quarto campo");

    await focar(b, 0, 1);
    await digitar(b, "23");
    assert.equal(await valores(b, 0), "123");
    assert.equal(await foco(b, 0), 3);
    await tecla(b, "Backspace");
    assert.equal(await valores(b, 0), "12", "Backspace num campo vazio apaga o anterior");
    assert.equal(await foco(b, 0), 2, "e o foco vai para ele");
    await focar(b, 0, 0);
    await tecla(b, "Backspace");
    assert.equal(await valores(b, 0), "2", "Backspace num campo cheio apaga o próprio campo");
    assert.equal(await foco(b, 0), 0);

    await focar(b, 0, 1);
    await focar(b, 0, 0); // entrar no campo seleciona o conteúdo, como um clique de verdade
    await digitar(b, "1");
    assert.equal(await valores(b, 0), "1", "digitar sobre o campo cheio troca aquele dígito");
    await digitar(b, "2");
    assert.equal(await valores(b, 0), "12");
    await tecla(b, "Enter");
    await delay(500);
    assert.equal(await erroPerfil(b), false, "Enter com PIN incompleto não envia");
    assert.equal(await temPerfilAberto(b), false);

    await focar(b, 0, 2);
    await digitar(b, "99");
    await b.waitFor("document.querySelector('.pin-error')!==null", 10000);
    assert.equal(await valores(b, 0), "", "PIN errado limpa os campos");
    await delay(150);
    assert.equal(await foco(b, 0), 0, "depois do erro o foco volta ao primeiro campo");
    assert.equal(await temPerfilAberto(b), false);

    for (const invalido of ["12", "abcd", "12 34", "12345", "12.4", ""]) {
      await colar(b, 0, invalido);
      assert.equal(await valores(b, 0), "", `colar "${invalido}" é ignorado`);
      assert.equal(await temPerfilAberto(b), false);
    }
    await colar(b, 0, "0000");
    await b.waitFor("document.querySelector('.profile-tabs')!==null", 10000);
  } finally { await b.close(); }
});

test("PIN do Mestre: teclado, colar e um único envio por tentativa", { timeout: 300000 }, async () => {
  const b = await abrirTela();
  try {
    await delay(300);
    assert.equal(await falhasDoMestre(b), 0);
    await focar(b, 1, 0);
    await digitar(b, "b");
    assert.equal(await valores(b, 1), "", "letra é ignorada no PIN do Mestre");
    await digitar(b, "12");
    assert.equal(await valores(b, 1), "12");
    assert.equal(await foco(b, 1), 2);
    await tecla(b, "ArrowLeft");
    assert.equal(await foco(b, 1), 1);
    await tecla(b, "Backspace");
    assert.equal(await valores(b, 1), "1", "Backspace apaga o dígito do campo");
    await tecla(b, "Enter");
    await delay(500);
    assert.equal(await falhasDoMestre(b), 0, "Enter com PIN incompleto não envia");

    await focar(b, 1, 1);
    await digitar(b, "222");
    await b.waitFor(`${ERROS_DO_MESTRE}===1`, 10000);
    await delay(300);
    assert.equal(await valores(b, 1), "", "tentativa errada limpa os campos");
    assert.equal(await foco(b, 1), 0, "depois do erro o foco volta ao primeiro campo do Mestre");
    assert.match(await b.evaluate("document.querySelector('#assisted-master-message')?.textContent||document.body.innerText"), /Não foi possível autorizar o acesso/);

    for (const invalido of ["12", "abcd", "123456"]) {
      await colar(b, 1, invalido);
      assert.equal(await valores(b, 1), "", `colar "${invalido}" é ignorado`);
    }
    assert.equal(await falhasDoMestre(b), 1, "colar inválido não conta como tentativa");

    await colar(b, 1, "7777", 2); // dois colares no mesmo instante
    await b.waitFor(`${ERROS_DO_MESTRE}>=2`, 10000);
    await delay(800);
    assert.equal(await falhasDoMestre(b), 2, "colar duas vezes no mesmo instante conta uma tentativa só");

    await colar(b, 1, "0000");
    await b.waitFor("document.querySelector('.profile-tabs')!==null", 10000);
    assert.equal(await b.evaluate("document.querySelector('.assisted-master-banner')!==null"), true, "PIN do Mestre certo abre o modo assistido");
  } finally { await b.close(); }
});
