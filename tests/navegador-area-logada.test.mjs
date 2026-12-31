// Área logada no navegador de verdade (Supabase simulado por HTTP): sem login nada aparece; com login, 3 cartões;
// Treinos abre a escolha de perfil; "← Menu" volta ao menu sem PIN (D1); endereço de dentro do app entra direto.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://teste-terra.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { connectBrowser, delay, startViteApp } = await import("./helpers/browser.mjs");
const { ligarSupabaseFalso, semearSessao } = await import("./helpers/supabase-falso-http.mjs");
const { criarKidsFalso } = await import("./helpers/kids-postgrest-falso.mjs");

let appUrl = process.env.TERRA_E2E_URL;
let stopApp = async () => {};
let b;
before(async () => { if (!appUrl) { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; } b = await connectBrowser(); });
after(async () => { await b?.close(); await stopApp(); });

const clicarTexto = (seletor, texto) => b.evaluate(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(seletor)})].find(x=>x.textContent.trim()===${JSON.stringify(texto)});if(!el)return false;el.click();return true})()`);

test("sem login: só o formulário de entrada, nenhum cartão nem módulo", async () => {
  await ligarSupabaseFalso(b, { docs: [], history: [] });
  await b.navigate(appUrl);
  await b.waitFor("document.querySelector('form[aria-label=\"Login da equipe\"]')!==null", 60000);
  assert.equal(await b.evaluate("document.querySelectorAll('.al-card,.al-pagina,.select-screen').length"), 0);
  const texto = await b.evaluate("document.body.innerText");
  assert.doesNotMatch(texto, /Educacional|Kids|Abrir Treinos/);
});

test("com login: 3 cartões; Treinos abre; ← Menu volta ao menu SEM PIN (D1); Educacional tem Menu", async () => {
  await semearSessao(b);
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 90000);
  assert.equal(await b.evaluate("document.querySelector('.select-screen')"), null, "o menu vem antes da escolha de perfil");
  assert.equal(await b.evaluate("document.querySelector('[data-modulo=kids] button').disabled"), false, "Kids abre o jogo");
  assert.match(await b.evaluate("document.querySelector('[data-modulo=kids]').innerText"), /Planeta Terrinha/);
  assert.ok(await clicarTexto(".al-card button", "Abrir Treinos"));
  await b.waitFor("document.querySelector('.select-screen')!==null", 60000);
  assert.ok(await clicarTexto("[data-menu-botao]", "← Menu"));
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
  assert.equal(await b.evaluate("document.querySelector('.al-pin-campo')"), null, "nenhum PIN para voltar ao menu");
  assert.ok(await clicarTexto(".al-card button", "Abrir Educacional"));
  await b.waitFor("document.querySelectorAll('.al-tema').length===3");
  assert.ok(await clicarTexto("[data-menu-botao]", "← Menu"));
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
});

test("C1: «Sair da conta» no menu dos módulos: sai do login da equipe neste computador e volta o login; os dados do navegador ficam", async () => {
  await semearSessao(b);
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 90000);
  await b.evaluate("localStorage.setItem('terra-marca-c1','fica')");
  if (process.env.TERRA_CAPTURAS) {
    const { mkdir, writeFile } = await import("node:fs/promises");
    await mkdir(process.env.TERRA_CAPTURAS, { recursive: true });
    const { data } = await b.send("Page.captureScreenshot", { format: "png" });
    await writeFile(`${process.env.TERRA_CAPTURAS}/c1-menu-sair-da-conta.png`, Buffer.from(data, "base64"));
  }
  const antes = b.__supabaseFalso ? b.__supabaseFalso.estado.requisicoes.length : 0;
  assert.ok(await clicarTexto("[data-sair-conta]", "Sair da conta"));
  await b.waitFor("document.querySelector('form[aria-label=\"Login da equipe\"]')!==null", 60000);
  assert.equal(await b.evaluate("document.querySelectorAll('.al-card').length"), 0, "sem login, sem os cartões");
  assert.equal(await b.evaluate("Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k))"), false, "a sessão saiu deste navegador");
  assert.equal(await b.evaluate("localStorage.getItem('terra-marca-c1')"), "fica", "os dados do navegador continuam");
  if (b.__supabaseFalso) {
    const pedidos = b.__supabaseFalso.estado.requisicoes.slice(antes).filter((r) => r.includes("/auth/v1/logout"));
    assert.ok(pedidos.length >= 1 && pedidos.every((r) => /scope=local/.test(r)), `logout só deste computador: ${pedidos}`);
  }
  // o próximo teste entra de novo (semearSessao só semeia numa aba sem a marca)
  await b.evaluate("sessionStorage.removeItem('__sem')");
});

test("endereço de dentro do app entra direto em Treinos, sem passar pelo menu, e tem ← Menu (D1)", async () => {
  await b.navigate(`${appUrl}?papel=guild-master`);
  await b.waitFor("document.querySelector('.pin-screen,.select-screen,.admin-tabs,.profile-tabs')!==null||document.body.innerText.includes('PIN')", 90000);
  await delay(300);
  assert.equal(await b.evaluate("document.querySelectorAll('.al-card').length"), 0);
  await b.waitFor("document.querySelector('[data-menu-botao]')!==null");
  // D1: o ícone Terra também leva ao menu dos 3 cartões
  await b.evaluate("document.querySelector('.topbar .brand').click()");
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
  assert.equal(await b.evaluate("sessionStorage.getItem('terra-sessao-acesso-v1')"), null);
});

test("Planeta Terrinha: PIN e administração sem baixar o jogo; ao começar, sem arquivos no depósito, explica, tem Tentar de novo e ← Menu volta", async () => {
  // uma criança com um treino na fila (tabelas kids_* do Supabase falso), para dar para começar o jogo
  const crianca = "00000000-0000-4000-8000-0000000000c1", treino = "00000000-0000-4000-8000-0000000000d1";
  await ligarSupabaseFalso(b, { docs: [], history: [], kids: criarKidsFalso({ linhas: {
    kids_praticantes: [{ id: crianca, nome: "Lia", personagem: "unicornio", temporada: 1 }],
    kids_treinos: [{ id: treino, nome: "Treino 1", nevoa: 15, arquivado: false, itens: [{ exercicio_id: null, nome: "Agachamento", medida: "repeticoes", quantidade: 10 }] }],
    kids_filas: [{ crianca_id: crianca, versao: 1, itens: [{ id: "00000000-0000-4000-8000-0000000000e1", treino_id: treino }] }],
  } }) });
  await b.navigate(appUrl);
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 90000);
  assert.ok(await clicarTexto(".al-card button", "Abrir Planeta Terrinha"));
  await b.waitFor("document.querySelector('[data-kids=pin-ricardo] input')!==null", 60000);
  for (let i = 0; i < 4; i += 1) {
    await b.evaluate(`(()=>{const el=document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}];const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,'0');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    if (i < 3) await b.waitFor(`document.querySelectorAll('[data-kids=pin-ricardo] input')[${i}].value==='0'`);
  }
  await b.waitFor("document.querySelector('[data-kids=cartao-crianca][data-crianca=Lia]')!==null", 60000);
  const lista = () => b.__supabaseFalso.estado.requisicoes.filter((r) => r.includes("/storage/v1/object/list/kids")).length;
  assert.equal(lista(), 0, "a administração não baixa os arquivos do jogo");
  await b.evaluate("document.querySelector('[data-kids=comecar-jogo]').click()");
  await b.waitFor("document.querySelector('[data-kids=escolha-crianca][data-crianca=Lia] input')!==null", 30000);
  await b.evaluate("document.querySelector('[data-kids=escolha-crianca][data-crianca=Lia] input').click()");
  await b.waitFor("document.querySelector('[data-kids=escolha-crianca][data-crianca=Lia] input').checked");
  await b.evaluate("document.querySelector('[data-kids=comecar]').click()");
  await b.waitFor("document.querySelector('[data-kids=erro-carga]')!==null", 60000);
  assert.match(await b.evaluate("document.querySelector('[data-kids=erro-carga]').innerText"), /Faltam arquivos do jogo no depósito/);
  assert.ok(lista() > 0, "pede a lista ao depósito kids");
  const pedidos = lista();
  assert.ok(await clicarTexto("[data-kids=tentar-de-novo]", "Tentar de novo"));
  // as requisições ficam do lado do Node (Supabase falso): espera a contagem crescer, sem pausa fixa
  for (const limite = Date.now() + 60000; lista() <= pedidos && Date.now() < limite;) await new Promise((r) => setImmediate(r));
  assert.ok(lista() > pedidos, "Tentar de novo pede a lista de novo");
  await b.waitFor("document.querySelector('[data-kids=erro-carga]')!==null", 60000);
  assert.ok(await clicarTexto("[data-kids=erro-carga] [data-menu-botao]", "← Menu"));
  await b.waitFor("document.querySelectorAll('.al-card').length===3", 60000);
});
