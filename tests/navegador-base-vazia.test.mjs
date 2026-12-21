// Base zerada (item 1 do lote modo-base-real): com o armazenamento local vazio, o app abre SEM aluno, SEM treino,
// SEM exercício e SEM conquista concedida; só o cartão do administrador existe. Nada é recriado ao abrir nem ao
// recarregar, e o console não mostra erro (nem aviso de chave duplicada do React).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://teste-terra.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_chave_de_teste";
const { connectBrowser, startViteApp } = await import("./helpers/browser.mjs");
const { ligarSupabaseFalso, semearSessao } = await import("./helpers/supabase-falso-http.mjs");

let appUrl = process.env.TERRA_E2E_URL;
let stopApp = async () => {};
let b;
const erros = [];
before(async () => {
  if (!appUrl) { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; }
  b = await connectBrowser();
  await ligarSupabaseFalso(b, { docs: [], history: [] }); // nuvem falsa VAZIA
  await semearSessao(b); // login da equipe falso; limpa o armazenamento local uma vez
  b.socket.addEventListener("message", (event) => {
    const m = JSON.parse(event.data);
    if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) erros.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
    if (m.method === "Runtime.exceptionThrown") erros.push(`exceção: ${m.params.exceptionDetails?.text} ${m.params.exceptionDetails?.exception?.description || ""}`);
  });
});
after(async () => { if (erros.length) console.log("ERROS DO CONSOLE:\n" + erros.slice(0, 8).join("\n---\n")); await b?.close(); await stopApp(); });

const SESSAO_ADMINISTRADOR = JSON.stringify({ role: "guild-master", profileId: "guild-master" });
const lerChave = (chave) => b.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(chave)})||'null')`);
const ABAS = ["acompanhamento", "treinos", "exercicios", "treinadores", "alunos", "conquistas", "avatares", "seguranca-dados"];
const ignorar = (texto) => /Failed to load resource|favicon|net::ERR|Download the React DevTools|\[vite\]/i.test(texto);

async function abrir(caminho) {
  await b.navigate(new URL(caminho.replace(/^\//, ""), appUrl).href);
  await b.waitFor("document.body&&document.body.innerText.trim().length>0&&!/Network connection lost|Internal server error/.test(document.body.innerText)", 60000);
}

/** Na nuvem o app abre o menu de 3 cartões; "Abrir Treinos" leva à escolha de perfil. */
async function abrirTreinos() {
  await abrir("");
  await b.waitFor("document.querySelectorAll('.al-card').length===3||document.querySelector('.select-screen')!==null", 90000);
  if (await b.evaluate("document.querySelector('.select-screen')===null")) {
    await b.evaluate("[...document.querySelectorAll('.al-card button')].find(x=>x.textContent.trim()==='Abrir Treinos').click()");
  }
  await b.waitFor("document.querySelector('.select-screen')!==null", 60000);
}

async function verificarVazio(rotulo) {
  await abrirTreinos();
  const cartoes = await b.evaluate("[...document.querySelectorAll('.select-screen button, .select-screen [role=button]')].map(x=>x.innerText.trim()).filter(Boolean)");
  assert.equal(cartoes.filter((t) => /Teste|Ana|Carlos|Luiza|Marcos|Beatriz|Davi|Treinadora/.test(t)).length, 0, `${rotulo}: nenhum cartão de aluno ou treinador de demonstração (${cartoes.join(" | ")})`);
  const alunos = await lerChave("terra-alunos");
  assert.deepEqual(alunos || [], [], `${rotulo}: zero alunos guardados`);
  assert.deepEqual(await lerChave("terra-biblioteca-treinos") || [], [], `${rotulo}: zero treinos guardados`);
  assert.deepEqual(await lerChave("terra-exercicios-catalogo") || [], [], `${rotulo}: zero exercícios guardados`);
  const treinadores = (await lerChave("terra-treinadores-v1")) || [];
  assert.deepEqual(treinadores, [], `${rotulo}: nenhum treinador semeado`);
  for (const chave of ["terra-planos-ciclo", "terra-registro-frequencia", "terra-historico-treinos"]) {
    const valor = await lerChave(chave);
    const temDado = Array.isArray(valor) ? valor.length > 0 : Object.keys(valor || {}).filter((k) => k !== "pendentesPorNome").length > 0;
    assert.ok(!temDado, `${rotulo}: ${chave} sem dado de demonstração (${JSON.stringify(valor).slice(0, 200)})`);
  }
  assert.equal(await b.evaluate("['terra-demo-alunos-v44','terra-demo-ciclos-v44','terra-demo-atividades-v44'].some(k=>localStorage.getItem(k)!==null)"), false, `${rotulo}: marcadores de demonstração não são criados`);
}

test("primeira abertura: nenhum aluno, treino, exercício nem treinador de demonstração", async () => {
  await verificarVazio("primeira abertura");
});

test("depois de recarregar a página continua vazio", async () => {
  await verificarVazio("depois de recarregar");
});

test("abas do administrador abrem vazias, com frase de estado vazio e sem erro no console", async () => {
  await b.evaluate(`sessionStorage.setItem('terra-sessao-acesso-v1',${JSON.stringify(SESSAO_ADMINISTRADOR)});true`);
  for (const aba of ABAS) {
    await abrir(`treinador/${aba}?perfil=administrador`);
    await b.waitFor("document.querySelector('.admin-tabs,[role=tablist]')!==null||/Nenhum|nenhum/.test(document.body.innerText)", 60000);
    const texto = await b.evaluate("document.body.innerText");
    // o catálogo de conquistas/famílias de exercício é fixo do app (não é demonstração): só as abas de dados são conferidas
    if (["conquistas", "avatares", "seguranca-dados"].includes(aba)) continue;
    assert.doesNotMatch(texto,/Teste Inicial|Teste Avançado|Fundamentos de Força|Base de Corrida|Ritmo da Terra|Stiff com halteres|Kettlebell swing|Remada no TRX|Prancha frontal/, `aba ${aba}: sem item de demonstração`);
  }
  const frases = {};
  for (const [aba, regex] of [["acompanhamento", /Nenhum aluno cadastrado/], ["treinos", /Nenhum treino/], ["exercicios", /Nenhum exercício/], ["alunos", /Nenhum aluno cadastrado/]]) {
    await abrir(`treinador/${aba}?perfil=administrador`);
    await b.waitFor(`${regex}.test(document.body.innerText)`, 30000).catch(() => {});
    frases[aba] = regex.test(await b.evaluate("document.body.innerText"));
  }
  assert.deepEqual(frases, { acompanhamento: true, treinos: true, exercicios: true, alunos: true }, "cada lista vazia diz o que fazer");
  const reais = erros.filter((e) => !ignorar(e));
  assert.deepEqual(reais, [], "nenhum erro nem aviso no console (inclui chave duplicada)");
  assert.equal(erros.some((e) => /same key/i.test(e)), false);
});

test("depois de passar pelas abas, o armazenamento continua sem dado de demonstração", async () => {
  assert.deepEqual(await lerChave("terra-alunos") || [], []);
  assert.deepEqual(await lerChave("terra-biblioteca-treinos") || [], []);
  assert.deepEqual(await lerChave("terra-exercicios-catalogo") || [], []);
});
