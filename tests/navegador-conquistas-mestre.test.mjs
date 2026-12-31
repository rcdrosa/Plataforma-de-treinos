// Conquistas no navegador de verdade (Chrome sem janela), nos pontos em que a regra só existe na tela:
//   - Café/Chá marcados e cancelados (Cancelar) não vão para o treino concluído;
//   - a conclusão do treino usa o catálogo de conquistas SALVO (edições do Mestre), não o inicial;
//   - a conquista nova da conclusão fica pendente, aparece no perfil e é reconhecida uma vez;
//   - a Família de conquista marcada no cadastro/edição de exercício fica gravada no exercício.
// A concessão especial com aviso ao aluno é coberta por tests/navegador-conquistas-reais.test.mjs
// ("concessão especial pelo painel dá +3000 XP e notifica só o alvo").
import assert from "node:assert/strict";
import test from "node:test";
import { FAMILIA_CONQUISTA_IDS } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { CATALOGO_CONQUISTAS_STORAGE_KEY, CONQUISTA_DEFINITION_IDS, INITIAL_CATALOGO_CONQUISTAS } from "../src/funcionalidades/gamificacao/catalogo-conquistas.mjs";
import { connectBrowser, delay, startViteApp } from "./helpers/browser.mjs";

let appUrl = process.env.TERRA_E2E_URL;

async function startApp() {
  if (appUrl) return () => {};
  const app = await startViteApp();
  appUrl = app.url;
  return app.stop;
}

const DEMO_DESLIGADA = "for(const key of ['terra-demo-atividades-v44','terra-pin-padrao-v1','terra-demo-ciclos-v44','terra-demo-alunos-v44'])localStorage.setItem(key,'1');";

async function click(browser, expression) {
  assert.equal(await browser.evaluate(`Boolean((()=>{const target=${expression};if(!target)return false;target.click();return true})())`), true, `alvo do clique não encontrado: ${expression}`);
}

/** Preenche um campo controlado pelo React (setter nativo + evento input). */
async function preencher(browser, expression, value) {
  assert.equal(await browser.evaluate(`Boolean((()=>{const field=${expression};if(!field)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,${JSON.stringify(value)});field.dispatchEvent(new Event('input',{bubbles:true}));return true})())`), true, `campo não encontrado: ${expression}`);
}

/** Espera a condição; se o tempo acabar, a mensagem diz onde a página estava e o começo do texto dela. */
async function esperarOuMostrar(browser, expression, timeout) {
  try { await browser.waitFor(expression, timeout); }
  catch (error) { throw new Error(`${error.message} | página: ${await browser.evaluate("location.href+' :: '+(document.body?.innerText||'').slice(0,300).replace(/\\s+/g,' ')").catch(() => "?")}`); }
}

/**
 * Abre o endereço do aluno e espera o teclado do PIN. Se o servidor local devolver a página de erro do
 * Cloudflare ("Network connection lost", o Worker de desenvolvimento caiu sob carga), tenta mais uma vez.
 */
async function abrirPerfil(browser, perfilId) {
  const endereco = new URL("?perfil=" + encodeURIComponent(perfilId), appUrl).href;
  for (let tentativa = 1; ; tentativa += 1) {
    await browser.navigate(endereco);
    // 1ª abertura: o Vite ainda compila a tela
    await esperarOuMostrar(browser, "document.querySelector('.keypad')!==null||/Network connection lost/.test(document.body?.innerText||'')", 120000);
    if (await browser.evaluate("document.querySelector('.keypad')!==null")) return;
    if (tentativa >= 2) throw new Error("o servidor local devolveu \"Network connection lost\" duas vezes");
  }
}

/** Digita o PIN 0000 da demonstração e espera o perfil do aluno abrir. */
async function entrarComPin(browser) {
  await esperarOuMostrar(browser, "document.querySelector('.keypad')!==null", 60000);
  for (let index = 0; index < 4; index++) { await click(browser, "[...document.querySelectorAll('.keypad button')].find(item=>item.textContent.trim()==='0')"); await delay(100); }
  await browser.waitFor("document.querySelector('.profile-tabs')!==null", 60000);
}

