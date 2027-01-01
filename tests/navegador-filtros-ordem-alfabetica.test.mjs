// Item 4 (pedido do Ricardo): as opções de filtro dos exercícios aparecem SEMPRE em ordem alfabética no cadastro, na biblioteca e na
// edição (antes: as criadas pela equipe primeiro, depois as de fábrica). Só a ordem na TELA muda: o que fica guardado (ids, ordem,
// nomes) continua igual. Abre a tela no Chrome, com opções criadas pela equipe (com e sem acento, maiúscula e minúscula).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { after, before, test } from "node:test";

delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { startViteApp } = await import("./helpers/browser.mjs");
const { abrirNavegador } = await import("./helpers/navegador-nuvem-abas.mjs");
const CHAVE = "terra-exercicios-filtros-v1", js = JSON.stringify;
const criadas = (tipo, nomes) => nomes.map((label, i) => ({ id: `exercise-${tipo}-${i}`, label, archived: false, builtIn: false }));
const GUARDADO = { equipment: criadas("equipment", ["Óculos", "saco búlgaro", "Nenhum"]), movementPattern: criadas("movementPattern", ["zigue-zague", "Equilibrar", "Élan"]), category: criadas("category", ["Ágil", "Outro"]), achievementFamily: criadas("achievementFamily", ["Ponte", "Àgua"]) };
let app, navegador;
before(async () => { app = await startViteApp(); navegador = await abrirNavegador({ rotulo: "filtros-ordem" }); }, { timeout: 180000 });
after(async () => { await navegador?.fechar().catch(() => {}); await app?.stop(); });

const alfabetica = (nomes) => [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }));
const listas = (raiz) => `[...document.querySelectorAll(${js(`${raiz} select`)})].filter(s=>s.options[0]?.textContent==='Sem classificação').map(s=>[...s.options].slice(1).map(o=>o.textContent))`;

test("cadastro, biblioteca, edição e «Gerenciar filtros»: opções em ordem alfabética, e o que está guardado não muda", { timeout: 240000 }, async () => {
  const a = navegador.abaInicial;
  await a.ir(`${app.url}entrar/administrador`);
  await a.ev(`localStorage.setItem(${js(CHAVE)},${js(js(GUARDADO))});true`);
  await a.ir(`${app.url}entrar/administrador`); await a.pin("0000");
  await a.esperar("document.querySelector('#troca-pin-admin-novo')!==null");
  await a.preencher("#troca-pin-admin-novo", "4826"); await a.preencher("#troca-pin-admin-confirmacao", "4826"); await a.clicarBotao("Salvar PIN");
  await a.esperar("document.querySelector('.admin-tabs')!==null", 60000);
  await a.clicarBotao("Exercícios", "document.querySelector('.admin-tabs')");
  await a.esperar("document.querySelector('form.admin-form')!==null&&document.querySelector('.exercise-filter-groups')!==null");
  await a.ev("document.querySelector('form.admin-form details').open=true;true");
  await a.preencher("document.querySelector('form.admin-form input[placeholder^=\"Ex.: Goblet\"]')", "Remada Demo"); await a.clicarBotao("Salvar", "document.querySelector('form.admin-form')");
  await a.esperar("document.querySelector('.exercise-admin-row')!==null");
  await a.ev("document.querySelector('form.admin-form details').open=true;true");
  const conferir = (nome, grupos, total) => {
    assert.equal(grupos.length, total, nome);
    for (const g of grupos) assert.deepEqual(g, alfabetica(g), nome);
  };
  const noCadastro = await a.ev(listas("form.admin-form"));
  const naBiblioteca = await a.ev("[...document.querySelectorAll('.exercise-filter-groups fieldset')].map(f=>[...f.querySelectorAll('label')].map(l=>l.textContent))");
  if (process.env.ENSAIO_CAPTURAS) {
    await a.ev("document.querySelector('.exercise-filter-groups').scrollIntoView({block:'center'});true");
    const { data } = await a.send("Page.captureScreenshot", { format: "png" });
    if (data) { await mkdir(process.env.ENSAIO_CAPTURAS, { recursive: true }); await writeFile(`${process.env.ENSAIO_CAPTURAS}/item4-filtros-ordem.png`, Buffer.from(data, "base64")); }
  }
  conferir("cadastro", noCadastro, 3);
  conferir("biblioteca", naBiblioteca, 4);
  assert.ok(naBiblioteca[0].includes("Óculos") && naBiblioteca[0].includes("Peso corporal"), "as criadas e as de fábrica continuam lá");
  await a.clicarBotao("Editar", "document.querySelector('.exercise-admin-row')");
  await a.esperar("document.querySelector('.library-exercise-form')!==null");
  conferir("edição", await a.ev(listas(".library-exercise-form")), 3);
  await a.clicarBotao("Cancelar", "document.querySelector('.library-exercise-form')");
  await a.clicarBotao("Gerenciar filtros"); await a.esperar("document.querySelector('.exercise-filter-manager')!==null");
  conferir("gerenciar filtros", await a.ev("[...document.querySelectorAll('.exercise-filter-manager section')].map(s=>[...s.querySelectorAll('div>span')].map(x=>x.textContent))"), 4);
  const guardado = JSON.parse(await a.ev(`localStorage.getItem(${js(CHAVE)})`));
  for (const tipo of Object.keys(GUARDADO)) assert.deepEqual(guardado[tipo].slice(0, GUARDADO[tipo].length), GUARDADO[tipo], `guardado: ${tipo} na mesma ordem e com os mesmos ids`);
});
