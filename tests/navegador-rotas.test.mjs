// Rotas em português no navegador de verdade (Chrome sem janela): abrir o endereço direto
// (o mesmo que apertar F5 nele) mostra a tela certa, e cada link antigo é trocado pelo endereço
// novo sem perder o destino. Contra o servidor local (npm run dev) ou TERRA_E2E_URL
// (por exemplo o build do GitHub Pages servido localmente, com o subcaminho).
import assert from "node:assert/strict";
import test from "node:test";
import { connectBrowser, startViteApp } from "./helpers/browser.mjs";
import { aluno as alunoSemeado, scriptGravarLocal } from "./helpers/semente-teste.mjs";

let appUrl = process.env.TERRA_E2E_URL;

async function startApp() {
  if (appUrl) return () => {};
  const app = await startViteApp();
  appUrl = app.url;
  return app.stop;
}

const SESSAO_ADMINISTRADOR = "sessionStorage.setItem('terra-sessao-acesso-v1',JSON.stringify({role:'guild-master',profileId:'guild-master'}))";
const tela = {
  selecao: "document.querySelector('.select-screen')!==null",
  pin: "document.querySelector('.pin-screen')!==null",
  painel: "document.querySelector('.admin-tabs')!==null",
};
const abaAtual = "document.querySelector('.admin-tabs [aria-current=\"page\"]')?.textContent.trim()";