/** Semeia um aluno com um treino de um bloco vazio, entra com o PIN 0000 e abre a confirmação de "Finalizar treino". */
async function abrirFinalizacao(browser, { perfilId, perfilNome, extra = "" }) {
  const profile = { id: perfilId, name: perfilNome, role: "practitioner", className: "Forjador", classId: "forjador", level: 1, xpBalance: 0, xpTotal: 0, initials: "CE", color: "ember", pin: "0000", birthDate: "", active: true, quarantined: false, avatarGender: "female", isTestData: false };
  const workout = { id: "workout-e2e", name: "Treino E2E", tier: "escudeiro", blocks: [{ id: "block-e2e", name: "Bloco E2E", rounds: 1, exercises: [] }] };
  const plano = { [perfilNome]: { totalCycles: 12, workoutIds: [workout.id], completed: [], assignedAt: "2026-09-01", updatedAt: "2026-09-01" } };
  const seed = await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: `(()=>{localStorage.clear();localStorage.setItem('terra-alunos',${JSON.stringify(JSON.stringify([profile]))});localStorage.setItem('terra-biblioteca-treinos',${JSON.stringify(JSON.stringify([workout]))});localStorage.setItem('terra-planos-ciclo',${JSON.stringify(JSON.stringify(plano))});localStorage.setItem('terra-registro-frequencia',${JSON.stringify(JSON.stringify({ [perfilNome]: [] }))});localStorage.setItem('terra-historico-treinos',${JSON.stringify(JSON.stringify({ [perfilNome]: [] }))});${extra}${DEMO_DESLIGADA}})()` });
  await abrirPerfil(browser, perfilId);
  // Só tira a semente depois de a página nova abrir: sob carga, "readyState complete" ainda pode ser da página anterior.
  await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: seed.identifier });
  await entrarComPin(browser);
  await click(browser, "document.querySelector('.profile-tabs button[data-tab=training]')");
  await browser.waitFor("document.querySelector('.block-complete-button')!==null");
  await click(browser, "document.querySelector('.block-complete-button')");
  await click(browser, "[...document.querySelectorAll('button')].find(item=>item.textContent.includes('Finalizar treino'))");
  await browser.waitFor("document.querySelector('.workout-completion-confirmation')!==null");
}

const bebidas = "[...document.querySelectorAll('.workout-beverage-option input')].map(item=>item.checked)";
const historico = (perfilId) => `JSON.parse(localStorage.getItem('terra-historico-treinos'))[${JSON.stringify(perfilId)}]`;

