// Achado do ensaio geral de 01/01/2027 (Chrome e Firefox): depois de entrar com o PIN, quem volta a /entrar/administrador com a
// sessão aberta (botão Voltar do navegador, F5) vê o painel como JANELA. Nesse modo, «+ Novo aluno», «Editar» e «Editar PIN»
// abriam o formulário ATRÁS do painel: o botão parecia não fazer nada. O teste confere que o botão do formulário é o que está
// por cima naquele ponto da tela (o que o mouse acerta).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");
let app, navegador;
before(async () => { app = await startViteApp(); navegador = await abrirNavegador({ rotulo: "painel-janela" }); }, { timeout: 180000 });
after(async () => { await navegador?.fechar().catch(() => {}); await app?.stop(); });

const js = JSON.stringify;
const porCima = (texto) => `(()=>{const b=[...document.querySelectorAll('[role=dialog] button')].find(x=>x.textContent.trim()===${js(texto)});if(!b)return 'sem botão';const r=b.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return b===t||b.contains(t)?'por cima':'coberto por '+(t?.className||t?.tagName)})()`;

test("com o painel em janela, os formulários do aluno abrem por cima dele", { timeout: 240000 }, async () => {
  const a = navegador.abaInicial;
  await a.ir(`${app.url}entrar/administrador`); await a.pin("0000");
  await a.esperar("document.querySelector('#troca-pin-admin-novo')!==null");
  await a.preencher("#troca-pin-admin-novo", "4826"); await a.preencher("#troca-pin-admin-confirmacao", "4826"); await a.clicarBotao("Salvar PIN");
  await a.esperar("location.pathname.includes('/treinador')&&document.querySelector('.admin-tabs')!==null", 60000);
  await a.ev("history.back();true"); // o botão Voltar do navegador
  await a.esperar("location.pathname.endsWith('/entrar/administrador')&&document.querySelector('.modal-backdrop .admin-tabs')!==null", 60000);
  const tabs = "document.querySelector('.admin-tabs')";
  await a.clicarBotao("Alunos", tabs);
  await a.clicarBotao("+ Novo aluno"); await a.esperar("document.querySelector('.practitioner-form')!==null");
  assert.equal(await a.ev(porCima("Salvar aluno")), "por cima", "«+ Novo aluno»");
  await a.preencher("document.querySelector('.practitioner-form label input')", "Ana Demonstração"); await a.clicarBotao("Salvar aluno", "document.querySelector('.practitioner-form')");
  await a.esperar("document.querySelector('.practitioner-form')===null&&document.querySelector('.practitioner-detail-row')!==null");
  await a.clicarBotao("Editar", "document.querySelector('.practitioner-detail-row')"); await a.esperar("document.querySelector('.practitioner-form')!==null");
  assert.equal(await a.ev(porCima("Salvar aluno")), "por cima", "«Editar»");
  await a.clicarBotao("Cancelar", "document.querySelector('.practitioner-form')");
});
