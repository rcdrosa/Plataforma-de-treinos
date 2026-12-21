// Itens 6.2 e 6.3 no navegador de verdade (modo local): (6.2) trocar de aba no painel muda o endereço e o F5 mantém a aba;
// (6.3) o treinador (não administrador) não vê cabeçalho de seção vazio ("Biblioteca", "Gestão") e treino sem criador gravado
// diz "criado pelo administrador"; (6.4) "1 bloco" e "1 exercício" no singular.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { connectBrowser, startViteApp } from "./helpers/browser.mjs";

let appUrl = process.env.TERRA_E2E_URL;
let stopApp = async () => {};
let b;
before(async () => { if (!appUrl) { const app = await startViteApp(); appUrl = app.url; stopApp = app.stop; } b = await connectBrowser(); });
after(async () => { await b?.close(); await stopApp(); });

const exercicio = { id: "ex-1", catalogExerciseId: "cat-1", name: "Agachamento", repetitions: "8 rep", laterality: "bilateral", prescriptionMode: "exact", prescriptionUnit: "rep", exactValue: 8 };
const treinoSemCriador = { id: "w-1", name: "Treino de um bloco", tier: "escudeiro", blocks: [{ id: "b-1", name: "Força", rounds: 1, exercises: [exercicio] }] };
const treinador = { id: "prof-1", name: "Treinador Um", role: "counselor", roleLabel: "Treinador", className: "Treinador", level: 1, initials: "TU", color: "moss", avatarSrc: "/avatars/conselheira-pro-dai.png", pin: "0000", practitionerIds: [], active: true, quarantined: false, quarantinedAt: null };
const dados = {
  "terra-biblioteca-treinos": [treinoSemCriador],
  "terra-exercicios-catalogo": [{ id: "cat-1", name: "Agachamento", laterality: "bilateral", measureType: "repetitions" }],
  "terra-alunos": [], "terra-treinadores-v1": [treinador],
};
let fluxo = 0;
async function abrir(sessao) {
  const token = `painel-${++fluxo}`;
  const semente = `(()=>{if(sessionStorage.getItem('__semeado')===${JSON.stringify(token)})return;sessionStorage.clear();sessionStorage.setItem('__semeado',${JSON.stringify(token)});localStorage.clear();const d=${JSON.stringify(dados)};for(const [k,v] of Object.entries(d))localStorage.setItem(k,JSON.stringify(v));sessionStorage.setItem('terra-sessao-acesso-v1',${JSON.stringify(JSON.stringify(sessao))});})()`;
  const { identifier } = await b.send("Page.addScriptToEvaluateOnNewDocument", { source: semente });
  return identifier;
}
const ir = async (caminho) => {
  await b.navigate(new URL(caminho.replace(/^\//, ""), appUrl).href);
  await b.waitFor("document.body&&document.body.innerText.trim().length>0&&!/Network connection lost|Internal server error/.test(document.body.innerText)", 60000);
};
const abaAtiva = () => b.evaluate("document.querySelector('.gr-trainer-nav [aria-current=page]')?.textContent.replace(/[0-9]+$/,'').trim()||''");

test("6.2: trocar de aba escreve o endereço e o F5 mantém a aba (administrador)", async () => {
  const id = await abrir({ role: "guild-master", profileId: "guild-master" });
  await ir("treinador/acompanhamento?perfil=administrador");
  await b.waitFor("document.querySelector('.gr-trainer-nav')!==null", 60000);
  assert.equal(await abaAtiva(), "Acompanhamento");
  await b.evaluate("[...document.querySelectorAll('.gr-trainer-nav button')].find(x=>x.textContent.startsWith('Exercícios')).click();true");
  await b.waitFor("location.pathname.endsWith('/treinador/exercicios')", 15000);
  assert.match(await b.evaluate("location.search"), /perfil=administrador/, "a consulta (?perfil=…) continua no endereço");
  await b.navigate(await b.evaluate("location.href")); // F5
  await b.waitFor("document.querySelector('.gr-trainer-nav [aria-current=page]')!==null", 60000);
  assert.equal(await abaAtiva(), "Exercícios", "o F5 volta para a aba em que estava, não para Acompanhamento");
  await b.evaluate("[...document.querySelectorAll('.gr-trainer-nav button')].find(x=>x.textContent.startsWith('Treinos')).click();true");
  await b.waitFor("location.pathname.endsWith('/treinador/treinos')", 15000);
  await b.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: id });
});

test("6.3 e 6.4: o treinador não vê 'Biblioteca' e 'Gestão' vazios; treino sem criador é 'criado pelo administrador'; '1 bloco · 1 exercício'", async () => {
  const id = await abrir({ role: "counselor", profileId: "prof-1" });
  await ir("treinador/treinos?perfil=prof-1");
  await b.waitFor("document.querySelector('.gr-trainer-nav')!==null&&document.body.innerText.includes('Treino de um bloco')", 60000);
  const grupos = await b.evaluate("[...document.querySelectorAll('.gr-trainer-group')].map(x=>x.textContent.trim())");
  assert.deepEqual(grupos.filter((g) => g === "Biblioteca" || g === "Gestão"), [], `nenhum cabeçalho de seção sem itens (${grupos.join(", ")})`);
  const texto = await b.evaluate("document.body.innerText");
  assert.match(texto, /criado pelo administrador/, "treino sem criador gravado é do administrador (regra C14)");
  assert.doesNotMatch(texto, /criado por outro/, "não diz 'outro' para treino antigo");
  assert.match(texto, /\b1 bloco\b/);
  assert.match(texto, /\b1 exercício\b/);
  assert.doesNotMatch(texto, /1 blocos|1 exercícios/);
  await b.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: id });
});