test("conquistas no navegador: bebida cancelada, catálogo salvo, aviso pendente e família do exercício", { timeout: 400000 }, async (t) => {
  const stop = await startApp();
  try {
    await t.test("Café e Chá marcados e cancelados não entram no treino concluído", async () => {
      const browser = await connectBrowser("terra-conquistas-mestre-");
      const perfilId = `practitioner-bebida-${process.pid}-${Date.now()}`, perfilNome = `E2E ${perfilId}`;
      try {
        await abrirFinalizacao(browser, { perfilId, perfilNome });
        await click(browser, "[...document.querySelectorAll('.workout-beverage-option input')][0]");
        await click(browser, "[...document.querySelectorAll('.workout-beverage-option input')][1]");
        assert.deepEqual(await browser.evaluate(bebidas), [true, true]);
        await click(browser, "document.querySelector('.workout-completion-confirmation button.secondary')");
        await browser.waitFor("document.querySelector('.workout-completion-confirmation')===null");
        await click(browser, "[...document.querySelectorAll('button')].find(item=>item.textContent.includes('Finalizar treino'))");
        await browser.waitFor("document.querySelector('.workout-completion-confirmation')!==null");
        assert.deepEqual(await browser.evaluate(bebidas), [false, false], "ao reabrir, Café e Chá voltam desmarcados");
        await click(browser, "document.querySelector('.workout-completion-confirmation button.primary')");
        await browser.waitFor("document.querySelector('.complete-screen')!==null", 30000);
        const entradas = await browser.evaluate(historico(perfilId));
        assert.equal(entradas.length, 1);
        assert.equal(entradas[0].hadCoffee, false);
        assert.equal(entradas[0].hadTea, false);
        await click(browser, "document.querySelector('.complete-screen button.primary')");
        await delay(1500);
        assert.equal(await browser.evaluate("document.querySelector('.achievement-notification-dialog')===null"), true, "sem bebida, nenhuma conquista de Café/Chá");
      } finally { await browser.close(); }
    });

    await t.test("a conclusão do treino usa o catálogo de conquistas salvo, não o inicial", async () => {
      const browser = await connectBrowser("terra-conquistas-mestre-");
      const perfilId = `practitioner-catalogo-${process.pid}-${Date.now()}`, perfilNome = `E2E ${perfilId}`;
      const catalogo = structuredClone(INITIAL_CATALOGO_CONQUISTAS);
      catalogo.definitions.find((item) => item.id === CONQUISTA_DEFINITION_IDS.coffee).name = "Café E2E Salvo";
      try {
        await abrirFinalizacao(browser, { perfilId, perfilNome, extra: `localStorage.setItem(${JSON.stringify(CATALOGO_CONQUISTAS_STORAGE_KEY)},${JSON.stringify(JSON.stringify(catalogo))});` });
        await click(browser, "[...document.querySelectorAll('.workout-beverage-option input')][0]");
        await click(browser, "document.querySelector('.workout-completion-confirmation button.primary')");
        await browser.waitFor("document.querySelector('.complete-screen')!==null", 30000);
        assert.equal((await browser.evaluate(historico(perfilId)))[0].hadCoffee, true);
        await click(browser, "document.querySelector('.complete-screen button.primary')");
        await browser.waitFor("document.querySelector('.achievement-notification-dialog')!==null");
        const nomes = await browser.evaluate("[...document.querySelectorAll('.achievement-notification-dialog h3')].map(item=>item.textContent)");
        assert.equal(nomes.length, 1);
        assert.match(nomes[0], /Café E2E Salvo/, "o nome vem do catálogo salvo pelo Mestre");
      } finally { await browser.close(); }
    });

    await t.test("conquista da conclusão vira aviso pendente gravado, aparece no perfil e é reconhecida uma vez", async () => {
      const browser = await connectBrowser("terra-conquistas-mestre-");
      const perfilId = `practitioner-aviso-${process.pid}-${Date.now()}`, perfilNome = `E2E ${perfilId}`;
      const pendentes = `(JSON.parse(localStorage.getItem('terra-conquistas-notificacoes-v1'))?.profiles.find(item=>item.practitionerId===${JSON.stringify(perfilId)})?.events||[]).filter(item=>item.state==='pending').length`;
      const dialogo = "document.querySelector('.achievement-notification-dialog')";
      try {
        await abrirFinalizacao(browser, { perfilId, perfilNome });
        await click(browser, "[...document.querySelectorAll('.workout-beverage-option input')][0]");
        await click(browser, "document.querySelector('.workout-completion-confirmation button.primary')");
        await browser.waitFor("document.querySelector('.complete-screen')!==null", 30000);
        await browser.evaluate("window.close=()=>{}"); // C2: o navegador recusa fechar esta aba (como numa aba que o script não abriu): em 300 ms volta à escolha de perfil
        await click(browser, "document.querySelector('.complete-screen button.primary')");
        await browser.waitFor(`${dialogo}!==null`, 30000);
        assert.equal(await browser.evaluate("document.querySelector('.select-screen')!==null"), false, "o Hall só aparece depois de confirmar a celebração");
        await click(browser, `${dialogo}.querySelector('footer button.primary')`);
        await browser.waitFor("document.querySelector('.select-screen')!==null", 60000);
        assert.equal(await browser.evaluate(pendentes), 1, "a conquista nova fica gravada como aviso pendente do perfil");

        await abrirPerfil(browser, perfilId);
        await entrarComPin(browser);
        await browser.waitFor(`${dialogo}!==null`, 30000);
        assert.equal(await browser.evaluate(`${dialogo}.querySelectorAll('h3').length`), 1);
        await click(browser, `${dialogo}.querySelector('footer button.primary')`);
        await browser.waitFor(`${dialogo}===null`, 30000);
        assert.equal(await browser.evaluate(pendentes), 0, "confirmar grava o reconhecimento");

        await abrirPerfil(browser, perfilId);
        await entrarComPin(browser);
        await delay(2000);
        assert.equal(await browser.evaluate(`${dialogo}===null`), true, "conquista reconhecida não reaparece");
      } finally { await browser.close(); }
    });

    await t.test("Família de conquista marcada no cadastro e na edição fica gravada no exercício", async () => {
      const browser = await connectBrowser("terra-conquistas-mestre-");
      const nome = `E2E família ${process.pid}`;
      const familia = "[...document.querySelectorAll('form.admin-form details.achievement-family-choice label')]";
      const exercicioSalvo = `JSON.parse(localStorage.getItem('terra-exercicios-catalogo')||'[]').find(item=>item.name===${JSON.stringify(nome)})`;
      try {
        const seed = await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: "sessionStorage.setItem('terra-sessao-acesso-v1',JSON.stringify({role:'guild-master',profileId:'guild-master'}))" });
        for (let tentativa = 1; ; tentativa += 1) { // mesma proteção de abrirPerfil contra o "Network connection lost" do servidor local
          await browser.navigate(new URL("treinador/exercicios?perfil=administrador", appUrl).href);
          await esperarOuMostrar(browser, "document.querySelector('form.admin-form details.achievement-family-choice')!==null||/Network connection lost/.test(document.body?.innerText||'')", 120000);
          if (await browser.evaluate("document.querySelector('form.admin-form details.achievement-family-choice')!==null")) break;
          if (tentativa >= 2) throw new Error("o servidor local devolveu \"Network connection lost\" duas vezes");
        }
        assert.equal(await browser.evaluate("document.querySelector('form.admin-form details.achievement-family-choice').open"), false, "Grupo de exercício começa recolhido");
        await preencher(browser, "document.querySelector('form.admin-form input')", nome);
        await click(browser, "document.querySelector('form.admin-form details.achievement-family-choice summary')");
        await click(browser, `${familia}.find(item=>item.textContent.trim()==='Agachamento').querySelector('input')`);
        await click(browser, "document.querySelector('form.admin-form details.achievement-family-choice summary')");
        assert.equal(await browser.evaluate("document.querySelector('form.admin-form details.achievement-family-choice').open"), false);
        assert.equal(await browser.evaluate("document.querySelector('form.admin-form details.achievement-family-choice summary').textContent"), "Grupo de exercício — 1 selecionada", "fechar não perde a seleção");
        await click(browser, "document.querySelector('form.admin-form button[type=submit]')");
        await browser.waitFor(`Boolean(${exercicioSalvo})`);
        assert.deepEqual(await browser.evaluate(`${exercicioSalvo}.achievementFamilyIds`), [FAMILIA_CONQUISTA_IDS.squat]);
        assert.equal(await browser.evaluate(`${familia}.filter(item=>item.querySelector('input').checked).length`), 0, "o cadastro volta vazio depois de salvar");

        await browser.send("Page.reload");
        await browser.waitFor("document.readyState==='complete'", 30000);
        await browser.waitFor(`[...document.querySelectorAll('.exercise-admin-row')].some(row=>row.textContent.includes(${JSON.stringify(nome)}))`, 60000);
        await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: seed.identifier });
        await click(browser, `[...document.querySelectorAll('.exercise-admin-row')].find(row=>row.textContent.includes(${JSON.stringify(nome)})).querySelector('.exercise-row-actions button')`);
        await browser.waitFor("document.querySelector('form.library-exercise-form details.achievement-family-choice')!==null");
        const familiaEdicao = "[...document.querySelectorAll('form.library-exercise-form details.achievement-family-choice label')]";
        await click(browser, "document.querySelector('form.library-exercise-form details.achievement-family-choice summary')");
        assert.equal(await browser.evaluate(`${familiaEdicao}.find(item=>item.textContent.trim()==='Agachamento').querySelector('input').checked`), true, "a edição mostra a família gravada");
        await click(browser, `${familiaEdicao}.find(item=>item.textContent.trim()==='Levantamento terra').querySelector('input')`);
        await click(browser, "document.querySelector('form.library-exercise-form button[type=submit]')");
        await browser.waitFor("document.querySelector('form.library-exercise-form')===null");
        assert.deepEqual(await browser.evaluate(`${exercicioSalvo}.achievementFamilyIds`), [FAMILIA_CONQUISTA_IDS.squat, FAMILIA_CONQUISTA_IDS.deadlift]);
      } finally { await browser.close(); }
    });
  } finally { await stop(); }
});