test("rotas novas abrem direto (F5) e links antigos viram o endereço novo", { timeout: 300000 }, async () => {
  const stop = await startApp();
  let browser;
  try {
    browser = await connectBrowser("terra-rotas-");
    const base = new URL(appUrl);
    const prefixo = base.pathname.replace(/\/$/, "");
    const abrir = async (caminho) => { await browser.navigate(new URL(`${prefixo}${caminho}`, base).href); };
    const esperar = async (expr, ms = 30000) => { try { await browser.waitFor(expr, ms); } catch (error) { throw new Error(`${error.message}\nem ${await browser.evaluate("location.href")}: ${await browser.evaluate("document.body.innerText.slice(0,300)")}`); } };
    const endereco = () => browser.evaluate("location.pathname.replace(" + JSON.stringify(prefixo) + ",'')+location.search");

    // base zerada: o app não cria mais alunos de demonstração; o teste grava o próprio aluno antes da 1ª abertura
    // (só se ainda não houver lista guardada, para não desfazer o que o app gravar nas navegações seguintes)
    const semeado = alunoSemeado("practitioner-rotas-e2e", "Rotasemeado E2E"); // o cartão mostra só o primeiro nome
    const sementeAluno = await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: `if(!localStorage.getItem('terra-alunos')){${scriptGravarLocal({ "terra-alunos": JSON.stringify([semeado]) })}}` });
    // raiz: seleção de perfil; e descobre o aluno ativo guardado (o semeado)
    await abrir("/");
    await esperar(tela.selecao, 60000);
    await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: sementeAluno.identifier });
    const aluno = await browser.evaluate("JSON.parse(localStorage.getItem('terra-alunos')||'[]').find(item=>item.active&&!item.quarantined)?.id||''");
    assert.equal(aluno, semeado.id, "o aluno semeado está guardado e ativo");
    await esperar(`document.querySelector('.select-screen').innerText.includes(${JSON.stringify(semeado.name.split(" ")[0])})`, 30000); // o aluno semeado aparece na seleção de perfil

    // rota desconhecida e /administacao (reservada): seleção de perfil, endereço volta para a raiz
    for (const caminho of ["/qualquer-coisa", "/administracao"]) {
      await abrir(caminho);
      await esperar(tela.selecao, 30000);
      assert.equal(await endereco(), "/", caminho);
    }

    // aluno: endereço novo e link antigo ?perfil=
    await abrir(`/aluno/${aluno}`);
    await esperar(tela.pin, 30000);
    assert.equal(await endereco(), `/aluno/${aluno}`);
    await abrir(`/?perfil=${aluno}`);
    await esperar(tela.pin, 30000);
    assert.equal(await endereco(), `/aluno/${aluno}`);

    // C2: aluno inexistente não vira aluno fantasma com PIN 0000: "Aluno não encontrado" e volta à escolha de perfil
    await abrir("/aluno/practitioner-que-nao-existe");
    await esperar("document.querySelector('.access-denied')?.innerText.includes('Aluno não encontrado')", 30000);
    assert.equal(await browser.evaluate("document.querySelector('.pin-screen')"), null, "sem tela de PIN para aluno inexistente");
    await browser.evaluate("[...document.querySelectorAll('.access-denied button')].find(x=>x.textContent.includes('Voltar à escolha de perfil')).click()");
    await esperar(tela.selecao, 30000);

    // PIN do administrador: endereço novo e link antigo ?papel=guild-master
    await abrir("/entrar/administrador");
    await esperar(tela.pin, 30000);
    await abrir("/?papel=guild-master");
    await esperar(tela.pin, 30000);
    assert.equal(await endereco(), "/entrar/administrador");

    // painel do treinador com sessão do administrador: cada aba pelo endereço, e F5 nela
    const seed = await browser.send("Page.addScriptToEvaluateOnNewDocument", { source: SESSAO_ADMINISTRADOR });
    for (const [aba, rotulo] of [["treinos", "Treinos"], ["avatares", "Avatares"], ["exercicios", "Exercícios"], ["seguranca-dados", "Segurança"]]) {
      await abrir(`/treinador/${aba}?perfil=administrador`);
      await esperar(tela.painel, 120000); // 1ª vez: o servidor local ainda compila o painel
      assert.match(await browser.evaluate(abaAtual), new RegExp(rotulo), aba);
      await browser.send("Page.reload");
      await esperar("document.readyState==='complete'", 30000);
      await esperar(tela.painel, 30000);
      assert.match(await browser.evaluate(abaAtual), new RegExp(rotulo), `${aba} depois do F5`);
      assert.equal(await endereco(), `/treinador/${aba}?perfil=administrador`);
    }
    // link antigo do painel, com aba e nível
    await abrir("/?area=treinador&aba=treinos&papel=guild-master&nivel=lendario");
    await esperar(tela.painel, 30000);
    assert.match(await browser.evaluate(abaAtual), /Treinos/);
    assert.equal(await endereco(), "/treinador/treinos?perfil=administrador&nivel=avancado");
    // sem aba: Acompanhamento, como antes
    await abrir("/treinador?perfil=administrador");
    await esperar(tela.painel, 30000);
    assert.match(await browser.evaluate(abaAtual), /Acompanhamento/);
    // criador de treino: link antigo e novo
    await abrir("/?area=criador-treino&papel=guild-master&retorno-aba=treinos");
    await esperar("location.pathname.endsWith('/treinador/treinos/novo')", 30000);
    await esperar("document.querySelector('.admin-tabs')===null && document.body.innerText.length>0", 30000);
    assert.equal(await endereco(), "/treinador/treinos/novo?perfil=administrador");
    // botões de voltar: com rotas por caminho, montar o destino a partir do caminho atual prendia a pessoa na
    // mesma tela (regressão achada na verificação da Etapa 4). Consulta sem a janela do Calendário → aviso →
    // "Voltar ao Acompanhamento" leva ao PIN do Mestre.
    const clicarVoltar = () => browser.evaluate("[...document.querySelectorAll('.access-denied button')].find(item=>item.textContent.trim().startsWith('Voltar')).click()");
    await abrir(`/treinador/alunos/${aluno}/consulta?chave=sem-concessao`);
    await esperar("document.querySelector('.access-denied button')!==null", 30000);
    await clicarVoltar();
    await esperar("location.pathname.endsWith('/entrar/administrador')", 30000);
    await browser.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: seed.identifier });
    // perfil administrativo inexistente → aviso → "Voltar" leva à seleção de perfil
    await abrir("/entrar/treinador/inexistente");
    await esperar("document.querySelector('.access-denied button')!==null", 30000);
    await clicarVoltar();
    await esperar(tela.selecao, 30000);
    assert.equal(await endereco(), "/", "Voltar do acesso inválido vai à seleção de perfil");
  } finally {
    await browser?.close();
    await stop();
  }
});
